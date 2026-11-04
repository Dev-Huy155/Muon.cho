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

/**
 * Bảo vệ tiền cọc. Quy tắc: - Sau khi khách trả đồ (status = returned), chủ đồ
 * có 3 ngày để gửi yêu cầu khấu trừ (kèm lý do, bằng chứng). - Không gửi yêu
 * cầu trong 3 ngày -> cọc tự động hoàn 100% cho khách (chủ đồ không thể "im
 * lặng giữ cọc"). - Khách có 48 giờ phản hồi: đồng ý -> khấu trừ đúng số tiền;
 * phản đối -> chuyển admin. - Khách không phản hồi sau 48 giờ -> chuyển admin
 * (KHÔNG tự trừ tiền khách). - Admin quyết định số tiền khấu trừ cuối cùng
 * (0..tiền cọc). Mọi thao tác ghi DEPOSIT_LEDGER.
 */
@Service
public class DepositService {
	public static final int OWNER_CLAIM_DAYS = 3;
	public static final int RENTER_RESPOND_HOURS = 48;

	private final JdbcTemplate jdbc;
	/**
	 * MẶC ĐỊNH TẮT: bật (eventkit.deposit.auto-jobs=true) chỉ sau khi settle() đã
	 * gọi chuyển tiền thật.
	 */
	@Value("${eventkit.deposit.auto-jobs:false}")
	private boolean autoJobsEnabled;

	public DepositService(JdbcTemplate jdbc) {
		this.jdbc = jdbc;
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
			settle(rid, num(r.get("DEPOSIT")), amount);
		} else {
			if (message == null || message.trim().length() < 5)
				throw bad("Hãy nêu lý do phản đối");
			jdbc.update(
					"UPDATE DEPOSIT_CLAIMS SET status='disputed', renter_response=?, responded_at=SYSTIMESTAMP WHERE rental_id=?",
					message, rid);
			jdbc.update("UPDATE RENTALS SET deposit_status='disputed' WHERE rental_id=?", rid);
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
		settle(rid, dep, finalDeduct);
	}

	/** Chốt: trừ deduct cho chủ đồ, hoàn phần còn lại cho khách. */
	private void settle(String rid, long deposit, long deduct) {
		long refund = deposit - deduct;
		if (deduct > 0)
			ledger(rid, "DEDUCT", deduct, "Khấu trừ trả chủ đồ");
		if (refund > 0)
			ledger(rid, "RELEASE", refund, "Hoàn cọc cho khách");
		String st = deduct == 0 ? "released" : (refund == 0 ? "forfeited" : "partially_deducted");
		jdbc.update("UPDATE RENTALS SET deposit_status = ?, status = 'deposit_refunded' WHERE rental_id = ?", st, rid);
		// TODO: chỗ này gọi hàm chuyển tiền thật (payout cho chủ đồ = deduct, hoàn
		// ví/ngân hàng cho khách = refund)
		// đang có sẵn trong RentalService của bạn.
	}

	/** Chạy mỗi 15 phút. Cần @EnableScheduling trên class Application. */
	@Scheduled(fixedDelay = 900_000)
	@Transactional
	public void autoJobs() {
		if (!autoJobsEnabled)
			return;
		// 1) Chủ đồ không khiếu nại trong hạn -> hoàn 100% cọc
		List<String> expired = jdbc
				.queryForList(
						"SELECT rental_id FROM RENTALS WHERE status='returned' AND deposit_status='held' "
								+ "AND returned_at < SYSTIMESTAMP - INTERVAL '" + OWNER_CLAIM_DAYS + "' DAY",
						String.class);
		for (String id : expired) {
			long dep = num(rental(id).get("DEPOSIT"));
			settle(id, dep, 0);
		}
		// 2) Khách không phản hồi -> chuyển admin
		List<String> silent = jdbc.queryForList("SELECT rental_id FROM DEPOSIT_CLAIMS WHERE status='pending' "
				+ "AND created_at < SYSTIMESTAMP - INTERVAL '" + RENTER_RESPOND_HOURS + "' HOUR", String.class);
		for (String id : silent) {
			jdbc.update(
					"UPDATE DEPOSIT_CLAIMS SET status='disputed', renter_response='(Khách không phản hồi trong hạn)' WHERE rental_id=?",
					id);
			jdbc.update("UPDATE RENTALS SET deposit_status='disputed' WHERE rental_id=?", id);
		}
	}
}
