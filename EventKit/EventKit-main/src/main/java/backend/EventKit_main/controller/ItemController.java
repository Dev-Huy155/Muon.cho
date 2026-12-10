package backend.EventKit_main.controller;

import backend.EventKit_main.dto.item.ItemRequest;
import backend.EventKit_main.dto.item.ItemResponse;
import backend.EventKit_main.security.CurrentUser;
import backend.EventKit_main.service.ItemSearchService;
import backend.EventKit_main.service.ItemService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/items")
public class ItemController {
    private final ItemService itemService;
    private final CurrentUser currentUser;
    private final ItemSearchService itemSearch;

    public ItemController(ItemService itemService, CurrentUser currentUser, ItemSearchService itemSearch) {
        this.itemService = itemService;
        this.currentUser = currentUser;
        this.itemSearch = itemSearch;
    }

    /**
     * Khong truyen page: tra ca danh sach nhu cu (trang chu, tro ly AI... dang dung).
     * Co page (tinh tu 0): tra 1 trang {content, page, size, totalElements, totalPages, hasNext},
     * loc + tim + sap xep deu chay o Oracle. sort = rating | newest | price_asc | price_desc.
     */
    @GetMapping
    public ResponseEntity<?> search(
            @RequestParam(required = false) String category, @RequestParam(required = false) String city,
            @RequestParam(required = false) String keyword, @RequestParam(required = false) Long minPrice,
            @RequestParam(required = false) Long maxPrice,
            @RequestParam(required = false) Integer page, @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String availability, @RequestParam(required = false) String tag,
            @RequestParam(required = false) String sort) {
        if (page != null)
            return ResponseEntity.ok(itemSearch.search(category, city, keyword, minPrice, maxPrice,
                    availability, tag, sort, page, size == null ? 24 : size));
        return ResponseEntity.ok(itemService.search(category, city, keyword, minPrice, maxPrice));
    }

    @GetMapping("/mine")
    public ResponseEntity<List<ItemResponse>> mine() { return ResponseEntity.ok(itemService.getByOwner(currentUser.getUserId())); }

    @GetMapping("/{id}")
    public ResponseEntity<ItemResponse> getById(@PathVariable Long id) { return ResponseEntity.ok(itemService.getById(id)); }

    /** Cong khai: ngay da co nguoi dat, de lich thue hien dung. */
    @GetMapping("/{id}/booked-dates")
    public ResponseEntity<List<LocalDate>> bookedDates(@PathVariable Long id) { return ResponseEntity.ok(itemService.bookedDates(id)); }

    /** Cong khai: lich theo so luong (moi phan loai: so luong + so cai da dat tung ngay) */
    @GetMapping("/{id}/calendar")
    public ResponseEntity<Map<String, Object>> calendar(@PathVariable Long id) { return ResponseEntity.ok(itemService.calendar(id)); }

    /** Chu do an / hien san pham: body {"visible": true|false} */
    @PatchMapping("/{id}/visibility")
    public ResponseEntity<ItemResponse> setVisibility(@PathVariable Long id, @RequestBody Map<String, Boolean> body) {
        boolean visible = Boolean.TRUE.equals(body.get("visible"));
        return ResponseEntity.ok(itemService.setVisibility(currentUser.getUserId(), id, visible));
    }

    @PostMapping
    public ResponseEntity<ItemResponse> create(@RequestBody ItemRequest req) { return ResponseEntity.ok(itemService.create(currentUser.getUserId(), req)); }

    @PutMapping("/{id}")
    public ResponseEntity<ItemResponse> update(@PathVariable Long id, @RequestBody ItemRequest req) { return ResponseEntity.ok(itemService.update(currentUser.getUserId(), id, req)); }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) { itemService.delete(currentUser.getUserId(), id); return ResponseEntity.noContent().build(); }
}
