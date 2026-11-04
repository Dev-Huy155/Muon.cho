package backend.EventKit_main.controller;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import backend.EventKit_main.security.CurrentUser;

@RestController
@RequestMapping("/api/cart")
public class CartController {
	private final JdbcTemplate jdbc;
	private final CurrentUser me;

	public CartController(JdbcTemplate jdbc, CurrentUser me) {
		this.jdbc = jdbc;
		this.me = me;
	}

	public record AddReq(Long itemId, String startDate, String endDate) {
	}

	/** Giỏ hàng, nhóm theo shop (chủ đồ) giống Shopee. */
	@GetMapping
	public List<Map<String, Object>> list(Authentication auth) {
		long uid = me.id(auth);
		return jdbc.queryForList("SELECT c.cart_item_id, c.item_id, c.start_date, c.end_date, i.owner_id "
				+ "FROM CART_ITEMS c JOIN ITEMS i ON i.item_id = c.item_id "
				+ "WHERE c.user_id = ? ORDER BY i.owner_id, c.created_at DESC", uid);
	}

	@PostMapping
	@Transactional
	public Map<String, Object> add(Authentication auth, @RequestBody AddReq r) {
		long uid = me.id(auth);
		if (r.itemId() == null || r.startDate() == null || r.endDate() == null)
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thiếu thông tin");
		LocalDate s = LocalDate.parse(r.startDate()), e = LocalDate.parse(r.endDate());
		if (e.isBefore(s) || s.isBefore(LocalDate.now()))
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ngày thuê không hợp lệ");
		List<Long> owner = jdbc.queryForList("SELECT owner_id FROM ITEMS WHERE item_id = ?", Long.class, r.itemId());
		if (owner.isEmpty())
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không có sản phẩm");
		if (owner.get(0) == uid)
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể thuê đồ của chính mình");
		int n = jdbc.update("UPDATE CART_ITEMS SET start_date = ?, end_date = ? WHERE user_id = ? AND item_id = ?",
				java.sql.Date.valueOf(s), java.sql.Date.valueOf(e), uid, r.itemId());
		if (n == 0)
			jdbc.update("INSERT INTO CART_ITEMS(user_id, item_id, start_date, end_date) VALUES (?,?,?,?)", uid,
					r.itemId(), java.sql.Date.valueOf(s), java.sql.Date.valueOf(e));
		return Map.of("ok", true);
	}

	@DeleteMapping("/{itemId}")
	public Map<String, Object> remove(Authentication auth, @PathVariable long itemId) {
		jdbc.update("DELETE FROM CART_ITEMS WHERE user_id = ? AND item_id = ?", me.id(auth), itemId);
		return Map.of("ok", true);
	}

	@DeleteMapping
	public Map<String, Object> clear(Authentication auth) {
		jdbc.update("DELETE FROM CART_ITEMS WHERE user_id = ?", me.id(auth));
		return Map.of("ok", true);
	}
}
