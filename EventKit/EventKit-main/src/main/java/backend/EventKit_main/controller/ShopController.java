package backend.EventKit_main.controller;
import backend.EventKit_main.security.CurrentUser;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import backend.EventKit_main.security.CurrentUser;

import org.springframework.http.HttpStatus;

import java.util.*;

/** Thông tin + số liệu shop (danh sách sản phẩm lấy từ GET /api/items sẵn có, lọc theo ownerId ở frontend). GET /api/shops/** phải được permitAll trong SecurityConfig. */
@RestController
@RequestMapping("/api/shops")
public class ShopController {
    private final JdbcTemplate jdbc;
    private final CurrentUser me;
    public ShopController(JdbcTemplate jdbc, CurrentUser me) { this.jdbc = jdbc; this.me = me; }

    @GetMapping("/{ownerId}")
    public Map<String, Object> shop(@PathVariable long ownerId, Authentication auth) {
        List<Map<String, Object>> owner = jdbc.queryForList(
            "SELECT user_id, full_name FROM USERS WHERE user_id = ?", ownerId);
        if (owner.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không có shop");
        Long followers = jdbc.queryForObject("SELECT COUNT(*) FROM SHOP_FOLLOWS WHERE owner_id = ?", Long.class, ownerId);
        Long done = jdbc.queryForObject(
            "SELECT COUNT(*) FROM RENTALS r JOIN ITEMS i ON i.item_id = r.item_id " +
            "WHERE i.owner_id = ? AND r.status IN ('returned','deposit_refunded')", Long.class, ownerId);
        boolean following = false;
        Long uid = me.idOrNull(auth);
        if (uid != null) {
            Long c = jdbc.queryForObject("SELECT COUNT(*) FROM SHOP_FOLLOWS WHERE owner_id = ? AND follower_id = ?",
                Long.class, ownerId, uid);
            following = c != null && c > 0;
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("owner", owner.get(0));
        out.put("followers", followers);
        out.put("completedRentals", done);
        out.put("following", following);
        return out;
    }

    @PostMapping("/{ownerId}/follow")
    public Map<String, Object> follow(@PathVariable long ownerId, Authentication auth) {
        long uid = me.id(auth);
        if (uid == ownerId) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể theo dõi chính mình");
        Long c = jdbc.queryForObject("SELECT COUNT(*) FROM SHOP_FOLLOWS WHERE owner_id = ? AND follower_id = ?", Long.class, ownerId, uid);
        if (c == null || c == 0) jdbc.update("INSERT INTO SHOP_FOLLOWS(follower_id, owner_id) VALUES (?,?)", uid, ownerId);
        return Map.of("following", true);
    }

    @DeleteMapping("/{ownerId}/follow")
    public Map<String, Object> unfollow(@PathVariable long ownerId, Authentication auth) {
        jdbc.update("DELETE FROM SHOP_FOLLOWS WHERE owner_id = ? AND follower_id = ?", ownerId, me.id(auth));
        return Map.of("following", false);
    }
}
