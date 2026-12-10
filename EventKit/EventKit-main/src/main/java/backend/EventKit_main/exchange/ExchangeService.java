package backend.EventKit_main.exchange;

import static backend.EventKit_main.exchange.Ex.bad;
import static backend.EventKit_main.exchange.Ex.clob;
import static backend.EventKit_main.exchange.Ex.conflict;
import static backend.EventKit_main.exchange.Ex.forbidden;
import static backend.EventKit_main.exchange.Ex.lng;
import static backend.EventKit_main.exchange.Ex.lngOrNull;
import static backend.EventKit_main.exchange.Ex.normSerial;
import static backend.EventKit_main.exchange.Ex.notFound;
import static backend.EventKit_main.exchange.Ex.serialHint;
import static backend.EventKit_main.exchange.Ex.str;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import backend.EventKit_main.exchange.ExchangeFlow.Actor;
import backend.EventKit_main.exchange.ExchangeFlow.Rule;

/**
 * Trái tim module trao đổi. Quy tắc chống sai luồng: 1) Mọi thay đổi trạng thái
 * đi qua act() -> ExchangeFlow (bảng luồng duy nhất) -> moveTo(). 2) act() khóa
 * dòng giao dịch (FOR UPDATE) và kiểm tra quyền, trạng thái, điều kiện trước
 * khi làm gì. 3) Bấm lặp lại hành động "cả hai cùng làm" không gây lỗi và không
 * ghi trùng (khóa chính EXCHANGE_STEPS). 4) Server tự tính giá trị, tiền bù,
 * tiền cọc từ dữ liệu trong DB; không tin số tiền client gửi lên. 5) Trigger
 * SQL chặn lần nữa các bước nhảy trạng thái sai.
 */
@Service
public class ExchangeService {
	/** Trạng thái đơn thuê còn "giữ" món đồ. */
	private static final String ACTIVE_RENTAL = "('escrow_held','confirmed','item_received','in_use','returned','disputed')";
	public static final int DUE_SOON_DAYS = 1;

	private final JdbcTemplate jdbc;
	private final ExchangeEscrow escrow;
	/**
	 * Đề nghị không được trả lời sau số giờ này sẽ hết hạn (giá trị khởi đầu, chỉnh
	 * được).
	 */
	@Value("${eventkit.exchange.propose-ttl-hours:72}")
	private int proposeTtlHours;

	public ExchangeService(JdbcTemplate jdbc, ExchangeEscrow escrow) {
		this.jdbc = jdbc;
		this.escrow = escrow;
	}

	/** Dữ liệu kèm theo hành động của người dùng. */
	public record Body(String note, List<String> evidenceUrls, String serialSeen, String outcome, String ip) {
		public String evidenceJoined() {
			if (evidenceUrls == null)
				return "";
			StringBuilder sb = new StringBuilder();
			for (String u : evidenceUrls) {
				if (u == null || u.isBlank())
					continue;
				if (sb.length() > 0)
					sb.append('\n');
				sb.append(u.trim());
			}
			return sb.toString();
		}
	}

	// ------------------------------------------------------------------ đọc dữ
	// liệu

	private Map<String, Object> lock(String id) {
		List<Map<String, Object>> l = jdbc.queryForList(
				"SELECT exchange_id, kind, proposer_id, receiver_id, proposer_item_id, receiver_item_id, "
						+ "proposer_value, receiver_value, topup_amount, topup_payer_id, deposit_proposer, deposit_receiver, "
						+ "due_date, warranty_days, status, version, in_exchange_at FROM EXCHANGES WHERE exchange_id = ? FOR UPDATE",
				id);
		if (l.isEmpty())
			throw notFound("Không có giao dịch này");
		return l.get(0);
	}

	private Map<String, Object> item(long itemId) {
		List<Map<String, Object>> l = jdbc.queryForList(
				"SELECT i.item_id, i.owner_id, i.category_id, i.title, i.status, i.availability, i.est_value, i.serial_no, "
						+ "i.swap_temp, i.swap_perm, i.swap_review_status FROM ITEMS i WHERE i.item_id = ?",
				itemId);
		if (l.isEmpty())
			throw notFound("Không có sản phẩm #" + itemId);
		return l.get(0);
	}

	Map<String, Object> rule(long categoryId, String kind) {
		List<Map<String, Object>> l = jdbc.queryForList(
				"SELECT allow_temp, allow_perm, require_serial, max_temp_days, warranty_days, deposit_pct_temp, deposit_pct_perm "
						+ "FROM EXCHANGE_CATEGORY_RULES WHERE category_id = ?",
				categoryId);
		if (l.isEmpty())
			throw bad("Nhóm hàng này chưa mở trao đổi");
		Map<String, Object> r = l.get(0);
		boolean ok = "temp".equals(kind) ? lng(r, "ALLOW_TEMP") == 1 : lng(r, "ALLOW_PERM") == 1;
		if (!ok)
			throw bad("Nhóm hàng này không cho phép " + ("temp".equals(kind) ? "đổi tạm" : "đổi hẳn"));
		return r;
	}

	private void requireUser(long uid, String who) {
		List<Map<String, Object>> l = jdbc
				.queryForList("SELECT status, kyc_status, is_locked FROM USERS WHERE user_id = ?", uid);
		if (l.isEmpty())
			throw notFound("Không có tài khoản " + who);
		Map<String, Object> u = l.get(0);
		if (!"ACTIVE".equalsIgnoreCase(str(u, "STATUS")) || lng(u, "IS_LOCKED") == 1)
			throw bad("Tài khoản " + who + " đang bị khóa");
		if (!"verified".equals(str(u, "KYC_STATUS")))
			throw bad("Tài khoản " + who + " chưa xác minh danh tính (KYC)");
	}

