package backend.EventKit_main.service;

import backend.EventKit_main.dto.item.ItemRequest;
import backend.EventKit_main.dto.item.ItemResponse;
import backend.EventKit_main.entity.*;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.*;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class ItemService {
    private final ItemRepository itemRepository;
    private final CategoryRepository categoryRepository;
    private final UserRepository userRepository;
    private final AvailabilityService availability;
    private final RentalRepository rentalRepository;

    public ItemService(ItemRepository itemRepository, CategoryRepository categoryRepository, UserRepository userRepository,
                       AvailabilityService availability, RentalRepository rentalRepository) {
        this.rentalRepository = rentalRepository;
        this.itemRepository = itemRepository;
        this.categoryRepository = categoryRepository;
        this.userRepository = userRepository;
        this.availability = availability;
    }

    /** Lich theo so luong: moi phan loai -> so luong + so cai da dat tung ngay (12 thang toi). */
    public java.util.Map<String, Object> calendar(Long itemId) {
        return availability.itemCalendar(getEntityById(itemId));
    }

    /** Cac ngay da co nguoi dat (tu hom nay den 12 thang toi) de lich thue khoa lai. */
    public List<LocalDate> bookedDates(Long itemId) {
        // Ngay ma moi phan loai deu het (giu cho man hinh cu)
        return availability.fullyBookedDates(getEntityById(itemId));
    }

    /** Chu do an / hien san pham. Chi doi giua "active" va "inactive"; san pham dang cho duyet / bi tu choi thi khong doi duoc. */
    public ItemResponse setVisibility(Long ownerId, Long itemId, boolean visible) {
        Item item = getEntityById(itemId);
        assertOwnership(item, ownerId);
        String status = item.getStatus();
        if (!"active".equals(status) && !"inactive".equals(status))
            throw new BadRequestException("Sản phẩm đang chờ duyệt hoặc bị từ chối nên chưa thể ẩn/hiện");
        item.setStatus(visible ? "active" : "inactive");
        return ItemResponse.from(itemRepository.save(item));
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
        // KYC dang cho duyet -> cho luu ban nhap, duyet KYC xong tu chuyen sang cho duyet san pham
        boolean kycPending = "pending".equals(owner.getKycStatus());
        if (!"verified".equals(owner.getKycStatus()) && !kycPending)
            throw new BadRequestException("Bạn cần gửi hồ sơ xác minh KYC trước khi đăng sản phẩm");

        Item item = new Item();
        item.setOwner(owner);
        item.setStatus(kycPending ? "draft" : "pending_review");
        applyFields(item, req, true);
        applyVariants(item, req, true);
        applyImagesAndTags(item, req);
        return ItemResponse.from(itemRepository.save(item));
    }

    @org.springframework.transaction.annotation.Transactional
    public ItemResponse update(Long ownerId, Long itemId, ItemRequest req) {
        Item item = getEntityById(itemId);
        assertOwnership(item, ownerId);
        applyFields(item, req, false);
        applyVariants(item, req, false);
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
        else if (creating && (req.getVariants() == null || req.getVariants().isEmpty()))
            throw new BadRequestException("Vui lòng nhập giá thuê theo ngày");

        if (req.getDeposit() != null) item.setDeposit(req.getDeposit());
        if (req.getCity() != null) item.setCity(req.getCity());
        if (req.getDistrict() != null) item.setDistrict(req.getDistrict());
        applyDelivery(item, req);
    }

    /** Cau hinh giao nhan do chu do tu dat. Truong null = giu nguyen (khi sua). */
    private void applyDelivery(Item item, ItemRequest req) {
        if (req.getDeliveryFee() != null) {
            if (req.getDeliveryFee() < 0 || req.getDeliveryFee() > 5_000_000)
                throw new BadRequestException("Phí giao mỗi chiều phải từ 0 đến 5.000.000đ");
            item.setDeliveryFee(req.getDeliveryFee());
        }
        if (req.getDeliveryEnabled() != null) item.setDeliveryEnabled(req.getDeliveryEnabled() ? 1 : 0);
        if (req.getFreeSameDistrict() != null) item.setFreeSameDistrict(req.getFreeSameDistrict() ? 1 : 0);
        if (req.getFreeDeliveryMin() != null)
            item.setFreeDeliveryMin(req.getFreeDeliveryMin() > 0 ? req.getFreeDeliveryMin() : null);
        if (item.getDeliveryFee() == null) item.setDeliveryFee(0L);
        if (item.getDeliveryEnabled() == null) item.setDeliveryEnabled(0);
        if (item.getFreeSameDistrict() == null) item.setFreeSameDistrict(0);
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

    /**
     * Phan loai + so luong. Frontend gui DAY DU danh sach phan loai (ke ca san pham mot loai = 1 dong "default").
     * - Giam so luong duoi so cai dang co nguoi dat -> chan.
     * - Xoa phan loai dang co don chua xong -> chan (cho tam an thay vi xoa).
     * - Gia/coc hien o danh sach = phan loai re nhat dang hien.
     */
    private void applyVariants(Item item, ItemRequest req, boolean creating) {
        if (req.getMinQuantity() != null) {
            if (req.getMinQuantity() < 1 || req.getMinQuantity() > 999) throw new BadRequestException("Số lượng thuê tối thiểu từ 1 đến 999");
            item.setMinQuantity(req.getMinQuantity());
        }
        if (item.getMinQuantity() == null) item.setMinQuantity(1);

        List<ItemRequest.VariantReq> reqs = req.getVariants();
        if (reqs == null) {
            // Client cu: khong gui phan loai
            if (creating) {
                ItemVariant v = new ItemVariant();
                v.setItem(item);
                v.setName(ItemVariant.DEFAULT_NAME);
                v.setQuantity(req.getQuantity() == null ? 1 : req.getQuantity());
                v.setDailyPrice(item.getDailyPrice());
                v.setDeposit(item.getDeposit() == null ? 0L : item.getDeposit());
                item.getVariants().add(v);
            } else if (item.getVariants().size() == 1) {
                ItemVariant v = item.getVariants().get(0);
                if (req.getDailyPrice() != null) v.setDailyPrice(req.getDailyPrice());
                if (req.getDeposit() != null) v.setDeposit(req.getDeposit());
                if (req.getQuantity() != null) setQuantity(v, req.getQuantity());
            }
            syncSummary(item);
            return;
        }
        if (reqs.isEmpty()) throw new BadRequestException("Sản phẩm cần ít nhất một phân loại");
        if (reqs.size() > 30) throw new BadRequestException("Tối đa 30 phân loại cho một sản phẩm");

        boolean multi = reqs.size() > 1 || (req.getVariantLabel() != null && !req.getVariantLabel().isBlank());
        String label = req.getVariantLabel() == null ? "" : req.getVariantLabel().trim();
        if (multi && label.isEmpty()) label = "Phân loại";
        if (label.length() > 30) throw new BadRequestException("Tên kiểu phân loại tối đa 30 ký tự");
        item.setVariantLabel(multi ? label : null);

        java.util.Set<String> names = new java.util.HashSet<>();
        java.util.List<ItemVariant> keep = new java.util.ArrayList<>();
        int order = 0;
        for (ItemRequest.VariantReq r : reqs) {
            String name = multi ? (r.getName() == null ? "" : r.getName().trim()) : ItemVariant.DEFAULT_NAME;
            if (name.isEmpty()) throw new BadRequestException("Tên phân loại không được để trống");
            if (name.length() > 30) throw new BadRequestException("Tên phân loại tối đa 30 ký tự: " + name);
            if (!names.add(name.toLowerCase())) throw new BadRequestException("Phân loại bị trùng: " + name);
            if (r.getDailyPrice() == null || r.getDailyPrice() <= 0) throw new BadRequestException("Nhập giá thuê cho " + (multi ? name : "sản phẩm"));
            if (r.getDeposit() != null && r.getDeposit() < 0) throw new BadRequestException("Tiền cọc không được âm");

            ItemVariant v = r.getId() == null ? null
                    : item.getVariants().stream().filter(x -> r.getId().equals(x.getId())).findFirst()
                        .orElseThrow(() -> new BadRequestException("Phân loại không thuộc sản phẩm này"));
            if (v == null) { v = new ItemVariant(); v.setItem(item); }
            v.setName(name);
            setQuantity(v, r.getQuantity() == null ? 1 : r.getQuantity());
            v.setDailyPrice(r.getDailyPrice());
            v.setDeposit(r.getDeposit() == null ? 0L : r.getDeposit());
            v.setHidden(Boolean.TRUE.equals(r.getHidden()) ? 1 : 0);
            v.setSortOrder(order++);
            keep.add(v);
        }
        // Phan loai bi bo khoi danh sach = xoa: chi cho khi khong con don dang giu
        for (ItemVariant old : item.getVariants()) {
            if (keep.contains(old)) continue;
            if (availability.maxBookedFromToday(old) > 0)
                throw new BadRequestException("Phân loại \"" + old.getName() + "\" đang có đơn thuê chưa xong. Hãy tạm ẩn thay vì xóa.");
        }
        if (keep.stream().allMatch(ItemVariant::isHiddenFlag)) throw new BadRequestException("Cần ít nhất một phân loại đang cho thuê");
        for (ItemVariant old : item.getVariants()) {
            if (!keep.contains(old) && old.getId() != null) rentalRepository.detachVariant(old.getId());
        }
        item.getVariants().clear();
        item.getVariants().addAll(keep);
        syncSummary(item);
    }

    private void setQuantity(ItemVariant v, int quantity) {
        if (quantity < 1 || quantity > 9999) throw new BadRequestException("Số lượng mỗi phân loại từ 1 đến 9999");
        int booked = availability.maxBookedFromToday(v);
        if (quantity < booked)
            throw new BadRequestException("Đang có " + booked + " cái" + (ItemVariant.DEFAULT_NAME.equals(v.getName()) ? "" : " " + v.getName())
                    + " được đặt cùng một ngày, không thể giảm xuống " + quantity);
        v.setQuantity(quantity);
    }

    /** Gia/coc o danh sach san pham = phan loai re nhat dang hien; kiem tra so luong toi thieu. */
    private void syncSummary(Item item) {
        item.getVariants().stream().filter(v -> !v.isHiddenFlag())
                .min(java.util.Comparator.comparing(ItemVariant::getDailyPrice))
                .ifPresent(v -> { item.setDailyPrice(v.getDailyPrice()); item.setDeposit(v.getDeposit()); });
        int maxQty = item.getVariants().stream().filter(v -> !v.isHiddenFlag()).mapToInt(v -> v.getQuantity() == null ? 1 : v.getQuantity()).max().orElse(1);
        if (item.getMinQuantity() != null && item.getMinQuantity() > maxQty)
            throw new BadRequestException("Số lượng thuê tối thiểu (" + item.getMinQuantity() + ") lớn hơn số lượng bạn có (" + maxQty + ")");
    }

    private void assertOwnership(Item item, Long ownerId) {
        if (!item.getOwner().getId().equals(ownerId)) throw new BadRequestException("Bạn không có quyền thao tác trên sản phẩm này");
    }
}
