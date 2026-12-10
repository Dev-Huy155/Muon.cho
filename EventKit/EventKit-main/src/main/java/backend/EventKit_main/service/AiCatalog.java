package backend.EventKit_main.service;

import java.time.Clock;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import backend.EventKit_main.entity.Item;
import backend.EventKit_main.repository.ItemRepository;

/**
 * Danh sach san pham dang cho thue de dua vao loi nhac cua tro ly AI, giup AI
 * chi goi y dung mon co that. Cache 60 giay de khong truy van DB moi tin nhan.
 */
@Component
public class AiCatalog {

	private static final int MAX_ITEMS = 80;
	private static final long CACHE_MS = 60_000;

	private final ItemRepository itemRepository;
	private final Clock clock;

	private volatile Snapshot cache;

	public record Snapshot(String text, Set<Long> ids, long builtAt) {
	}

	public AiCatalog(ItemRepository itemRepository, Clock clock) {
		this.itemRepository = itemRepository;
		this.clock = clock;
	}

	/** Goi tu bean khac nen @Transactional co hieu luc (can de doc owner/category kieu LAZY). */
	@Transactional(readOnly = true)
	public Snapshot get() {
		Snapshot s = cache;
		long now = clock.millis();
		if (s == null || now - s.builtAt() > CACHE_MS) {
			s = build(now);
			cache = s;
		}
		return s;
	}

	Snapshot build(long now) {
		List<Item> items = itemRepository.findByStatusOrderByCreatedAtDesc("active");
		StringBuilder sb = new StringBuilder();
		Set<Long> ids = new LinkedHashSet<>();
		List<Item> shown = new ArrayList<>();
		for (Item i : items) {
			// Giong trang danh sach: chi hien do cua chu da xac minh KYC
			if (i.getOwner() == null || !"verified".equals(i.getOwner().getKycStatus())) {
				continue;
			}
			shown.add(i);
			if (shown.size() >= MAX_ITEMS) {
				break;
			}
		}
		for (Item i : shown) {
			String title = i.getTitle() == null ? "" : i.getTitle();
			if (title.length() > 70) {
				title = title.substring(0, 70) + "...";
			}
			String cat = i.getCategory() != null && i.getCategory().getName() != null ? i.getCategory().getName() : "";
			String city = i.getCity() == null ? "" : i.getCity();
			long price = i.getDailyPrice() == null ? 0 : i.getDailyPrice();
			sb.append('#').append(i.getId()).append(" | ").append(title).append(" | ").append(cat).append(" | ")
					.append(city).append(" | ").append(String.format("%,d", price).replace(',', '.')).append("đ/ngày");
			// Phan loai + so luong: "Size: S, M, L" / "có 30 cái"
			java.util.List<backend.EventKit_main.entity.ItemVariant> vs = i.getVariants().stream().filter(v -> !v.isHiddenFlag()).toList();
			int total = vs.stream().mapToInt(v -> v.getQuantity() == null ? 1 : v.getQuantity()).sum();
			if (i.getVariantLabel() != null && vs.size() > 1)
				sb.append(" | ").append(i.getVariantLabel()).append(": ")
						.append(String.join(", ", vs.stream().map(backend.EventKit_main.entity.ItemVariant::getName).toList()));
			if (total > 1) sb.append(" | có ").append(total).append(" cái");
			sb.append('\n');
			ids.add(i.getId());
		}
		return new Snapshot(sb.toString(), ids, now);
	}
}