	/** Món đồ có đủ điều kiện để nằm trong một giao dịch trao đổi không. */
	private void requireTradable(Map<String, Object> it, String kind, String label) {
		long id = lng(it, "ITEM_ID");
		if (!"active".equals(str(it, "STATUS")))
			throw bad(label + " chưa được duyệt hoặc đang ẩn");
		if ("unavailable".equals(str(it, "AVAILABILITY")))
			throw bad(label + " hiện không khả dụng");
		if (!"approved".equals(str(it, "SWAP_REVIEW_STATUS")))
			throw bad(label + " chưa được duyệt để trao đổi");
		boolean flag = "temp".equals(kind) ? lng(it, "SWAP_TEMP") == 1 : lng(it, "SWAP_PERM") == 1;
		if (!flag)
			throw bad(label + " không bật hình thức " + ("temp".equals(kind) ? "đổi tạm" : "đổi hẳn"));
		if (it.get("EST_VALUE") == null)
			throw bad(label + " chưa có giá trị quy đổi");
		Long locked = jdbc.queryForObject("SELECT COUNT(*) FROM EXCHANGE_ITEM_LOCKS WHERE item_id = ?", Long.class, id);
		if (locked != null && locked > 0)
			throw conflict(label + " đang nằm trong một giao dịch trao đổi khác");
		Long rented = jdbc.queryForObject(
				"SELECT COUNT(*) FROM RENTALS WHERE item_id = ? AND status IN " + ACTIVE_RENTAL, Long.class, id);
		if (rented != null && rented > 0)
			throw conflict(label + " đang có đơn thuê chưa hoàn tất");
	}

	private Set<Actor> rolesOf(Map<String, Object> ex, long uid, boolean admin) {
		Set<Actor> s = EnumSet.noneOf(Actor.class);
		if (lng(ex, "PROPOSER_ID") == uid)
			s.add(Actor.PROPOSER);
		if (lng(ex, "RECEIVER_ID") == uid)
			s.add(Actor.RECEIVER);
		if (admin)
			s.add(Actor.ADMIN);
		return s;
	}

	private boolean hasStep(String id, String step, long uid) {
		Long c = jdbc.queryForObject(
				"SELECT COUNT(*) FROM EXCHANGE_STEPS WHERE exchange_id = ? AND step = ? AND user_id = ?", Long.class,
				id, step, uid);
		return c != null && c > 0;
	}

	private long countSteps(String id, String step) {
		Long c = jdbc.queryForObject("SELECT COUNT(*) FROM EXCHANGE_STEPS WHERE exchange_id = ? AND step = ?",
				Long.class, id, step);
		return c == null ? 0 : c;
	}

	// ------------------------------------------------------------------ ghi sự
	// kiện, thông báo

	private void event(String id, Long actor, String action, String from, String to, String note) {
		jdbc.update(
				"INSERT INTO EXCHANGE_EVENTS(exchange_id, actor_id, action, from_status, to_status, note) VALUES (?,?,?,?,?,?)",
				id, actor, action, from, to,
				note == null ? null : (note.length() > 990 ? note.substring(0, 990) : note));
	}

	/** Lỗi thông báo không được làm hỏng giao dịch. */
	private void notify(long userId, String msg) {
		try {
			jdbc.update("INSERT INTO NOTIFICATIONS(user_id, message, type) VALUES (?,?,'exchange')", userId,
					msg.length() > 480 ? msg.substring(0, 480) : msg);
		} catch (Exception ignore) {
		}
	}

	private String shortId(String id) {
		return id.substring(0, Math.min(8, id.length()));
	}

	private void moveTo(Map<String, Object> ex, ExStatus to, ExAction action, Long actorId, String note) {
		String id = str(ex, "EXCHANGE_ID");
		ExStatus from = ExStatus.of(str(ex, "STATUS"));
		int n = jdbc.update(
				"UPDATE EXCHANGES SET status = ?, version = version + 1 WHERE exchange_id = ? AND status = ? AND version = ?",
				to.db(), id, from.db(), lng(ex, "VERSION"));
		if (n != 1)
			throw conflict("Giao dịch vừa được cập nhật ở nơi khác, hãy tải lại trang");
		event(id, actorId, action.name(), from.db(), to.db(), note);
		if (to.terminal())
			jdbc.update("DELETE FROM EXCHANGE_ITEM_LOCKS WHERE exchange_id = ?", id);
		ex.put("STATUS", to.db().toUpperCase());
		ex.put("VERSION", lng(ex, "VERSION") + 1);
	}

	// ------------------------------------------------------------------ đề nghị

