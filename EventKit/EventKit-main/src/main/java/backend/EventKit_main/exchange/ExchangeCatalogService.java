package backend.EventKit_main.exchange;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

import static backend.EventKit_main.exchange.Ex.*;

/** Hồ sơ trao đổi của món đồ (serial, ảnh xác minh), chợ trao đổi, duyệt của admin, quy tắc theo nhóm hàng. */
@Service
public class ExchangeCatalogService {
    private static final long MAX_VALUE = 999_999_999_999L;
    private final JdbcTemplate jdbc;
    public ExchangeCatalogService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public record SwapProfile(Boolean swapTemp, Boolean swapPerm, Long estValue, String serialNo,
                              String serialPhotoUrl, String holderPhotoUrl, String receiptPhotoUrl) { }

    public record RuleReq(Boolean allowTemp, Boolean allowPerm, Boolean requireSerial, Integer maxTempDays,
                          Integer warrantyDays, Integer depositPctTemp, Integer depositPctPerm) { }

    private static String url(String s, String label, boolean required) {
        if (s == null || s.isBlank()) {
            if (required) throw bad("Thiếu " + label);
            return null;
        }
        String t = s.trim();
        if (t.length() > 500) throw bad(label + " quá dài");
        return t;
    }

    private void notify(long userId, String msg) {
        try {
            jdbc.update("INSERT INTO NOTIFICATIONS(user_id, message, type) VALUES (?,?,'exchange')", userId, msg);
        } catch (Exception ignore) { }
    }

    // ------------------------------------------------------------------ chủ đồ

