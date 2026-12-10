package backend.EventKit_main.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

/**
 * Phan loai cua san pham (size, mau...) kem so luong chu do co.
 * San pham "mot loai" co dung 1 phan loai ten "default".
 */
@Entity
@Table(name = "ITEM_VARIANTS")
@Getter
@Setter
public class ItemVariant {
    public static final String DEFAULT_NAME = "default";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "VARIANT_ID")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ITEM_ID", nullable = false)
    private Item item;

    /** "S", "M", "Đỏ"... hoac "default" khi san pham chi co mot loai */
    @Column(name = "NAME", nullable = false, length = 60)
    private String name;

    /** So cai chu do co (toi da cho thue cung luc) */
    @Column(name = "QUANTITY", nullable = false)
    private Integer quantity = 1;

    @Column(name = "DAILY_PRICE", nullable = false)
    private Long dailyPrice;

    @Column(name = "DEPOSIT")
    private Long deposit = 0L;

    /** 1 = tam an (khong cho thue moi), van giu cho don cu */
    @Column(name = "HIDDEN")
    private Integer hidden = 0;

    @Column(name = "SORT_ORDER")
    private Integer sortOrder = 0;

    public boolean isHiddenFlag() {
        return hidden != null && hidden == 1;
    }
}