	@Transactional
	public String propose(long uid, String kind, long myItemId, long targetItemId, String dueDateStr, String message) {
		if (!"temp".equals(kind) && !"perm".equals(kind))
			throw bad("Loại trao đổi không hợp lệ");
		Map<String, Object> mine = item(myItemId), theirs = item(targetItemId);
		if (lng(mine, "OWNER_ID") != uid)
			throw forbidden("Món này không phải của bạn");
		long other = lng(theirs, "OWNER_ID");
		if (other == uid)
			throw bad("Không thể trao đổi với chính mình");
		requireUser(uid, "của bạn");
		requireUser(other, "của đối phương");
		requireTradable(mine, kind, "Món của bạn");
		requireTradable(theirs, kind, "Món muốn đổi");

		Map<String, Object> ruleMine = rule(lng(mine, "CATEGORY_ID"), kind);
		Map<String, Object> ruleTheirs = rule(lng(theirs, "CATEGORY_ID"), kind);
		long vMine = lng(mine, "EST_VALUE"), vTheirs = lng(theirs, "EST_VALUE");

		LocalDate due = null;
		long warranty = 0;
		long topup = 0;
		Long topupPayer = null;
		String depCol = "temp".equals(kind) ? "DEPOSIT_PCT_TEMP" : "DEPOSIT_PCT_PERM";
		if ("temp".equals(kind)) {
			if (dueDateStr == null || dueDateStr.isBlank())
				throw bad("Đổi tạm cần ngày trả");
			try {
				due = LocalDate.parse(dueDateStr);
			} catch (Exception e) {
				throw bad("Ngày trả không hợp lệ");
			}
			long maxDays = Math.min(lng(ruleMine, "MAX_TEMP_DAYS"), lng(ruleTheirs, "MAX_TEMP_DAYS"));
			LocalDate today = LocalDate.now();
			if (!due.isAfter(today))
				throw bad("Ngày trả phải sau hôm nay");
			if (due.isAfter(today.plusDays(maxDays)))
				throw bad("Đổi tạm tối đa " + maxDays + " ngày với nhóm hàng này");
		} else {
			warranty = Math.max(lng(ruleMine, "WARRANTY_DAYS"), lng(ruleTheirs, "WARRANTY_DAYS"));
			long diff = vMine - vTheirs; // mình đưa món giá trị cao hơn -> đối phương bù
			if (diff > 0) {
				topup = diff;
				topupPayer = other;
			} else if (diff < 0) {
				topup = -diff;
				topupPayer = uid;
			}
		}
		// Mỗi bên giữ món của người kia nên đặt cọc theo giá trị món đang giữ.
		long depProposer = vTheirs * lng(ruleTheirs, depCol) / 100;
		long depReceiver = vMine * lng(ruleMine, depCol) / 100;

		String id = UUID.randomUUID().toString();
		try {
			jdbc.update(
					"INSERT INTO EXCHANGES(exchange_id, kind, proposer_id, receiver_id, proposer_item_id, receiver_item_id, "
							+ "proposer_value, receiver_value, topup_amount, topup_payer_id, deposit_proposer, deposit_receiver, due_date, "
							+ "warranty_days, message, expires_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, SYSTIMESTAMP + NUMTODSINTERVAL(?, 'HOUR'))",
					id, kind, uid, other, myItemId, targetItemId, vMine, vTheirs, topup, topupPayer, depProposer,
					depReceiver, due == null ? null : java.sql.Date.valueOf(due), warranty,
					message == null ? null : (message.length() > 490 ? message.substring(0, 490) : message),
					proposeTtlHours);
		} catch (DuplicateKeyException e) {
			throw conflict("Đã có đề nghị đang chạy cho cặp sản phẩm này");
		}
		event(id, uid, "PROPOSE", null, "proposed", message);
		notify(other, "Bạn có đề nghị " + ("temp".equals(kind) ? "đổi tạm" : "đổi hẳn") + " mới cho \""
				+ str(theirs, "TITLE") + "\".");
		return id;
	}

	// ------------------------------------------------------------------ hành động

