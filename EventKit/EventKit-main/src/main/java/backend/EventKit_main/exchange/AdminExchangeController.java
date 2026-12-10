package backend.EventKit_main.exchange;

import static backend.EventKit_main.exchange.Ex.forbidden;
import static backend.EventKit_main.exchange.Ex.str;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import backend.EventKit_main.security.CurrentUser;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * API quản trị trao đổi. Kiểm tra quyền bằng USERS.is_admin trong DB (không phụ
 * thuộc cách JWT gán role).
 */
@RestController
@RequestMapping("/api/admin/exchange")
public class AdminExchangeController {
	private final ExchangeCatalogService catalog;
	private final CurrentUser me;
	private final JdbcTemplate jdbc;

	public AdminExchangeController(ExchangeCatalogService catalog, CurrentUser me, JdbcTemplate jdbc) {
		this.catalog = catalog;
		this.me = me;
		this.jdbc = jdbc;
	}

	public record RejectReq(String reason) {
	}

	private void admin(Authentication auth) {
		if (!me.isAdmin(auth))
			throw forbidden("Chỉ dành cho quản trị viên");
	}

	@GetMapping("/swap-reviews")
	public List<Map<String, Object>> pending(Authentication auth) {
		admin(auth);
		return catalog.pendingReviews();
	}

	@PostMapping("/swap-reviews/{itemId}/approve")
	public Map<String, Object> approve(Authentication auth, @PathVariable long itemId) {
		admin(auth);
		catalog.review(itemId, true, null);
		return Map.of("ok", true);
	}

	@PostMapping("/swap-reviews/{itemId}/reject")
	public Map<String, Object> reject(Authentication auth, @PathVariable long itemId, @RequestBody RejectReq r) {
		admin(auth);
		catalog.review(itemId, false, r == null ? null : r.reason());
		return Map.of("ok", true);
	}

	@GetMapping("/category-rules")
	public List<Map<String, Object>> rules(Authentication auth) {
		admin(auth);
		return catalog.rules();
	}

	@PutMapping("/category-rules/{categoryId}")
	public Map<String, Object> saveRule(Authentication auth, @PathVariable long categoryId,
			@RequestBody ExchangeCatalogService.RuleReq q) {
		admin(auth);
		catalog.saveRule(categoryId, q);
		return Map.of("ok", true);
	}

	@GetMapping("/disputes")
	public List<Map<String, Object>> disputes(Authentication auth) {
		admin(auth);
		List<Map<String, Object>> out = new ArrayList<>();
		for (Map<String, Object> r : jdbc.queryForList(
				"SELECT e.exchange_id, e.kind, e.dispute_reason, e.dispute_by, e.updated_at, pu.full_name AS p_name, ru.full_name AS r_name "
						+ "FROM EXCHANGES e JOIN USERS pu ON pu.user_id = e.proposer_id JOIN USERS ru ON ru.user_id = e.receiver_id "
						+ "WHERE e.status = 'disputed' ORDER BY e.updated_at")) {
			Map<String, Object> m = new LinkedHashMap<>();
			m.put("id", str(r, "EXCHANGE_ID"));
			m.put("kind", str(r, "KIND"));
			m.put("reason", str(r, "DISPUTE_REASON"));
			m.put("proposer", str(r, "P_NAME"));
			m.put("receiver", str(r, "R_NAME"));
			m.put("at", String.valueOf(r.get("UPDATED_AT")));
			out.add(m);
		}
		return out;
	}
}