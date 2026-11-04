package backend.EventKit_main.service;

import backend.EventKit_main.dto.item.ItemRequest;
import backend.EventKit_main.dto.item.ItemResponse;
import backend.EventKit_main.entity.*;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.*;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class ItemService {
    private final ItemRepository itemRepository;
    private final CategoryRepository categoryRepository;
    private final UserRepository userRepository;

    public ItemService(ItemRepository itemRepository, CategoryRepository categoryRepository, UserRepository userRepository) {
        this.itemRepository = itemRepository;
        this.categoryRepository = categoryRepository;
        this.userRepository = userRepository;
    }

    public List<ItemResponse> search(String category, String city, String keyword, Long minPrice, Long maxPrice) {
        String kw = keyword == null ? null : keyword.trim().toLowerCase();
        return itemRepository.findByStatusOrderByCreatedAtDesc("active").stream()
                .filter(i -> category == null || category.isBlank() || (i.getCategory() != null && category.equals(i.getCategory().getName())))
                .filter(i -> city == null || city.isBlank() || city.equals(i.getCity()))
                .filter(i -> kw == null || kw.isEmpty() || i.getTitle().toLowerCase().contains(kw))
                .filter(i -> minPrice == null || i.getDailyPrice() >= minPrice)
                .filter(i -> maxPrice == null || i.getDailyPrice() <= maxPrice)
                .map(ItemResponse::from).collect(Collectors.toList());
    }

    public ItemResponse getById(Long id) { return ItemResponse.from(getEntityById(id)); }

    public Item getEntityById(Long id) {
        return itemRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm"));
    }

    public List<ItemResponse> getByOwner(Long ownerId) {
        return itemRepository.findByOwner_IdOrderByCreatedAtDesc(ownerId).stream().map(ItemResponse::from).collect(Collectors.toList());
    }

    public ItemResponse create(Long ownerId, ItemRequest req) {
        User owner = userRepository.findById(ownerId).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
        if (!owner.isOwnerFlag()) throw new BadRequestException("Bạn cần đăng ký trở thành người cho thuê trước khi đăng sản phẩm");
        if (!"verified".equals(owner.getKycStatus())) throw new BadRequestException("Bạn cần hoàn thành xác minh KYC trước khi đăng sản phẩm");

        Item item = new Item();
        item.setOwner(owner);
        item.setStatus("pending_review");
        applyFields(item, req, true);
        applyImagesAndTags(item, req);
        return ItemResponse.from(itemRepository.save(item));
    }

    public ItemResponse update(Long ownerId, Long itemId, ItemRequest req) {
        Item item = getEntityById(itemId);
        assertOwnership(item, ownerId);
        applyFields(item, req, false);
        if (req.getImages() != null || req.getTags() != null) applyImagesAndTags(item, req);
        if ("rejected".equals(item.getStatus())) { item.setStatus("pending_review"); item.setAdminRejectReason(null); }
        return ItemResponse.from(itemRepository.save(item));
    }

    public void delete(Long ownerId, Long itemId) {
        Item item = getEntityById(itemId);
        assertOwnership(item, ownerId);
        itemRepository.delete(item);
    }

    private void applyFields(Item item, ItemRequest req, boolean creating) {
        if (req.getCategory() != null) {
            Category category = categoryRepository.findAll().stream().filter(c -> c.getName().equals(req.getCategory())).findFirst()
                    .orElseThrow(() -> new BadRequestException("Danh mục không tồn tại: " + req.getCategory()));
            item.setCategory(category);
        } else if (creating) throw new BadRequestException("Vui lòng chọn danh mục");

        if (req.getTitle() != null) item.setTitle(req.getTitle());
        else if (creating) throw new BadRequestException("Vui lòng nhập tên sản phẩm");

        if (req.getDescription() != null) item.setDescription(req.getDescription());
        if (req.getDailyPrice() != null) item.setDailyPrice(req.getDailyPrice());
        else if (creating) throw new BadRequestException("Vui lòng nhập giá thuê theo ngày");

        if (req.getDeposit() != null) item.setDeposit(req.getDeposit());
        if (req.getCity() != null) item.setCity(req.getCity());
        if (req.getDistrict() != null) item.setDistrict(req.getDistrict());
    }

    private void applyImagesAndTags(Item item, ItemRequest req) {
        if (req.getImages() != null) {
            item.getImages().clear();
            int order = 0;
            for (String url : req.getImages()) {
                ItemImage img = new ItemImage(); img.setItem(item); img.setImageUrl(url); img.setSortOrder(order++);
                item.getImages().add(img);
            }
        }
        if (req.getTags() != null) {
            item.getTags().clear();
            for (String tagName : req.getTags()) {
                ItemTag tag = new ItemTag(); tag.setItem(item); tag.setTagName(tagName);
                item.getTags().add(tag);
            }
        }
    }

    private void assertOwnership(Item item, Long ownerId) {
        if (!item.getOwner().getId().equals(ownerId)) throw new BadRequestException("Bạn không có quyền thao tác trên sản phẩm này");
    }
}
