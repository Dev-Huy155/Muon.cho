package backend.EventKit_main.controller;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import backend.EventKit_main.security.CurrentUser;
import backend.EventKit_main.service.DepositService;
import jakarta.servlet.http.HttpServletRequest;

/**
 * Hợp đồng thuê điện tử. Nội dung được "đóng băng" (snapshot) khi tạo, kèm mã
 * băm SHA-256. Hai bên bấm "Đồng ý" -> lưu thời điểm + IP. Đây là xác nhận điện
 * tử (click-to-accept), KHÔNG phải chữ ký số có chứng thực; cần luật sư rà soát
 * điều khoản trước khi chạy thật.
 */
@RestController
@RequestMapping("/api/rentals/{rid}/contract")
public class ContractController {
	private final JdbcTemplate jdbc;
	private final CurrentUser me;

	public ContractController(JdbcTemplate jdbc, CurrentUser me) {
		this.jdbc = jdbc;
		this.me = me;
	}

	private static String pick(Map<String, Object> m, String... keys) {
		for (String k : keys) {
			Object v = m.get(k);
			if (v != null)
				return v.toString();
		}
		return "(chưa có)";
	}

	private static String money(Object o) {
		return o == null ? "0 đ" : String.format("%,d đ", ((Number) o).longValue()).replace(',', '.');
	}

