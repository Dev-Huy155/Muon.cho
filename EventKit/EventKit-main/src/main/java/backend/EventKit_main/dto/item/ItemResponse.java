package backend.EventKit_main.dto.item;

import backend.EventKit_main.entity.Item;
import backend.EventKit_main.entity.ItemImage;
import backend.EventKit_main.entity.ItemTag;
import backend.EventKit_main.entity.ItemVariant;
import lombok.Data;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

@Data
public class ItemResponse {
    private Long id;
    private Long ownerId;
    private String ownerName;
    private String ownerKyc;
    private String category;
    private String title;
    private String description;
    private Long dailyPrice;
    private Long deposit;
    private String city;
    private String district;
    private Boolean deliveryEnabled;
    private Long deliveryFee;
    private Boolean freeSameDistrict;
    private Long freeDeliveryMin;
    private Double rating;
    private Integer reviewCount;
    private List<String> images;
    private List<String> tags;
    private String status;
    private String availability;
    private String createdAt;
    private String adminRejectReason;
    // ---- Phan loai + so luong ----
    private String variantLabel;
    private Integer minQuantity;
    /** Tong so cai cua cac phan loai dang hien */
    private Integer totalQuantity;
    private List<VariantDto> variants;

    @Data
    public static class VariantDto {
        private Long id;
        private String name;
        private Integer quantity;
        private Long dailyPrice;
        private Long deposit;
        private Boolean hidden;
    }

    public static ItemResponse from(Item i) {
        ItemResponse r = new ItemResponse();
        r.setId(i.getId());
        r.setOwnerId(i.getOwner().getId());
        r.setOwnerName(i.getOwner().getFullName());
        r.setOwnerKyc(i.getOwner().getKycStatus());
        r.setCategory(i.getCategory() != null ? i.getCategory().getName() : null);
        r.setTitle(i.getTitle());
        r.setDescription(i.getDescription());
        r.setDailyPrice(i.getDailyPrice());
        r.setDeposit(i.getDeposit());
        r.setCity(i.getCity());
        r.setDistrict(i.getDistrict());
        r.setDeliveryEnabled(i.getDeliveryEnabled() != null && i.getDeliveryEnabled() == 1);
        r.setDeliveryFee(i.getDeliveryFee() != null ? i.getDeliveryFee() : 0L);
        r.setFreeSameDistrict(i.getFreeSameDistrict() != null && i.getFreeSameDistrict() == 1);
        r.setFreeDeliveryMin(i.getFreeDeliveryMin());
        r.setRating(i.getRatingAvg() != null ? i.getRatingAvg() : 0.0);
        r.setReviewCount(i.getReviewCount() != null ? i.getReviewCount() : 0);
        r.setImages(i.getImages().stream()
                .sorted(Comparator.comparing(ItemImage::getSortOrder, Comparator.nullsLast(Comparator.naturalOrder())))
                .map(ItemImage::getImageUrl).collect(Collectors.toList()));
        r.setTags(i.getTags().stream().map(ItemTag::getTagName).collect(Collectors.toList()));
        r.setStatus(i.getStatus());
        r.setAvailability(i.getAvailability());
        r.setCreatedAt(i.getCreatedAt() != null ? i.getCreatedAt().toLocalDate().toString() : null);
        r.setAdminRejectReason(i.getAdminRejectReason());
        r.setVariantLabel(i.getVariantLabel());
        r.setMinQuantity(i.getMinQuantity() == null ? 1 : i.getMinQuantity());
        List<VariantDto> vs = new java.util.ArrayList<>();
        int total = 0;
        for (ItemVariant v : i.getVariants()) {
            VariantDto d = new VariantDto();
            d.setId(v.getId());
            d.setName(v.getName());
            d.setQuantity(v.getQuantity());
            d.setDailyPrice(v.getDailyPrice());
            d.setDeposit(v.getDeposit() == null ? 0L : v.getDeposit());
            d.setHidden(v.isHiddenFlag());
            vs.add(d);
            if (!v.isHiddenFlag() && v.getQuantity() != null) total += v.getQuantity();
        }
        r.setVariants(vs);
        r.setTotalQuantity(vs.isEmpty() ? 1 : total);
        return r;
    }
}
