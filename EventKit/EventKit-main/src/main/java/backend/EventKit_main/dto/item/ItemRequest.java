package backend.EventKit_main.dto.item;

import lombok.Data;
import java.util.List;

@Data
public class ItemRequest {
    private String category;
    private String title;
    private String description;
    private Long dailyPrice;
    private Long deposit;
    private String city;
    private String district;
    // Giao nhan: null = giu nguyen khi sua
    private Boolean deliveryEnabled;
    private Long deliveryFee;          // phi moi chieu
    private Boolean freeSameDistrict;
    private Long freeDeliveryMin;      // <= 0 = bo dieu kien mien phi theo tien thue
    private List<String> images;
    private List<String> tags;

    // ---- Phan loai + so luong ----
    /** "Size", "Màu"... ; bo trong = san pham mot loai */
    private String variantLabel;
    /** Thue toi thieu bao nhieu cai moi don */
    private Integer minQuantity;
    /** So luong khi san pham mot loai (dung khi khong gui variants) */
    private Integer quantity;
    /** Danh sach phan loai day du (gui ca khi chi co 1 loai). null = giu nguyen */
    private List<VariantReq> variants;

    @Data
    public static class VariantReq {
        private Long id;          // co id = sua phan loai cu, khong co = them moi
        private String name;
        private Integer quantity;
        private Long dailyPrice;
        private Long deposit;
        private Boolean hidden;
    }
}