	@Transactional
	public Map<String, Object> act(String id, long uid, boolean admin, ExAction action, Body b) {
		Map<String, Object> ex = lock(id);
		ExStatus st = ExStatus.of(str(ex, "STATUS"));
		String kind = str(ex, "KIND");
		Set<Actor> roles = rolesOf(ex, uid, admin);
		if (roles.isEmpty())
			throw forbidden("Bạn không thuộc giao dịch này");

		Optional<Rule> found = ExchangeFlow.find(st, action);
		if (found.isEmpty()) {
			// Bấm lặp lại hành động của mình sau khi trạng thái đã chuyển tiếp: trả về
			// trạng thái hiện tại, không báo lỗi.
			if (isBothAction(action) && hasStep(id, ExchangeFlow.stepFor(action, kind), uid))
				return detail(id, uid, admin);
			throw conflict("Không thể \"" + action.slug() + "\" khi giao dịch đang ở trạng thái " + st.db());
		}
		Rule rule = found.get();
		Actor actor = null;
		for (Actor a : rule.actors())
			if (roles.contains(a)) {
				actor = a;
				break;
			}
		if (actor == null)
			throw forbidden("Bạn không có quyền thực hiện thao tác này");
		if (rule.both() && hasStep(id, ExchangeFlow.stepFor(action, kind), uid))
			return detail(id, uid, admin);

		boolean isProposer = lng(ex, "PROPOSER_ID") == uid;
		long partner = isProposer ? lng(ex, "RECEIVER_ID") : lng(ex, "PROPOSER_ID");
		String ref = shortId(id);

		switch (action) {
		case ACCEPT -> {
			Long alive = jdbc.queryForObject(
					"SELECT COUNT(*) FROM EXCHANGES WHERE exchange_id = ? AND expires_at > SYSTIMESTAMP", Long.class,
					id);
			if (alive == null || alive == 0)
				throw conflict("Đề nghị đã hết hạn");
			Map<String, Object> pi = item(lng(ex, "PROPOSER_ITEM_ID")), ri = item(lng(ex, "RECEIVER_ITEM_ID"));
			requireUser(lng(ex, "PROPOSER_ID"), "người đề nghị");
			requireUser(lng(ex, "RECEIVER_ID"), "của bạn");
			requireTradable(pi, kind, "Món của người đề nghị");
			requireTradable(ri, kind, "Món của bạn");
			try {
				jdbc.update("INSERT INTO EXCHANGE_ITEM_LOCKS(item_id, exchange_id) VALUES (?,?)", lng(pi, "ITEM_ID"),
						id);
				jdbc.update("INSERT INTO EXCHANGE_ITEM_LOCKS(item_id, exchange_id) VALUES (?,?)", lng(ri, "ITEM_ID"),
						id);
			} catch (DuplicateKeyException e) {
				throw conflict("Một trong hai món vừa được dùng cho giao dịch khác");
			}
			String no = "EX-" + LocalDate.now().getYear() + "-"
					+ UUID.randomUUID().toString().substring(0, 8).toUpperCase();
			String text = buildContract(ex, pi, ri, no);
			jdbc.update(
					"UPDATE EXCHANGES SET contract_no = ?, contract_text = ?, contract_hash = ? WHERE exchange_id = ?",
					no, text, sha256(text), id);
			moveTo(ex, ExStatus.ACCEPTED, action, uid, b.note());
			notify(partner, "Đề nghị trao đổi " + ref + " đã được chấp nhận. Hãy đọc và ký hợp đồng.");
		}
		case REJECT -> {
			moveTo(ex, ExStatus.REJECTED, action, uid, b.note());
			notify(partner, "Đề nghị trao đổi " + ref + " bị từ chối.");
		}
		case CANCEL -> {
			if (st == ExStatus.FUNDED && countSteps(id, "received") > 0)
				throw conflict("Đã có bên xác nhận nhận đồ, không thể hủy. Hãy mở tranh chấp nếu có vấn đề");
			refundAllHeld(ex);
			moveTo(ex, ExStatus.CANCELLED, action, uid, b.note());
			notify(partner, "Giao dịch trao đổi " + ref + " đã bị hủy; tiền đã nộp (nếu có) được hoàn lại.");
		}
		case SIGN -> {
			recordStep(id, "sign", uid, null, null, b);
			advanceIfBoth(ex, "sign", ExStatus.SIGNED, action, uid, "Cả hai đã ký hợp đồng");
		}
		case PAY_DEPOSIT -> {
			long amount = isProposer ? lng(ex, "DEPOSIT_PROPOSER") : lng(ex, "DEPOSIT_RECEIVER");
			Long payer = lngOrNull(ex, "TOPUP_PAYER_ID");
			if (payer != null && payer == uid)
				amount += lng(ex, "TOPUP_AMOUNT");
			escrow.hold(id, uid, amount, "Cọc và tiền bù nộp vào ký quỹ");
			recordStep(id, "deposit", uid, null, null, b);
			advanceIfBoth(ex, "deposit", ExStatus.FUNDED, action, uid, "Cả hai đã nộp cọc");
		}
		case CONFIRM_RECEIVED -> {
			if (b.evidenceJoined().isEmpty())
				throw bad("Cần ít nhất 1 ảnh hoặc video lúc nhận đồ");
			long otherItemId = isProposer ? lng(ex, "RECEIVER_ITEM_ID") : lng(ex, "PROPOSER_ITEM_ID");
			String serial = jdbc
					.queryForList("SELECT serial_no FROM ITEMS WHERE item_id = ?", String.class, otherItemId).stream()
					.findFirst().orElse(null);
			if (serial != null && !serial.equals(normSerial(b.serialSeen())))
				throw bad(
						"Serial bạn nhập không khớp với tin đăng. Nếu đồ không đúng mô tả, hãy mở tranh chấp thay vì xác nhận.");
			recordStep(id, "received", uid, b.evidenceJoined(), normSerial(b.serialSeen()), b);
			advanceIfBoth(ex, "received", ExStatus.IN_EXCHANGE, action, uid, "Cả hai đã nhận đồ");
		}
		case CLOSE -> {
			String step = ExchangeFlow.stepFor(ExAction.CLOSE, kind);
			if ("temp".equals(kind) && b.evidenceJoined().isEmpty())
				throw bad("Cần ảnh hoặc video tình trạng đồ khi nhận lại");
			recordStep(id, step, uid, b.evidenceJoined(), null, b);
			if (countSteps(id, step) >= 2) {
				settle(ex, "release_all");
				moveTo(ex, ExStatus.SETTLED, action, uid, "Cả hai xác nhận hoàn tất");
				notify(partner, "Giao dịch " + ref + " hoàn tất, tiền cọc đã được hoàn.");
			} else {
				notify(partner, "Đối phương đã xác nhận " + ("temp".equals(kind) ? "nhận lại đồ" : "hài lòng")
						+ " (giao dịch " + ref + ").");
			}
		}
		case OPEN_DISPUTE -> {
			String reason = b.note() == null ? "" : b.note().trim();
			if (reason.length() < 10)
				throw bad("Hãy mô tả vấn đề ít nhất 10 ký tự");
			jdbc.update("UPDATE EXCHANGES SET dispute_reason = ?, dispute_by = ? WHERE exchange_id = ?",
					reason.length() > 990 ? reason.substring(0, 990) : reason, uid, id);
			moveTo(ex, ExStatus.DISPUTED, action, uid, reason);
			notify(partner, "Đối phương mở tranh chấp cho giao dịch " + ref + ". Quản trị viên sẽ xem xét.");
		}
		case RESOLVE -> {
			if (!roles.contains(Actor.ADMIN) || roles.contains(Actor.PROPOSER) || roles.contains(Actor.RECEIVER))
				throw forbidden("Chỉ quản trị viên không thuộc giao dịch mới được giải quyết tranh chấp");
			String outcome = b.outcome();
			if (!Set.of("release_all", "refund_all", "forfeit_proposer", "forfeit_receiver").contains(outcome))
				throw bad("Kết quả không hợp lệ");
			settle(ex, outcome);
			jdbc.update("UPDATE EXCHANGES SET outcome = ?, admin_note = ? WHERE exchange_id = ?", outcome, b.note(),
					id);
			moveTo(ex, ExStatus.SETTLED, action, uid, "Admin: " + outcome + (b.note() == null ? "" : " - " + b.note()));
			notify(lng(ex, "PROPOSER_ID"), "Tranh chấp giao dịch " + ref + " đã được quản trị viên giải quyết.");
			notify(lng(ex, "RECEIVER_ID"), "Tranh chấp giao dịch " + ref + " đã được quản trị viên giải quyết.");
		}
		default -> throw bad("Hành động không được hỗ trợ");
		}
		return detail(id, uid, admin);
	}

	/** Dùng cho tác vụ định kỳ: không có người dùng, không cần quyền. */
	@Transactional
	public void systemAct(String id, ExAction action) {
		Map<String, Object> ex = lock(id);
		ExStatus st = ExStatus.of(str(ex, "STATUS"));
		Optional<Rule> r = ExchangeFlow.find(st, action);
		if (r.isEmpty() || !r.get().actors().contains(Actor.SYSTEM))
			return; // trạng thái đã đổi: bỏ qua, không lỗi
		actAsSystem(ex, action);
	}