    public List<Map<String, Object>> myItems(long uid) {
        List<Map<String, Object>> rows = jdbc.queryForList(
            "SELECT i.item_id, i.title, i.status, i.category_id, c.name AS category_name, i.swap_temp, i.swap_perm, i.est_value, " +
            "i.serial_no, i.serial_photo_url, i.holder_photo_url, i.receipt_photo_url, i.swap_review_status, i.swap_reject_reason, " +
            "(SELECT COUNT(*) FROM EXCHANGE_ITEM_LOCKS l WHERE l.item_id = i.item_id) AS locked, " +
            "(SELECT COUNT(*) FROM EXCHANGE_CATEGORY_RULES r WHERE r.category_id = i.category_id) AS has_rule, " +
            "(SELECT image_url FROM ITEM_IMAGES im WHERE im.item_id = i.item_id ORDER BY im.sort_order, im.image_id FETCH FIRST 1 ROWS ONLY) AS image " +
            "FROM ITEMS i JOIN CATEGORIES c ON c.category_id = i.category_id WHERE i.owner_id = ? ORDER BY i.item_id DESC", uid);
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> r : rows) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", lng(r, "ITEM_ID"));
            m.put("title", str(r, "TITLE"));
            m.put("status", str(r, "STATUS"));
            m.put("categoryId", lng(r, "CATEGORY_ID"));
            m.put("categoryName", str(r, "CATEGORY_NAME"));
            m.put("swapTemp", lng(r, "SWAP_TEMP") == 1);
            m.put("swapPerm", lng(r, "SWAP_PERM") == 1);
            m.put("estValue", lngOrNull(r, "EST_VALUE"));
            m.put("serialNo", str(r, "SERIAL_NO"));
            m.put("serialPhotoUrl", str(r, "SERIAL_PHOTO_URL"));
            m.put("holderPhotoUrl", str(r, "HOLDER_PHOTO_URL"));
            m.put("receiptPhotoUrl", str(r, "RECEIPT_PHOTO_URL"));
            m.put("reviewStatus", str(r, "SWAP_REVIEW_STATUS"));
            m.put("rejectReason", str(r, "SWAP_REJECT_REASON"));
            m.put("locked", lng(r, "LOCKED") > 0);
            m.put("categoryOpen", lng(r, "HAS_RULE") > 0);
            m.put("image", str(r, "IMAGE"));
            out.add(m);
        }
        return out;
    }

    @Transactional
    public void saveSwapProfile(long uid, long itemId, SwapProfile p) {
        List<Map<String, Object>> l = jdbc.queryForList("SELECT owner_id, category_id, status FROM ITEMS WHERE item_id = ? FOR UPDATE", itemId);
        if (l.isEmpty()) throw notFound("Không có sản phẩm");
        Map<String, Object> it = l.get(0);
        if (lng(it, "OWNER_ID") != uid) throw forbidden("Không phải sản phẩm của bạn");
        if ("rejected".equals(str(it, "STATUS"))) throw bad("Sản phẩm đã bị từ chối đăng");
        Long locked = jdbc.queryForObject("SELECT COUNT(*) FROM EXCHANGE_ITEM_LOCKS WHERE item_id = ?", Long.class, itemId);
        if (locked != null && locked > 0) throw conflict("Sản phẩm đang trong giao dịch trao đổi, không thể sửa hồ sơ");

        boolean temp = Boolean.TRUE.equals(p.swapTemp()), perm = Boolean.TRUE.equals(p.swapPerm());
        if (!temp && !perm) {   // tắt trao đổi
            jdbc.update("UPDATE ITEMS SET swap_temp = 0, swap_perm = 0, swap_review_status = 'none', swap_reject_reason = NULL WHERE item_id = ?", itemId);
            return;
        }
        List<Map<String, Object>> rl = jdbc.queryForList(
            "SELECT allow_temp, allow_perm, require_serial FROM EXCHANGE_CATEGORY_RULES WHERE category_id = ?", lng(it, "CATEGORY_ID"));
        if (rl.isEmpty()) throw bad("Nhóm hàng này chưa mở trao đổi");
        Map<String, Object> rule = rl.get(0);
        if (temp && lng(rule, "ALLOW_TEMP") != 1) throw bad("Nhóm hàng này không cho đổi tạm");
        if (perm && lng(rule, "ALLOW_PERM") != 1) throw bad("Nhóm hàng này không cho đổi hẳn");

        if (p.estValue() == null || p.estValue() <= 0 || p.estValue() > MAX_VALUE) throw bad("Giá trị quy đổi không hợp lệ");
        String serial = normSerial(p.serialNo());
        String serialPhoto, holderPhoto;
        if (lng(rule, "REQUIRE_SERIAL") == 1) {
            if (serial == null || serial.length() < 4) throw bad("Nhóm hàng này bắt buộc nhập số serial/IMEI/số khung (ít nhất 4 ký tự)");
            serialPhoto = url(p.serialPhotoUrl(), "ảnh chụp tem/số serial", true);
            holderPhoto = url(p.holderPhotoUrl(), "ảnh món đồ kèm giấy ghi tên tài khoản và ngày hôm nay", true);
        } else {
            serialPhoto = url(p.serialPhotoUrl(), "ảnh serial", false);
            holderPhoto = url(p.holderPhotoUrl(), "ảnh xác minh", false);
        }
        String receipt = url(p.receiptPhotoUrl(), "ảnh hóa đơn", false);
        try {
            // Mọi lần sửa hồ sơ đều quay về 'pending' để admin duyệt lại (không đổi serial sau khi đã duyệt).
            jdbc.update("UPDATE ITEMS SET swap_temp = ?, swap_perm = ?, est_value = ?, serial_no = ?, serial_photo_url = ?, " +
                "holder_photo_url = ?, receipt_photo_url = ?, swap_review_status = 'pending', swap_reject_reason = NULL WHERE item_id = ?",
                temp ? 1 : 0, perm ? 1 : 0, p.estValue(), serial, serialPhoto, holderPhoto, receipt, itemId);
        } catch (DuplicateKeyException e) {
            throw conflict("Số serial này đã có ở một tin đăng khác");
        }
    }

    // ------------------------------------------------------------------ chợ trao đổi

    public List<Map<String, Object>> market(long uid, String kind, String q, Long categoryId) {
        StringBuilder sql = new StringBuilder(
            "SELECT i.item_id, i.title, i.est_value, i.city, i.district, i.owner_id, u.full_name AS owner_name, i.category_id, " +
            "c.name AS category_name, i.swap_temp, i.swap_perm, " +
            "CASE WHEN i.receipt_photo_url IS NOT NULL THEN 'document' WHEN i.serial_no IS NOT NULL THEN 'serial' ELSE 'basic' END AS verify_level, " +
            "(SELECT image_url FROM ITEM_IMAGES im WHERE im.item_id = i.item_id ORDER BY im.sort_order, im.image_id FETCH FIRST 1 ROWS ONLY) AS image " +
            "FROM ITEMS i JOIN USERS u ON u.user_id = i.owner_id JOIN CATEGORIES c ON c.category_id = i.category_id " +
            "JOIN EXCHANGE_CATEGORY_RULES r ON r.category_id = i.category_id " +
            "WHERE i.status = 'active' AND i.swap_review_status = 'approved' AND i.availability <> 'unavailable' " +
            "AND i.owner_id <> ? AND u.status = 'ACTIVE' AND u.is_locked = 0 " +
            "AND NOT EXISTS (SELECT 1 FROM EXCHANGE_ITEM_LOCKS l WHERE l.item_id = i.item_id) ");
        List<Object> args = new ArrayList<>();
        args.add(uid);
        if ("temp".equals(kind)) sql.append("AND i.swap_temp = 1 AND r.allow_temp = 1 ");
        else if ("perm".equals(kind)) sql.append("AND i.swap_perm = 1 AND r.allow_perm = 1 ");
        else sql.append("AND ((i.swap_temp = 1 AND r.allow_temp = 1) OR (i.swap_perm = 1 AND r.allow_perm = 1)) ");
        if (categoryId != null) { sql.append("AND i.category_id = ? "); args.add(categoryId); }
        if (q != null && !q.isBlank()) { sql.append("AND LOWER(i.title) LIKE ? "); args.add("%" + q.trim().toLowerCase() + "%"); }
        sql.append("ORDER BY i.item_id DESC FETCH FIRST 60 ROWS ONLY");
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> r : jdbc.queryForList(sql.toString(), args.toArray())) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", lng(r, "ITEM_ID"));
            m.put("title", str(r, "TITLE"));
            m.put("estValue", lngOrNull(r, "EST_VALUE"));
            m.put("city", str(r, "CITY"));
            m.put("district", str(r, "DISTRICT"));
            m.put("ownerId", lng(r, "OWNER_ID"));
            m.put("ownerName", str(r, "OWNER_NAME"));
            m.put("categoryId", lng(r, "CATEGORY_ID"));
            m.put("categoryName", str(r, "CATEGORY_NAME"));
            m.put("swapTemp", lng(r, "SWAP_TEMP") == 1);
            m.put("swapPerm", lng(r, "SWAP_PERM") == 1);
            m.put("verifyLevel", str(r, "VERIFY_LEVEL"));
            m.put("image", str(r, "IMAGE"));
            out.add(m);
        }
        return out;
    }

    // ------------------------------------------------------------------ admin: duyệt hồ sơ

    public List<Map<String, Object>> pendingReviews() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> r : jdbc.queryForList(
            "SELECT i.item_id, i.title, i.est_value, i.serial_no, i.serial_photo_url, i.holder_photo_url, i.receipt_photo_url, " +
            "i.swap_temp, i.swap_perm, u.full_name AS owner_name, u.kyc_status, c.name AS category_name, " +
            "(SELECT COUNT(*) FROM ITEMS d WHERE d.serial_no = i.serial_no AND d.item_id <> i.item_id) AS dup_serial " +
            "FROM ITEMS i JOIN USERS u ON u.user_id = i.owner_id JOIN CATEGORIES c ON c.category_id = i.category_id " +
            "WHERE i.swap_review_status = 'pending' ORDER BY i.item_id")) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", lng(r, "ITEM_ID"));
            m.put("title", str(r, "TITLE"));
            m.put("estValue", lngOrNull(r, "EST_VALUE"));
            m.put("serialNo", str(r, "SERIAL_NO"));
            m.put("serialPhotoUrl", str(r, "SERIAL_PHOTO_URL"));
            m.put("holderPhotoUrl", str(r, "HOLDER_PHOTO_URL"));
            m.put("receiptPhotoUrl", str(r, "RECEIPT_PHOTO_URL"));
            m.put("swapTemp", lng(r, "SWAP_TEMP") == 1);
            m.put("swapPerm", lng(r, "SWAP_PERM") == 1);
            m.put("ownerName", str(r, "OWNER_NAME"));
            m.put("kycStatus", str(r, "KYC_STATUS"));
            m.put("categoryName", str(r, "CATEGORY_NAME"));
            m.put("duplicateSerial", lng(r, "DUP_SERIAL") > 0);   // cảnh báo cho admin: serial này có ở tin khác (kể cả tin đã ẩn)
            out.add(m);
        }
        return out;
    }

    @Transactional
    public void review(long itemId, boolean approve, String reason) {
        List<Map<String, Object>> l = jdbc.queryForList(
            "SELECT owner_id, title, swap_review_status FROM ITEMS WHERE item_id = ? FOR UPDATE", itemId);
        if (l.isEmpty()) throw notFound("Không có sản phẩm");
        if (!"pending".equals(str(l.get(0), "SWAP_REVIEW_STATUS"))) throw conflict("Hồ sơ này không ở trạng thái chờ duyệt");
        if (approve) {
            jdbc.update("UPDATE ITEMS SET swap_review_status = 'approved', swap_reject_reason = NULL WHERE item_id = ?", itemId);
            notify(lng(l.get(0), "OWNER_ID"), "Hồ sơ trao đổi của \"" + str(l.get(0), "TITLE") + "\" đã được duyệt.");
        } else {
            if (reason == null || reason.trim().length() < 5) throw bad("Hãy nhập lý do từ chối");
            String rs = reason.trim().length() > 490 ? reason.trim().substring(0, 490) : reason.trim();
            jdbc.update("UPDATE ITEMS SET swap_review_status = 'rejected', swap_reject_reason = ? WHERE item_id = ?", rs, itemId);
            notify(lng(l.get(0), "OWNER_ID"), "Hồ sơ trao đổi của \"" + str(l.get(0), "TITLE") + "\" bị từ chối: " + rs);
        }
    }

    // ------------------------------------------------------------------ quy tắc nhóm hàng

    public List<Map<String, Object>> rules() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> r : jdbc.queryForList(
            "SELECT c.category_id, c.name, r.allow_temp, r.allow_perm, r.require_serial, r.max_temp_days, r.warranty_days, " +
            "r.deposit_pct_temp, r.deposit_pct_perm, CASE WHEN r.category_id IS NULL THEN 0 ELSE 1 END AS configured " +
            "FROM CATEGORIES c LEFT JOIN EXCHANGE_CATEGORY_RULES r ON r.category_id = c.category_id ORDER BY c.category_id")) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("categoryId", lng(r, "CATEGORY_ID"));
            m.put("name", str(r, "NAME"));
            m.put("configured", lng(r, "CONFIGURED") == 1);
            m.put("allowTemp", lng(r, "ALLOW_TEMP") == 1);
            m.put("allowPerm", lng(r, "ALLOW_PERM") == 1);
            m.put("requireSerial", r.get("REQUIRE_SERIAL") == null || lng(r, "REQUIRE_SERIAL") == 1);
            m.put("maxTempDays", r.get("MAX_TEMP_DAYS") == null ? 7 : lng(r, "MAX_TEMP_DAYS"));
            m.put("warrantyDays", r.get("WARRANTY_DAYS") == null ? 3 : lng(r, "WARRANTY_DAYS"));
            m.put("depositPctTemp", r.get("DEPOSIT_PCT_TEMP") == null ? 30 : lng(r, "DEPOSIT_PCT_TEMP"));
            m.put("depositPctPerm", r.get("DEPOSIT_PCT_PERM") == null ? 10 : lng(r, "DEPOSIT_PCT_PERM"));
            out.add(m);
        }
        return out;
    }

    @Transactional
    public void saveRule(long categoryId, RuleReq q) {
        Long c = jdbc.queryForObject("SELECT COUNT(*) FROM CATEGORIES WHERE category_id = ?", Long.class, categoryId);
        if (c == null || c == 0) throw notFound("Không có nhóm hàng");
        int maxDays = q.maxTempDays() == null ? 7 : q.maxTempDays();
        int warranty = q.warrantyDays() == null ? 3 : q.warrantyDays();
        int pt = q.depositPctTemp() == null ? 30 : q.depositPctTemp();
        int pp = q.depositPctPerm() == null ? 10 : q.depositPctPerm();
        if (maxDays < 1 || maxDays > 90) throw bad("Số ngày đổi tạm tối đa phải từ 1 đến 90");
        if (warranty < 0 || warranty > 30) throw bad("Số ngày bảo hành phải từ 0 đến 30");
        if (pt < 0 || pt > 100 || pp < 0 || pp > 100) throw bad("Tỷ lệ cọc phải từ 0 đến 100");
        Object[] a = { Boolean.TRUE.equals(q.allowTemp()) ? 1 : 0, Boolean.TRUE.equals(q.allowPerm()) ? 1 : 0,
            q.requireSerial() == null || q.requireSerial() ? 1 : 0, maxDays, warranty, pt, pp };
        int n = jdbc.update("UPDATE EXCHANGE_CATEGORY_RULES SET allow_temp = ?, allow_perm = ?, require_serial = ?, max_temp_days = ?, " +
            "warranty_days = ?, deposit_pct_temp = ?, deposit_pct_perm = ? WHERE category_id = ?",
            a[0], a[1], a[2], a[3], a[4], a[5], a[6], categoryId);
        if (n == 0) jdbc.update("INSERT INTO EXCHANGE_CATEGORY_RULES(allow_temp, allow_perm, require_serial, max_temp_days, warranty_days, " +
            "deposit_pct_temp, deposit_pct_perm, category_id) VALUES (?,?,?,?,?,?,?,?)",
            a[0], a[1], a[2], a[3], a[4], a[5], a[6], categoryId);
    }
}
