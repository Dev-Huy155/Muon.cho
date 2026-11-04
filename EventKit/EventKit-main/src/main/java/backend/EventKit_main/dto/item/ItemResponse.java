package backend.EventKit_main.dto.item;

import backend.EventKit_main.entity.Item;
import backend.EventKit_main.entity.ItemImage;
import backend.EventKit_main.entity.ItemTag;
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
    private Double rating;
    private Integer reviewCount;
    private List<String> images;
    private List<String> tags;
    private String status;
    private String availability;
    private String createdAt;
    private String adminRejectReason;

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
        return r;
    }
}
