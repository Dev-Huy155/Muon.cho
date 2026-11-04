package backend.EventKit_main.controller;

import backend.EventKit_main.dto.item.ItemRequest;
import backend.EventKit_main.dto.item.ItemResponse;
import backend.EventKit_main.security.CurrentUser;
import backend.EventKit_main.service.ItemService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/items")
public class ItemController {
    private final ItemService itemService;
    private final CurrentUser currentUser;

    public ItemController(ItemService itemService, CurrentUser currentUser) {
        this.itemService = itemService;
        this.currentUser = currentUser;
    }

    @GetMapping
    public ResponseEntity<List<ItemResponse>> search(
            @RequestParam(required = false) String category, @RequestParam(required = false) String city,
            @RequestParam(required = false) String keyword, @RequestParam(required = false) Long minPrice,
            @RequestParam(required = false) Long maxPrice) {
        return ResponseEntity.ok(itemService.search(category, city, keyword, minPrice, maxPrice));
    }

    @GetMapping("/mine")
    public ResponseEntity<List<ItemResponse>> mine() { return ResponseEntity.ok(itemService.getByOwner(currentUser.getUserId())); }

    @GetMapping("/{id}")
    public ResponseEntity<ItemResponse> getById(@PathVariable Long id) { return ResponseEntity.ok(itemService.getById(id)); }

    @PostMapping
    public ResponseEntity<ItemResponse> create(@RequestBody ItemRequest req) { return ResponseEntity.ok(itemService.create(currentUser.getUserId(), req)); }

    @PutMapping("/{id}")
    public ResponseEntity<ItemResponse> update(@PathVariable Long id, @RequestBody ItemRequest req) { return ResponseEntity.ok(itemService.update(currentUser.getUserId(), id, req)); }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) { itemService.delete(currentUser.getUserId(), id); return ResponseEntity.noContent().build(); }
}
