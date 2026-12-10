package backend.EventKit_main.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "ITEMS")
@Getter
@Setter
public class Item {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "ITEM_ID")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "OWNER_ID", nullable = false)
    private User owner;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "CATEGORY_ID", nullable = false)
    private Category category;

    @Column(name = "TITLE", nullable = false)
    private String title;

    @Lob
    @Column(name = "DESCRIPTION")
    private String description;

    @Column(name = "DAILY_PRICE", nullable = false)
    private Long dailyPrice;

    @Column(name = "DEPOSIT")
    private Long deposit = 0L;

    @Column(name = "CITY")
    private String city;

    @Column(name = "DISTRICT")
    private String district;

    // ---- Giao nhan (chu do tu dat) ----
    /** 1 = cho phep giao tan noi, 0 = chi cho tu den lay */
    @Column(name = "DELIVERY_ENABLED")
    private Integer deliveryEnabled = 0;

    /** Phi giao MOI CHIEU (VND). Giao + nhan lai tan noi = 2 chieu */
    @Column(name = "DELIVERY_FEE")
    private Long deliveryFee = 0L;

    /** 1 = mien phi giao khi nguoi thue o cung quan/huyen voi mon do */
    @Column(name = "FREE_SAME_DISTRICT")
    private Integer freeSameDistrict = 0;

    /** Mien phi giao khi tien thue >= so nay (null = khong ap dung) */
    @Column(name = "FREE_DELIVERY_MIN")
    private Long freeDeliveryMin;

    @Column(name = "AVAILABILITY")
    private String availability = "available";

    @Column(name = "ADMIN_REJECT_REASON")
    private String adminRejectReason;

    @Column(name = "STATUS")
    private String status = "pending_review";

    @Column(name = "RATING_AVG")
    private Double ratingAvg = 0.0;

    @Column(name = "REVIEW_COUNT")
    private Integer reviewCount = 0;

    @Column(name = "CREATED_AT", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "UPDATED_AT")
    private LocalDateTime updatedAt;

    @OneToMany(mappedBy = "item", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ItemImage> images = new ArrayList<>();

    @OneToMany(mappedBy = "item", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ItemTag> tags = new ArrayList<>();

    // ---- Phan loai + so luong ----
    /** Ten kieu phan loai ("Size", "Màu"...). null = san pham mot loai */
    @Column(name = "VARIANT_LABEL", length = 30)
    private String variantLabel;

    /** Thue toi thieu bao nhieu cai moi don (vd ghe: 5) */
    @Column(name = "MIN_QUANTITY")
    private Integer minQuantity = 1;

    @OneToMany(mappedBy = "item", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("sortOrder ASC, id ASC")
    private List<ItemVariant> variants = new ArrayList<>();

    @PrePersist
    protected void onCreate() { createdAt = LocalDateTime.now(); updatedAt = LocalDateTime.now(); }

    @PreUpdate
    protected void onUpdate() { updatedAt = LocalDateTime.now(); }
}