	private void actAsSystem(Map<String, Object> ex, ExAction action) {
		String id = str(ex, "EXCHANGE_ID");
		if (action == ExAction.EXPIRE) {
			moveTo(ex, ExStatus.EXPIRED, action, null, "Quá hạn trả lời");
			notify(lng(ex, "PROPOSER_ID"), "Đề nghị trao đổi " + shortId(id) + " đã hết hạn do chưa được trả lời.");
		} else if (action == ExAction.AUTO_CLOSE && "perm".equals(str(ex, "KIND"))) {
			Long ok = jdbc.queryForObject(
					"SELECT COUNT(*) FROM EXCHANGES WHERE exchange_id = ? "
							+ "AND in_exchange_at < SYSTIMESTAMP - NUMTODSINTERVAL(warranty_days, 'DAY')",
					Long.class, id);
			if (ok == null || ok == 0)
				return;
			settle(ex, "release_all");
			moveTo(ex, ExStatus.SETTLED, action, null, "Hết thời gian bảo hành, không có tranh chấp");
			notify(lng(ex, "PROPOSER_ID"), "Giao dịch " + shortId(id) + " tự đóng, tiền cọc đã được hoàn.");
			notify(lng(ex, "RECEIVER_ID"), "Giao dịch " + shortId(id) + " tự đóng, tiền cọc đã được hoàn.");
		}
	}

	private static boolean isBothAction(ExAction a) {
		return a == ExAction.SIGN || a == ExAction.PAY_DEPOSIT || a == ExAction.CONFIRM_RECEIVED || a == ExAction.CLOSE;
	}

	private void recordStep(String id, String step, long uid, String evidence, String serialSeen, Body b) {
		try {
			jdbc.update(
					"INSERT INTO EXCHANGE_STEPS(exchange_id, step, user_id, evidence_urls, serial_seen, note, ip) VALUES (?,?,?,?,?,?,?)",
					id, step, uid,
					evidence == null || evidence.isEmpty() ? null
							: (evidence.length() > 1990 ? evidence.substring(0, 1990) : evidence),
					serialSeen,
					b.note() == null ? null : (b.note().length() > 490 ? b.note().substring(0, 490) : b.note()),
					b.ip());
		} catch (DuplicateKeyException ignore) {
			/* đã ghi: bấm lặp */ }
	}

	private void advanceIfBoth(Map<String, Object> ex, String step, ExStatus next, ExAction action, long uid,
			String note) {
		String id = str(ex, "EXCHANGE_ID");
		long other = lng(ex, "PROPOSER_ID") == uid ? lng(ex, "RECEIVER_ID") : lng(ex, "PROPOSER_ID");
		if (countSteps(id, step) >= 2) {
			moveTo(ex, next, action, uid, note);
			notify(other, "Giao dịch " + shortId(id) + ": " + note + ".");
		} else {
			event(id, uid, action.name(), str(ex, "STATUS").toLowerCase(), str(ex, "STATUS").toLowerCase(),
					"Đã xong phần của mình, chờ đối phương");
			notify(other, "Đối phương đã hoàn thành bước \"" + action.slug() + "\" của giao dịch " + shortId(id)
					+ ". Đến lượt bạn.");
		}
	}

	// ------------------------------------------------------------------ tiền

	/** Hoàn lại mọi khoản đang giữ cho đúng người nộp. */
	private void refundAllHeld(Map<String, Object> ex) {
		String id = str(ex, "EXCHANGE_ID");
		for (long u : new long[] { lng(ex, "PROPOSER_ID"), lng(ex, "RECEIVER_ID") }) {
			long held = escrow.heldBy(id, u);
			if (held > 0)
				escrow.refund(id, u, held, "Hoàn tiền do hủy giao dịch");
		}
	}

	/**
	 * Chốt tiền. Quy ước (cần thầy/luật sư xác nhận): - release_all: mỗi bên nhận
	 * lại cọc của mình; tiền bù chuyển cho bên được bù. - refund_all: giao dịch vô
	 * hiệu, hoàn mọi khoản cho đúng người nộp. - forfeit_proposer /
	 * forfeit_receiver: cọc bên vi phạm chuyển cho bên kia; cọc bên kia hoàn lại;
	 * tiền bù hoàn lại cho người nộp.
	 */
	private void settle(Map<String, Object> ex, String outcome) {
		String id = str(ex, "EXCHANGE_ID");
		long p = lng(ex, "PROPOSER_ID"), r = lng(ex, "RECEIVER_ID");
		long depP = lng(ex, "DEPOSIT_PROPOSER"), depR = lng(ex, "DEPOSIT_RECEIVER");
		long topup = lng(ex, "TOPUP_AMOUNT");
		Long payer = lngOrNull(ex, "TOPUP_PAYER_ID");
		switch (outcome) {
		case "release_all" -> {
			escrow.refund(id, p, depP, "Hoàn cọc");
			escrow.refund(id, r, depR, "Hoàn cọc");
			if (topup > 0 && payer != null)
				escrow.payout(id, payer == p ? r : p, topup, "Tiền bù chênh lệch");
		}
		case "refund_all" -> { // giao dịch coi như không xảy ra (ví dụ chưa giao đồ): hoàn mọi khoản cho người
								// nộp
			escrow.refund(id, p, depP, "Hoàn cọc (giao dịch vô hiệu)");
			escrow.refund(id, r, depR, "Hoàn cọc (giao dịch vô hiệu)");
			if (topup > 0 && payer != null)
				escrow.refund(id, payer, topup, "Hoàn tiền bù");
		}
		case "forfeit_proposer" -> {
			escrow.payout(id, r, depP, "Nhận cọc của bên vi phạm");
			escrow.refund(id, r, depR, "Hoàn cọc");
			if (topup > 0 && payer != null)
				escrow.refund(id, payer, topup, "Hoàn tiền bù");
		}
		case "forfeit_receiver" -> {
			escrow.payout(id, p, depR, "Nhận cọc của bên vi phạm");
			escrow.refund(id, p, depP, "Hoàn cọc");
			if (topup > 0 && payer != null)
				escrow.refund(id, payer, topup, "Hoàn tiền bù");
		}
		default -> throw bad("Kết quả không hợp lệ");
		}
	}

