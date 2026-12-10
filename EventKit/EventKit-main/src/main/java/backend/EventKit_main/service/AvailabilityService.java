package backend.EventKit_main.service;

import backend.EventKit_main.entity.Item;
import backend.EventKit_main.entity.ItemVariant;
import backend.EventKit_main.entity.Rental;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.repository.ItemVariantRepository;
import backend.EventKit_main.repository.RentalRepository;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.LocalDate;
import java.util.*;

/**
 * Lich trong theo SO LUONG: ngay d cua phan loai v con lai = so luong v - tong so cai cua cac don dang giu do vao ngay d.
 * Tinh truc tiep tu bang RENTALS nen khong bao gio lech voi don thuc te.
 */
@Service
public class AvailabilityService {
    /** Trang thai don dang "giu" do (tu luc dat den luc tra do). Tra som / huy -> do duoc giai phong ngay. */
    public static final Set<String> HOLDING = Set.of("pending_payment", "escrow_held", "confirmed", "item_received", "in_use");
    /** Xem lich toi da bao xa */
    public static final int HORIZON_MONTHS = 12;

    private final RentalRepository rentalRepository;
    private final ItemVariantRepository variantRepository;
    private final Clock clock;
    /** Doc bang EXCHANGE_ITEM_LOCKS (mon dang nam trong giao dich trao doi -> khong cho thue) */
    private org.springframework.jdbc.core.JdbcTemplate jdbc;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setJdbc(org.springframework.jdbc.core.JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Mon dang bi khoa vi trao doi do (trigger TRG_RENTALS_BLOCK_LOCKED_ITEM se chan neu van tao don). */
    public boolean isExchangeLocked(Long itemId) {
        if (jdbc == null || itemId == null) return false;
        try {
            Long n = jdbc.queryForObject("SELECT COUNT(*) FROM EXCHANGE_ITEM_LOCKS WHERE item_id = ?", Long.class, itemId);
            return n != null && n > 0;
        } catch (org.springframework.dao.DataAccessException e) {
            return false; // DB chua co module trao doi
        }
    }

    public AvailabilityService(RentalRepository rentalRepository, ItemVariantRepository variantRepository, Clock clock) {
        this.rentalRepository = rentalRepository;
        this.variantRepository = variantRepository;
        this.clock = clock;
    }

    /** Suc chua: so luong cua phan loai; don cu khong co phan loai = 1 cai. */
    public int capacity(ItemVariant v) {
        return v == null || v.getQuantity() == null ? 1 : Math.max(0, v.getQuantity());
    }

    /** So cai dang duoc giu theo tung ngay trong [from, to]; bo qua don excludeRentalId. */
    public Map<LocalDate, Integer> bookedByDate(Item item, ItemVariant v, LocalDate from, LocalDate to, String excludeRentalId) {
        List<Rental> rentals = v != null && v.getId() != null
                ? rentalRepository.findHolding(v.getId(), HOLDING, from, to)
                : rentalRepository.findHoldingLegacy(item.getId(), HOLDING, from, to);
        Map<LocalDate, Integer> booked = new TreeMap<>();
        for (Rental r : rentals) {
            if (excludeRentalId != null && excludeRentalId.equals(r.getId())) continue;
            int q = r.getQuantity() == null ? 1 : r.getQuantity();
            LocalDate s = r.getStartDate().isBefore(from) ? from : r.getStartDate();
            LocalDate e = r.getEndDate().isAfter(to) ? to : r.getEndDate();
            for (LocalDate d = s; !d.isAfter(e); d = d.plusDays(1)) booked.merge(d, q, Integer::sum);
        }
        return booked;
    }

    /** So cai con trong it nhat trong ca khoang [start, end]. */
    public int remaining(Item item, ItemVariant v, LocalDate start, LocalDate end, String excludeRentalId) {
        int cap = capacity(v);
        int maxBooked = bookedByDate(item, v, start, end, excludeRentalId).values().stream().max(Integer::compare).orElse(0);
        return Math.max(0, cap - maxBooked);
    }

    /** So cai lon nhat dang bi giu vao bat ky ngay nao tu hom nay (de chan chu do giam so luong qua muc). */
    public int maxBookedFromToday(ItemVariant v) {
        if (v == null || v.getId() == null) return 0;
        LocalDate today = LocalDate.now(clock);
        return bookedByDate(v.getItem(), v, today, today.plusMonths(HORIZON_MONTHS), null).values().stream()
                .max(Integer::compare).orElse(0);
    }

    /** Khoa phan loai truoc khi kiem tra + tao don (tranh 2 nguoi cung dat cai cuoi cung). */
    public ItemVariant lock(ItemVariant v) {
        if (v == null || v.getId() == null) return v;
        return variantRepository.lockById(v.getId()).orElseThrow(() -> new BadRequestException("Phân loại không còn tồn tại"));
    }

    /** Lich cua ca san pham: moi phan loai -> so luong + so cai da dat theo ngay (12 thang toi). */
    public Map<String, Object> itemCalendar(Item item) {
        LocalDate from = LocalDate.now(clock), to = from.plusMonths(HORIZON_MONTHS);
        List<Map<String, Object>> out = new ArrayList<>();
        for (ItemVariant v : item.getVariants()) {
            List<Map<String, Object>> days = new ArrayList<>();
            bookedByDate(item, v, from, to, null).forEach((d, q) -> days.add(Map.of("date", d.toString(), "qty", q)));
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("variantId", v.getId());
            m.put("name", v.getName());
            m.put("quantity", capacity(v));
            m.put("hidden", v.isHiddenFlag());
            m.put("booked", days);
            out.add(m);
        }
        if (out.isEmpty()) {
            // San pham cu chua co phan loai (truoc migration): coi nhu 1 cai
            List<Map<String, Object>> days = new ArrayList<>();
            bookedByDate(item, null, from, to, null).forEach((d, q) -> days.add(Map.of("date", d.toString(), "qty", q)));
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("variantId", null);
            m.put("name", ItemVariant.DEFAULT_NAME);
            m.put("quantity", 1);
            m.put("hidden", false);
            m.put("booked", days);
            out.add(m);
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("itemId", item.getId());
        res.put("from", from.toString());
        res.put("to", to.toString());
        res.put("exchangeLocked", isExchangeLocked(item.getId()));
        res.put("variants", out);
        return res;
    }

    /** Ngay HET HAN toan bo (moi phan loai dang hien deu het) - giu cho API cu /booked-dates. */
    public List<LocalDate> fullyBookedDates(Item item) {
        LocalDate from = LocalDate.now(clock), to = from.plusMonths(HORIZON_MONTHS);
        List<ItemVariant> visible = item.getVariants().stream().filter(v -> !v.isHiddenFlag()).toList();
        if (visible.isEmpty()) {
            Map<LocalDate, Integer> b = bookedByDate(item, null, from, to, null);
            return b.entrySet().stream().filter(e -> e.getValue() >= 1).map(Map.Entry::getKey).sorted().toList();
        }
        List<LocalDate> full = new ArrayList<>();
        List<Map<LocalDate, Integer>> maps = visible.stream().map(v -> bookedByDate(item, v, from, to, null)).toList();
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
            boolean allFull = true;
            for (int i = 0; i < visible.size(); i++) {
                if (maps.get(i).getOrDefault(d, 0) < capacity(visible.get(i))) { allFull = false; break; }
            }
            if (allFull) full.add(d);
        }
        return full;
    }
}
