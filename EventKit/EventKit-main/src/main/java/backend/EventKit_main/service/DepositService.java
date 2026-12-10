package backend.EventKit_main.service;

import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class DepositService {
	public static final int OWNER_CLAIM_DAYS = 3;
	public static final int RENTER_RESPOND_HOURS = 48;

	private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(DepositService.class);

	private final JdbcTemplate jdbc;
	private final RentalService rentalService;
	/**
	 * Mac dinh BAT: settle() da tao dung khoan giai ngan (PAYOUTS) + hoan tien (REFUNDS) cho admin
	 * chuyen khoan. Tat bang eventkit.deposit.auto-jobs=false.
	 */
	@Value("${eventkit.deposit.auto-jobs:true}")
	private boolean autoJobsEnabled;

	public DepositService(JdbcTemplate jdbc, RentalService rentalService) {
		this.jdbc = jdbc;
		this.rentalService = rentalService;
	}

	private Map<String, Object> rental(String id) {
		List<Map<String, Object>> l = jdbc.queryForList(
				"SELECT r.rental_id, r.renter_id, r.status, r.deposit, r.deposit_status, r.returned_at, i.owner_id "
						+ "FROM RENTALS r JOIN ITEMS i ON i.item_id = r.item_id WHERE r.rental_id = ? FOR UPDATE",
				id);
		if (l.isEmpty())
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không có đơn");
		return l.get(0);
	}

	private static long num(Object o) {
		return ((Number) o).longValue();
	}

	private static ResponseStatusException bad(String m) {
		return new ResponseStatusException(HttpStatus.BAD_REQUEST, m);
	}

	private void ledger(String rid, String type, long amount, String note) {
		jdbc.update("INSERT INTO DEPOSIT_LEDGER(rental_id, entry_type, amount, note) VALUES (?,?,?,?)", rid, type,
				amount, note);
	}

	/**
	 * Ghi nhận cọc đang giữ (gọi khi đơn chuyển sang escrow_held, hoặc dùng
	 * endpoint backfill).
	 */
	@Transactional
	public void recordHold(String rid) {
		Long c = jdbc.queryForObject("SELECT COUNT(*) FROM DEPOSIT_LEDGER WHERE rental_id = ? AND entry_type = 'HOLD'",
				Long.class, rid);
		if (c != null && c > 0)
			return;
		Number dep = jdbc.queryForObject("SELECT deposit FROM RENTALS WHERE rental_id = ?", Number.class, rid);
		ledger(rid, "HOLD", dep == null ? 0 : dep.longValue(), "Giữ cọc");
	}

	/** Chủ đồ gửi yêu cầu khấu trừ. */
	@Transactional
	public void claim(String rid, long ownerId, long amount, String reason, String evidence) {
		Map<String, Object> r = rental(rid);
		if (num(r.get("OWNER_ID")) != ownerId)
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không phải đơn của bạn");
		if (!"returned".equals(r.get("STATUS")))
			throw bad("Chỉ khấu trừ sau khi khách đã trả đồ");
		if (!"held".equals(r.get("DEPOSIT_STATUS")))
			throw bad("Cọc không ở trạng thái đang giữ");
		long dep = num(r.get("DEPOSIT"));
		if (amount <= 0 || amount > dep)
			throw bad("Số tiền phải trong khoảng 1 – " + dep);
		if (reason == null || reason.trim().length() < 10)
			throw bad("Hãy mô tả lý do ít nhất 10 ký tự");
		if (evidence == null || evidence.trim().isEmpty())
			throw bad("Cần ít nhất 1 ảnh/video bằng chứng");
		Long late = jdbc.queryForObject(
				"SELECT COUNT(*) FROM RENTALS WHERE rental_id = ? AND returned_at < SYSTIMESTAMP - INTERVAL '"
						+ OWNER_CLAIM_DAYS + "' DAY",
				Long.class, rid);
		if (late != null && late > 0)
			throw bad("Đã quá " + OWNER_CLAIM_DAYS + " ngày kể từ khi trả đồ");
		jdbc.update("INSERT INTO DEPOSIT_CLAIMS(rental_id, owner_id, amount, reason, evidence_urls) VALUES (?,?,?,?,?)",
				rid, ownerId, amount, reason.trim(), evidence.trim());
		jdbc.update("UPDATE RENTALS SET deposit_status = 'claimed' WHERE rental_id = ?", rid);
		notify(r.get("RENTER_ID"), "Chủ đồ yêu cầu khấu trừ " + amount + " đ từ tiền cọc. Bạn có "
				+ RENTER_RESPOND_HOURS + " giờ để phản hồi.");
	}

	/**
	 * Khách phản hồi: accept = true -> đồng ý trừ; false -> phản đối, chuyển admin.
	 */
	@Transactional
	public void respond(String rid, long renterId, boolean accept, String message) {
		Map<String, Object> r = rental(rid);
		if (num(r.get("RENTER_ID")) != renterId)
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không phải đơn của bạn");
		List<Map<String, Object>> cl = jdbc
				.queryForList("SELECT amount, status FROM DEPOSIT_CLAIMS WHERE rental_id = ? FOR UPDATE", rid);
		if (cl.isEmpty() || !"pending".equals(cl.get(0).get("STATUS")))
			throw bad("Không có yêu cầu khấu trừ đang chờ");
		long amount = num(cl.get(0).get("AMOUNT"));
		if (accept) {
			jdbc.update(
					"UPDATE DEPOSIT_CLAIMS SET status='accepted', renter_response=?, final_deduct=?, responded_at=SYSTIMESTAMP, resolved_at=SYSTIMESTAMP WHERE rental_id=?",
					message, amount, rid);
			settle(r, amount, "người thuê đồng ý khấu trừ");
		} else {
			if (message == null || message.trim().length() < 5)
				throw bad("Hãy nêu lý do phản đối");
			jdbc.update(
					"UPDATE DEPOSIT_CLAIMS SET status='disputed', renter_response=?, responded_at=SYSTIMESTAMP WHERE rental_id=?",
					message, rid);
			jdbc.update("UPDATE RENTALS SET deposit_status='disputed' WHERE rental_id=?", rid);
			notify(r.get("OWNER_ID"), "Khách phản đối yêu cầu khấu trừ cọc, đơn được chuyển cho quản trị viên.");
		}
	}

	/** Admin chốt số tiền khấu trừ. */
	@Transactional
	public void adminResolve(String rid, long adminId, long finalDeduct, String note) {
		Map<String, Object> r = rental(rid);
		long dep = num(r.get("DEPOSIT"));
		if (!"disputed".equals(r.get("DEPOSIT_STATUS")))
			throw bad("Đơn không ở trạng thái tranh chấp cọc");
		if (finalDeduct < 0 || finalDeduct > dep)
			throw bad("Số tiền khấu trừ phải trong khoảng 0 – " + dep);
		jdbc.update(
				"UPDATE DEPOSIT_CLAIMS SET status='resolved', final_deduct=?, admin_id=?, admin_note=?, resolved_at=SYSTIMESTAMP WHERE rental_id=?",
				finalDeduct, adminId, note, rid);
		settle(r, finalDeduct, "quản trị viên đã xử lý tranh chấp cọc");
	}


	/**
	 * Thông báo trong app (bảng NOTIFICATIONS). Lỗi thông báo không được làm hỏng
	 * giao dịch tiền.
	 */
	private void notify(Object userId, String msg) {
		if (userId == null)
			return;
		try {
			jdbc.update("INSERT INTO NOTIFICATIONS(user_id, message, type) VALUES (?,?,'deposit')",
					((Number) userId).longValue(), msg.length() > 480 ? msg.substring(0, 480) : msg);
		} catch (Exception ignore) {
		}
	}

	/**
	 * Chot coc: deduct cho chu do (cong vao khoan giai ngan cua don), phan con lai hoan nguoi thue
	 * (bang REFUNDS, hien o man "Chuyen tien" cua admin kem VietQR). Ghi so cai coc.
	 */
	private void settle(Map<String, Object> r, long deduct, String why) {
		String rid = (String) r.get("RENTAL_ID");
		long deposit = num(r.get("DEPOSIT"));
		long d = Math.max(0, Math.min(deduct, deposit));
		rentalService.settleDeposit(rid, d, why);
		if (d > 0)
			ledger(rid, "DEDUCT", d, "Khấu trừ trả chủ đồ");
		if (deposit - d > 0)
			ledger(rid, "RELEASE", deposit - d, "Hoàn cọc cho khách");
	}

	/**
	 * Chay moi 15 phut (khong boc transaction chung: moi don chot trong transaction rieng,
	 * mot don loi khong lam hong cac don khac).
	 */
	@Scheduled(initialDelay = 120_000, fixedDelay = 900_000)
	public void autoJobs() {
		if (!autoJobsEnabled)
			return;
		// 1) Chu do khong yeu cau khau tru trong 3 ngay -> hoan 100% coc + giai ngan tien thue
		for (String id : rentalService.overdueHeldDeposits(OWNER_CLAIM_DAYS)) {
			try {
				rentalService.settleDeposit(id, 0, "quá " + OWNER_CLAIM_DAYS + " ngày chủ đồ không yêu cầu khấu trừ");
				Number dep = jdbc.queryForObject("SELECT deposit FROM RENTALS WHERE rental_id = ?", Number.class, id);
				if (dep != null && dep.longValue() > 0)
					ledger(id, "RELEASE", dep.longValue(), "Tự hoàn cọc sau " + OWNER_CLAIM_DAYS + " ngày");
				log.info("Tu hoan coc don {}", id);
			} catch (Exception e) {
				log.error("Khong tu hoan coc duoc don {}: {}", id, e.getMessage());
			}
		}
		// 2) Khach khong phan hoi yeu cau khau tru trong 48 gio -> chuyen admin
		try {
			List<String> silent = jdbc.queryForList("SELECT rental_id FROM DEPOSIT_CLAIMS WHERE status='pending' "
					+ "AND created_at < SYSTIMESTAMP - INTERVAL '" + RENTER_RESPOND_HOURS + "' HOUR", String.class);
			for (String id : silent) {
				jdbc.update(
						"UPDATE DEPOSIT_CLAIMS SET status='disputed', renter_response='(Khách không phản hồi trong hạn)' WHERE rental_id=? AND status='pending'",
						id);
				jdbc.update("UPDATE RENTALS SET deposit_status='disputed' WHERE rental_id=?", id);
			}
		} catch (Exception e) {
			log.error("Loi khi chuyen yeu cau khau tru coc qua han cho admin: {}", e.getMessage());
		}
	}
}