	// ------------------------------------------------------------------ hợp đồng

	private String buildContract(Map<String, Object> ex, Map<String, Object> pi, Map<String, Object> ri, String no) {
		String pName = jdbc.queryForObject("SELECT full_name FROM USERS WHERE user_id = ?", String.class,
				lng(ex, "PROPOSER_ID"));
		String rName = jdbc.queryForObject("SELECT full_name FROM USERS WHERE user_id = ?", String.class,
				lng(ex, "RECEIVER_ID"));
		boolean temp = "temp".equals(str(ex, "KIND"));
		String pSer = jdbc
				.queryForList("SELECT serial_no FROM ITEMS WHERE item_id = ?", String.class, lng(pi, "ITEM_ID"))
				.stream().findFirst().orElse(null);
		String rSer = jdbc
				.queryForList("SELECT serial_no FROM ITEMS WHERE item_id = ?", String.class, lng(ri, "ITEM_ID"))
				.stream().findFirst().orElse(null);
		List<String> L = new ArrayList<>();
		L.add(temp ? "HỢP ĐỒNG ĐỔI TẠM ĐỒ (MƯỢN ĐỔI) ĐIỆN TỬ" : "HỢP ĐỒNG ĐỔI HẲN ĐỒ ĐIỆN TỬ");
		L.add("Số: " + no + "   Ngày lập: " + LocalDate.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy")));
		L.add("");
		L.add("BÊN A: " + pName + "    BÊN B: " + rName);
		L.add("ĐIỀU 1. TÀI SẢN: Bên A đưa \"" + str(pi, "TITLE") + "\" (mã " + lng(pi, "ITEM_ID") + ", serial "
				+ (pSer == null ? "không có" : serialHint(pSer)) + ", giá trị quy đổi "
				+ money(lng(ex, "PROPOSER_VALUE")) + "). Bên B đưa \"" + str(ri, "TITLE") + "\" (mã "
				+ lng(ri, "ITEM_ID") + ", serial " + (rSer == null ? "không có" : serialHint(rSer))
				+ ", giá trị quy đổi " + money(lng(ex, "RECEIVER_VALUE")) + ").");
		if (temp) {
			L.add("ĐIỀU 2. THỜI HẠN: hai bên dùng tài sản của nhau đến hết ngày "
					+ Ex.date(ex.get("DUE_DATE")).format(DateTimeFormatter.ofPattern("dd/MM/yyyy"))
					+ " rồi trả lại đúng tài sản ban đầu, đúng tình trạng. Đây là quan hệ mượn tài sản, quyền sở hữu không thay đổi.");
		} else {
			L.add("ĐIỀU 2. CHUYỂN GIAO: hai bên chuyển tài sản cho nhau theo giá trị quy đổi đã thống nhất; thời gian kiểm tra sau nhận là "
					+ lng(ex, "WARRANTY_DAYS")
					+ " ngày. Việc chuyển quyền sở hữu với tài sản phải đăng ký (nếu có) thực hiện theo thủ tục pháp luật quy định, nền tảng không thay thế thủ tục đó.");
		}
		long topup = lng(ex, "TOPUP_AMOUNT");
		L.add("ĐIỀU 3. TIỀN BÙ: " + (topup > 0
				? "bên được chỉ định nộp " + money(topup) + " vào ký quỹ, chuyển cho bên kia khi giao dịch hoàn tất."
				: "không có tiền bù."));
		L.add("ĐIỀU 4. TIỀN CỌC: Bên A nộp " + money(lng(ex, "DEPOSIT_PROPOSER")) + ", Bên B nộp "
				+ money(lng(ex, "DEPOSIT_RECEIVER"))
				+ ", do nền tảng giữ (ký quỹ). Cọc hoàn lại khi hai bên xác nhận hoàn tất; nếu một bên vi phạm, quản trị viên nền tảng quyết định theo bằng chứng.");
		L.add("ĐIỀU 5. BÀN GIAO: mỗi bên chụp ảnh/video tình trạng và số serial khi giao và khi nhận; thời điểm xác nhận trên nền tảng là thời điểm giao nhận.");
		L.add("ĐIỀU 6. HƯ HỎNG, MẤT MÁT, QUÁ HẠN: bên giữ tài sản chịu trách nhiệm theo thiệt hại thực tế; trả muộn không làm tự động chuyển quyền sở hữu; tranh chấp do quản trị viên xem xét, không đạt thì giải quyết tại Tòa án có thẩm quyền.");
		L.add("ĐIỀU 7. XÁC NHẬN ĐIỆN TỬ: hai bên bấm \"Đồng ý\" trên nền tảng; nền tảng lưu thời điểm, địa chỉ IP và mã băm nội dung. Đây không phải chữ ký số có chứng thực và cần luật sư rà soát trước khi áp dụng thật.");
		return String.join("\n", L);
	}

	private static String money(long v) {
		return String.format("%,d đ", v).replace(',', '.');
	}

	private static String sha256(String s) {
		try {
			byte[] h = MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8));
			StringBuilder sb = new StringBuilder();
			for (byte x : h)
				sb.append(String.format("%02x", x));
			return sb.toString();
		} catch (Exception e) {
			throw new IllegalStateException(e);
		}
	}

	// ------------------------------------------------------------------ xem

	public List<Map<String, Object>> mine(long uid) {
		List<Map<String, Object>> rows = jdbc.queryForList(
				"SELECT e.exchange_id, e.kind, e.status, e.due_date, e.created_at, e.proposer_id, e.receiver_id, "
						+ "pi.title AS p_title, ri.title AS r_title, pu.full_name AS p_name, ru.full_name AS r_name "
						+ "FROM EXCHANGES e JOIN ITEMS pi ON pi.item_id = e.proposer_item_id JOIN ITEMS ri ON ri.item_id = e.receiver_item_id "
						+ "JOIN USERS pu ON pu.user_id = e.proposer_id JOIN USERS ru ON ru.user_id = e.receiver_id "
						+ "WHERE e.proposer_id = ? OR e.receiver_id = ? ORDER BY e.created_at DESC",
				uid, uid);
		List<Map<String, Object>> out = new ArrayList<>();
		for (Map<String, Object> r : rows) {
			boolean iAmProposer = lng(r, "PROPOSER_ID") == uid;
			Map<String, Object> m = new LinkedHashMap<>();
			m.put("id", str(r, "EXCHANGE_ID"));
			m.put("kind", str(r, "KIND"));
			m.put("status", str(r, "STATUS"));
			m.put("derived", derived(str(r, "KIND"), str(r, "STATUS"), r.get("DUE_DATE")));
			m.put("role", iAmProposer ? "proposer" : "receiver");
			m.put("myItem", iAmProposer ? str(r, "P_TITLE") : str(r, "R_TITLE"));
			m.put("theirItem", iAmProposer ? str(r, "R_TITLE") : str(r, "P_TITLE"));
			m.put("partner", iAmProposer ? str(r, "R_NAME") : str(r, "P_NAME"));
			LocalDate d = Ex.date(r.get("DUE_DATE"));
			m.put("dueDate", d == null ? null : d.toString());
			m.put("createdAt", String.valueOf(r.get("CREATED_AT")));
			out.add(m);
		}
		return out;
	}

	/**
	 * Nhãn "sắp đến hạn / quá hạn" tính từ ngày trả, không lưu DB để không bao giờ
	 * lệch.
	 */
	static String derived(String kind, String status, Object dueDate) {
		if (!"temp".equals(kind) || !"in_exchange".equals(status) || dueDate == null)
			return null;
		LocalDate due = Ex.date(dueDate), today = LocalDate.now();
		if (today.isAfter(due))
			return "overdue";
		if (!today.plusDays(DUE_SOON_DAYS).isBefore(due))
			return "due_soon";
		return null;
	}

	public Map<String, Object> detail(String id, long uid, boolean admin) {
		List<Map<String, Object>> l = jdbc.queryForList("SELECT * FROM EXCHANGES WHERE exchange_id = ?", id);
		if (l.isEmpty())
			throw notFound("Không có giao dịch này");
		Map<String, Object> ex = l.get(0);
		Set<Actor> roles = rolesOf(ex, uid, admin);
		if (roles.isEmpty())
			throw forbidden("Bạn không thuộc giao dịch này");
		ExStatus st = ExStatus.of(str(ex, "STATUS"));
		String kind = str(ex, "KIND");
		boolean iAmProposer = roles.contains(Actor.PROPOSER);

		Map<String, Object> m = new LinkedHashMap<>();
		m.put("id", id);
		m.put("kind", kind);
		m.put("status", st.db());
		m.put("derived", derived(kind, st.db(), ex.get("DUE_DATE")));
		m.put("myRole",
				roles.contains(Actor.PROPOSER) ? "proposer" : roles.contains(Actor.RECEIVER) ? "receiver" : "admin");
		LocalDate due = Ex.date(ex.get("DUE_DATE"));
		m.put("dueDate", due == null ? null : due.toString());
		m.put("warrantyDays", lng(ex, "WARRANTY_DAYS"));
		m.put("message", str(ex, "MESSAGE"));
		m.put("topup", Map.of("amount", lng(ex, "TOPUP_AMOUNT"), "payerId",
				ex.get("TOPUP_PAYER_ID") == null ? 0 : lng(ex, "TOPUP_PAYER_ID")));
		m.put("deposit", Map.of("proposer", lng(ex, "DEPOSIT_PROPOSER"), "receiver", lng(ex, "DEPOSIT_RECEIVER")));
		m.put("disputeReason", str(ex, "DISPUTE_REASON"));
		m.put("outcome", str(ex, "OUTCOME"));
		m.put("proposer", party(lng(ex, "PROPOSER_ID"), lng(ex, "PROPOSER_ITEM_ID"), lng(ex, "PROPOSER_VALUE")));
		m.put("receiver", party(lng(ex, "RECEIVER_ID"), lng(ex, "RECEIVER_ITEM_ID"), lng(ex, "RECEIVER_VALUE")));
		if (st != ExStatus.PROPOSED && st != ExStatus.REJECTED && st != ExStatus.EXPIRED) {
			m.put("contract", Map.of("no", String.valueOf(str(ex, "CONTRACT_NO")), "hash",
					String.valueOf(str(ex, "CONTRACT_HASH")), "text", String.valueOf(clob(ex.get("CONTRACT_TEXT")))));
		}

		List<Map<String, Object>> steps = new ArrayList<>();
		for (Map<String, Object> s : jdbc.queryForList(
				"SELECT step, user_id, evidence_urls, done_at FROM EXCHANGE_STEPS WHERE exchange_id = ? ORDER BY done_at",
				id)) {
			Map<String, Object> x = new LinkedHashMap<>();
			x.put("step", str(s, "STEP"));
			x.put("userId", lng(s, "USER_ID"));
			x.put("doneAt", String.valueOf(s.get("DONE_AT")));
			x.put("evidence", str(s, "EVIDENCE_URLS"));
			steps.add(x);
		}
		m.put("steps", steps);

		List<Map<String, Object>> ledger = new ArrayList<>();
		for (Map<String, Object> s : jdbc.queryForList(
				"SELECT user_id, entry_type, amount, note, created_at FROM EXCHANGE_LEDGER WHERE exchange_id = ? ORDER BY ledger_id",
				id)) {
			Map<String, Object> x = new LinkedHashMap<>();
			x.put("userId", lng(s, "USER_ID"));
			x.put("type", str(s, "ENTRY_TYPE"));
			x.put("amount", lng(s, "AMOUNT"));
			x.put("note", str(s, "NOTE"));
			x.put("at", String.valueOf(s.get("CREATED_AT")));
			ledger.add(x);
		}
		m.put("ledger", ledger);

		List<Map<String, Object>> events = new ArrayList<>();
		for (Map<String, Object> s : jdbc.queryForList(
				"SELECT actor_id, action, from_status, to_status, note, created_at FROM EXCHANGE_EVENTS WHERE exchange_id = ? ORDER BY event_id",
				id)) {
			Map<String, Object> x = new LinkedHashMap<>();
			x.put("actorId", s.get("ACTOR_ID") == null ? null : lng(s, "ACTOR_ID"));
			x.put("action", str(s, "ACTION"));
			x.put("from", str(s, "FROM_STATUS"));
			x.put("to", str(s, "TO_STATUS"));
			x.put("note", str(s, "NOTE"));
			x.put("at", String.valueOf(s.get("CREATED_AT")));
			events.add(x);
		}
		m.put("events", events);

		// UI chỉ vẽ nút trong danh sách này: không có đường nào để bấm sai luồng.
		Actor role = roles.contains(Actor.PROPOSER) ? Actor.PROPOSER
				: roles.contains(Actor.RECEIVER) ? Actor.RECEIVER : Actor.ADMIN;
		List<String> allowed = new ArrayList<>();
		for (ExAction a : ExchangeFlow.allowed(st, role, kind)) {
			Rule rr = ExchangeFlow.find(st, a).orElseThrow();
			if (rr.both() && hasStep(id, ExchangeFlow.stepFor(a, kind), uid))
				continue; // phần của mình đã xong
			if (a == ExAction.CANCEL && st == ExStatus.FUNDED && countSteps(id, "received") > 0)
				continue;
			allowed.add(a.slug());
		}
		m.put("allowedActions", allowed);
		return m;
	}

	private Map<String, Object> party(long userId, long itemId, long value) {
		Map<String, Object> out = new LinkedHashMap<>();
		out.put("userId", userId);
		String name = jdbc.queryForList("SELECT full_name FROM USERS WHERE user_id = ?", String.class, userId).stream()
				.findFirst().orElse("");
		out.put("name", name);
		List<Map<String, Object>> it = jdbc.queryForList("SELECT title, serial_no FROM ITEMS WHERE item_id = ?",
				itemId);
		out.put("itemId", itemId);
		out.put("itemTitle", it.isEmpty() ? "" : str(it.get(0), "TITLE"));
		out.put("value", value);
		String serial = it.isEmpty() ? null : str(it.get(0), "SERIAL_NO");
		out.put("serialHint", serialHint(serial));
		List<String> imgs = jdbc.queryForList(
				"SELECT image_url FROM ITEM_IMAGES WHERE item_id = ? ORDER BY sort_order, image_id FETCH FIRST 1 ROWS ONLY",
				String.class, itemId);
		out.put("image", imgs.isEmpty() ? null : imgs.get(0));
		return out;
	}

	// ------------------------------------------------------------------ cổng thanh
	// toán (SePay)

	/**
	 * Số tiền user phải nộp ở bước nộp cọc (cọc của mình + tiền bù nếu mình là bên
	 * bù). Cùng công thức với PAY_DEPOSIT trong act(); kiểm tra đúng trạng thái và
	 * đúng người trước khi tạo mã QR.
	 */
	public long depositDue(String id, long uid) {
		List<Map<String, Object>> l = jdbc.queryForList(
				"SELECT proposer_id, receiver_id, topup_amount, topup_payer_id, deposit_proposer, deposit_receiver, status "
						+ "FROM EXCHANGES WHERE exchange_id = ?",
				id);
		if (l.isEmpty())
			throw notFound("Không có giao dịch này");
		Map<String, Object> ex = l.get(0);
		boolean isProposer = lng(ex, "PROPOSER_ID") == uid;
		if (!isProposer && lng(ex, "RECEIVER_ID") != uid)
			throw forbidden("Bạn không thuộc giao dịch này");
		if (!ExStatus.SIGNED.db().equals(str(ex, "STATUS")))
			throw conflict("Giao dịch chưa ở bước nộp cọc");
		if (hasStep(id, "deposit", uid))
			throw conflict("Bạn đã nộp cọc cho giao dịch này");
		long amount = isProposer ? lng(ex, "DEPOSIT_PROPOSER") : lng(ex, "DEPOSIT_RECEIVER");
		Long payer = lngOrNull(ex, "TOPUP_PAYER_ID");
		if (payer != null && payer == uid)
			amount += lng(ex, "TOPUP_AMOUNT");
		return amount;
	}

	/**
	 * Cổng thanh toán báo tiền đã về: ghi nhận PAY_DEPOSIT thay cho user (đi qua
	 * act() như mọi hành động khác). REQUIRES_NEW: nếu giao dịch đã đổi trạng thái
	 * (bị hủy...) thì chỉ phần này lỗi, không làm hỏng việc lưu thanh toán.
	 */
	@Transactional(propagation = Propagation.REQUIRES_NEW)
	public void payDepositFromGateway(String id, long uid, String note) {
		act(id, uid, false, ExAction.PAY_DEPOSIT, new Body(note, null, null, null, "payment-gateway"));
	}

	// ------------------------------------------------------------------ tác vụ
	// định kỳ

	public List<String> idsToExpire() {
		return jdbc.queryForList(
				"SELECT exchange_id FROM EXCHANGES WHERE status = 'proposed' AND expires_at < SYSTIMESTAMP",
				String.class);
	}

	public List<String> idsToAutoClose() {
		return jdbc.queryForList("SELECT exchange_id FROM EXCHANGES WHERE status = 'in_exchange' AND kind = 'perm' "
				+ "AND in_exchange_at < SYSTIMESTAMP - NUMTODSINTERVAL(warranty_days, 'DAY')", String.class);
	}
}