	private static String sha256(String s) {
		try {
			byte[] h = MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8));
			StringBuilder sb = new StringBuilder();
			for (byte b : h)
				sb.append(String.format("%02x", b));
			return sb.toString();
		} catch (Exception e) {
			throw new IllegalStateException(e);
		}
	}

	private static String ip(HttpServletRequest req) {
		String x = req.getHeader("X-Forwarded-For");
		return x != null ? x.split(",")[0].trim() : req.getRemoteAddr();
	}

	private Map<String, Object> loadParties(String rid) {
		List<Map<String, Object>> l = jdbc.queryForList(
				"SELECT r.*, i.owner_id AS OWNER_ID FROM RENTALS r JOIN ITEMS i ON i.item_id = r.item_id WHERE r.rental_id = ?",
				rid);
		if (l.isEmpty())
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không có đơn");
		return l.get(0);
	}

	private void ensureParty(Map<String, Object> r, long uid, boolean admin) {
		long renter = ((Number) r.get("RENTER_ID")).longValue(), owner = ((Number) r.get("OWNER_ID")).longValue();
		if (uid != renter && uid != owner && !admin)
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không có quyền");
	}

	private String build(Map<String, Object> r, String contractNo) {
		Map<String, Object> item = jdbc.queryForList("SELECT * FROM ITEMS WHERE item_id = ?", r.get("ITEM_ID")).get(0);
		Map<String, Object> renter = jdbc.queryForList("SELECT * FROM USERS WHERE user_id = ?", r.get("RENTER_ID"))
				.get(0);
		Map<String, Object> owner = jdbc.queryForList("SELECT * FROM USERS WHERE user_id = ?", r.get("OWNER_ID"))
				.get(0);
		String payMode = "Tiền thuê và tiền cọc đều được thanh toán qua nền tảng EventKit và được nền tảng giữ (ký quỹ); tiền thuê chỉ chuyển cho Bên A sau khi Bên B nhận đồ theo quy trình của nền tảng. Hai bên không giao dịch tiền ngoài nền tảng.";
		return String.join("\n", "HỢP ĐỒNG THUÊ ĐỒ ĐIỆN TỬ",
				"Số: " + contractNo + "   Ngày lập: "
						+ LocalDate.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy")),
				"", "BÊN CHO THUÊ (Bên A): " + pick(owner, "FULL_NAME", "NAME", "EMAIL"),
				"BÊN THUÊ (Bên B): " + pick(renter, "FULL_NAME", "NAME", "EMAIL"), "",
				"ĐIỀU 1. TÀI SẢN THUÊ: " + pick(item, "TITLE", "NAME") + " (mã " + pick(item, "ITEM_ID") + ").",
				"ĐIỀU 2. THỜI HẠN THUÊ: từ " + pick(r, "START_DATE") + " đến " + pick(r, "END_DATE") + ".",
				"ĐIỀU 3. GIÁ THUÊ & TIỀN CỌC: tiền thuê " + money(r.get("TOTAL_PRICE")) + "; tiền cọc "
						+ money(r.get("DEPOSIT")) + ". " + payMode,
				"ĐIỀU 4. TRÁCH NHIỆM BÊN A: giao đúng tài sản, đúng mô tả, hoạt động bình thường; chụp ảnh/video tình trạng khi bàn giao; không tự ý giữ cọc.",
				"ĐIỀU 5. TRÁCH NHIỆM BÊN B: sử dụng đúng mục đích, giữ gìn tài sản; trả đúng hạn, đúng tình trạng; không cho bên thứ ba thuê lại.",
				"ĐIỀU 6. HƯ HỎNG, MẤT MÁT: Bên B bồi thường theo thiệt hại thực tế, tối đa theo mức quy định tại Điều 7 nếu hai bên không có thỏa thuận khác.",
				"ĐIỀU 7. TIỀN CỌC: nền tảng giữ cọc. Sau khi trả đồ, Bên A có " + DepositService.OWNER_CLAIM_DAYS
						+ " ngày để yêu cầu khấu trừ (có lý do, bằng chứng, số tiền cụ thể). Quá hạn không yêu cầu thì cọc hoàn 100% cho Bên B. Bên B có "
						+ DepositService.RENTER_RESPOND_HOURS
						+ " giờ phản hồi; nếu không đồng ý, tranh chấp do quản trị viên nền tảng xem xét.",
				"ĐIỀU 8. TRẢ MUỘN: trả muộn so với thời hạn tại Điều 2 có thể bị tính thêm phí theo giá thuê/ngày.",
				"ĐIỀU 9. HỦY ĐƠN: thực hiện theo chính sách hủy của nền tảng tại thời điểm đặt đơn.",
				"ĐIỀU 10. GIẢI QUYẾT TRANH CHẤP: ưu tiên thương lượng, sau đó qua cơ chế tranh chấp của nền tảng; không đạt được thì giải quyết tại Tòa án có thẩm quyền theo pháp luật Việt Nam.",
				"ĐIỀU 11. XÁC NHẬN ĐIỆN TỬ: hai bên đồng ý việc bấm \"Đồng ý\" trên nền tảng có giá trị xác nhận nội dung hợp đồng này; nền tảng lưu thời điểm, địa chỉ IP và mã băm nội dung làm chứng cứ.");
	}

	@GetMapping
	@Transactional
	public Map<String, Object> get(@PathVariable String rid, Authentication auth) {
		Map<String, Object> r = loadParties(rid);
		ensureParty(r, me.id(auth), me.isAdmin(auth));
		List<Map<String, Object>> c = jdbc.queryForList("SELECT * FROM RENTAL_CONTRACTS WHERE rental_id = ?", rid);
		if (c.isEmpty()) {
			String no = "EK-" + LocalDate.now().getYear() + "-"
					+ UUID.randomUUID().toString().substring(0, 8).toUpperCase();
			String content = build(r, no);
			jdbc.update("INSERT INTO RENTAL_CONTRACTS(rental_id, contract_no, content, content_hash) VALUES (?,?,?,?)",
					rid, no, content, sha256(content));
			c = jdbc.queryForList("SELECT * FROM RENTAL_CONTRACTS WHERE rental_id = ?", rid);
		}
		Map<String, Object> out = new LinkedHashMap<>(c.get(0));
		Object clob = out.get("CONTENT");
		if (clob instanceof java.sql.Clob cl) {
			try {
				out.put("CONTENT", cl.getSubString(1, (int) cl.length()));
			} catch (Exception e) {
				out.put("CONTENT", "");
			}
		}
		return out;
	}

	@PostMapping("/agree")
	@Transactional
	public Map<String, Object> agree(@PathVariable String rid, Authentication auth, HttpServletRequest req) {
		long uid = me.id(auth);
		Map<String, Object> r = loadParties(rid);
		ensureParty(r, uid, false);
		get(rid, auth); // bảo đảm hợp đồng đã tồn tại
		boolean isRenter = uid == ((Number) r.get("RENTER_ID")).longValue();
		String addr = ip(req);
		if (isRenter)
			jdbc.update(
					"UPDATE RENTAL_CONTRACTS SET renter_agreed_at = COALESCE(renter_agreed_at, SYSTIMESTAMP), renter_ip = COALESCE(renter_ip, ?) WHERE rental_id = ?",
					addr, rid);
		else
			jdbc.update(
					"UPDATE RENTAL_CONTRACTS SET owner_agreed_at = COALESCE(owner_agreed_at, SYSTIMESTAMP), owner_ip = COALESCE(owner_ip, ?) WHERE rental_id = ?",
					addr, rid);
		jdbc.update(
				"UPDATE RENTAL_CONTRACTS SET status = CASE WHEN renter_agreed_at IS NOT NULL AND owner_agreed_at IS NOT NULL THEN 'signed' "
						+ "WHEN renter_agreed_at IS NOT NULL OR owner_agreed_at IS NOT NULL THEN 'partial' ELSE 'pending' END WHERE rental_id = ?",
				rid);
		return Map.of("ok", true);
	}
}
