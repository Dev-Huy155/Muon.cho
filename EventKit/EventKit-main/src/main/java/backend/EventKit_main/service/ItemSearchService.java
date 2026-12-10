package backend.EventKit_main.service;

import backend.EventKit_main.dto.item.ItemResponse;
import backend.EventKit_main.entity.Item;
import backend.EventKit_main.repository.ItemRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Tim kiem san pham CO PHAN TRANG o phia server (trang Kham pha / Danh muc).
 * Oracle chi tra dung so dong cua 1 trang (OFFSET ... FETCH NEXT ... ROWS ONLY),
 * kem tong so ket qua de giao dien biet con trang sau hay khong.
 *
 * Tim khong phan biet hoa/thuong va dau ("may anh" ra "Máy ảnh"): tu khoa duoc bo dau o Java,
 * cot trong DB duoc bo dau bang TRANSLATE(LOWER(..)) voi bang chu cai tieng Viet.
 */
@Service
public class ItemSearchService {

    public static final int MAX_SIZE = 60;

    private static final String VN_FROM =
            "àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ";
    private static final String VN_TO;
    static {
        StringBuilder sb = new StringBuilder();
        for (char c : VN_FROM.toCharArray()) sb.append(fold(String.valueOf(c)));
        VN_TO = sb.toString();
        if (VN_TO.length() != VN_FROM.length()) throw new IllegalStateException("Bang bo dau tieng Viet khong khop");
    }

    private final JdbcTemplate jdbc;
    private final ItemRepository itemRepository;

    public ItemSearchService(JdbcTemplate jdbc, ItemRepository itemRepository) {
        this.jdbc = jdbc;
        this.itemRepository = itemRepository;
    }

    /** Bo dau + chu thuong, giong foldVi() o frontend. */
    public static String fold(String s) {
        if (s == null) return "";
        String n = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        return n.replace('đ', 'd').replace('Đ', 'D').toLowerCase(Locale.ROOT).trim();
    }

    private static String f(String sqlExpr) {
        return "TRANSLATE(LOWER(" + sqlExpr + "), '" + VN_FROM + "', '" + VN_TO + "')";
    }

    private static String likeParam(String folded) {
        String esc = folded.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        return "%" + esc + "%";
    }

    @Transactional(readOnly = true)
    public Map<String, Object> search(String category, String city, String keyword, Long minPrice, Long maxPrice,
                                      String availability, String tag, String sort, int page, int size) {
        int p = Math.max(0, page);
        int s = Math.min(MAX_SIZE, Math.max(1, size));

        StringBuilder where = new StringBuilder(
                " FROM ITEMS i JOIN USERS u ON u.USER_ID = i.OWNER_ID LEFT JOIN CATEGORIES c ON c.CATEGORY_ID = i.CATEGORY_ID"
                        + " WHERE i.STATUS = 'active' AND u.KYC_STATUS = 'verified'");
        List<Object> args = new ArrayList<>();
        if (notBlank(category)) { where.append(" AND c.NAME = ?"); args.add(category.trim()); }
        if (notBlank(city)) { where.append(" AND i.CITY = ?"); args.add(city.trim()); }
        if (notBlank(availability)) { where.append(" AND i.AVAILABILITY = ?"); args.add(availability.trim()); }
        if (minPrice != null) { where.append(" AND i.DAILY_PRICE >= ?"); args.add(minPrice); }
        if (maxPrice != null) { where.append(" AND i.DAILY_PRICE <= ?"); args.add(maxPrice); }
        if (notBlank(tag)) {
            where.append(" AND EXISTS (SELECT 1 FROM ITEM_TAGS t WHERE t.ITEM_ID = i.ITEM_ID AND t.TAG_NAME = ?)");
            args.add(tag.trim());
        }
        String kw = fold(keyword);
        if (!kw.isEmpty()) {
            String like = likeParam(kw);
            where.append(" AND (").append(f("i.TITLE")).append(" LIKE ? ESCAPE '\\'")
                 .append(" OR ").append(f("c.NAME")).append(" LIKE ? ESCAPE '\\'")
                 .append(" OR ").append(f("i.CITY")).append(" LIKE ? ESCAPE '\\'")
                 .append(" OR ").append(f("i.DISTRICT")).append(" LIKE ? ESCAPE '\\'")
                 .append(" OR ").append(f("DBMS_LOB.SUBSTR(i.DESCRIPTION, 1000, 1)")).append(" LIKE ? ESCAPE '\\'")
                 .append(" OR EXISTS (SELECT 1 FROM ITEM_TAGS t2 WHERE t2.ITEM_ID = i.ITEM_ID AND ")
                 .append(f("t2.TAG_NAME")).append(" LIKE ? ESCAPE '\\'))");
            for (int k = 0; k < 6; k++) args.add(like);
        }

        Long total = jdbc.queryForObject("SELECT COUNT(*)" + where, Long.class, args.toArray());
        long totalElements = total == null ? 0 : total;

        String order = switch (sort == null ? "" : sort) {
            case "price_asc" -> " ORDER BY i.DAILY_PRICE ASC, i.ITEM_ID DESC";
            case "price_desc" -> " ORDER BY i.DAILY_PRICE DESC, i.ITEM_ID DESC";
            case "newest" -> " ORDER BY i.ITEM_ID DESC";
            default -> " ORDER BY NVL(i.RATING_AVG, 0) DESC, i.ITEM_ID DESC"; // rating = pho bien nhat
        };
        List<Object> pageArgs = new ArrayList<>(args);
        pageArgs.add((long) p * s);
        pageArgs.add(s);
        List<Long> ids = jdbc.queryForList("SELECT i.ITEM_ID" + where + order + " OFFSET ? ROWS FETCH NEXT ? ROWS ONLY",
                Long.class, pageArgs.toArray());

        Map<Long, Item> byId = itemRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(Item::getId, Function.identity()));
        List<ItemResponse> content = ids.stream().map(byId::get).filter(Objects::nonNull)
                .map(ItemResponse::from).collect(Collectors.toList());

        int totalPages = (int) ((totalElements + s - 1) / s);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("content", content);
        res.put("page", p);
        res.put("size", s);
        res.put("totalElements", totalElements);
        res.put("totalPages", totalPages);
        res.put("hasNext", p + 1 < totalPages);
        return res;
    }

    private static boolean notBlank(String v) { return v != null && !v.isBlank(); }
}
