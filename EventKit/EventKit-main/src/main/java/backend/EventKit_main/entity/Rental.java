package backend.EventKit_main.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "RENTALS")
@Getter
@Setter
public class Rental {
    @Id
    @Column(name = "RENTAL_ID", length = 36)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ITEM_ID", nullable = false)
    private Item item;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "RENTER_ID", nullable = false)
    private User renter;

    @Column(name = "START_DATE", nullable = false)
    private LocalDate startDate;

    @Column(name = "END_DATE", nullable = false)
    private LocalDate endDate;

    @Column(name = "TOTAL_PRICE", nullable = false)
    private Long totalPrice;

    @Column(name = "DEPOSIT")
    private Long deposit = 0L;

    @Column(name = "DAYS")
    private Integer days;

    @Column(name = "RENTAL_FEE")
    private Long rentalFee;

    @Column(name = "SERVICE_FEE")
    private Long serviceFee = 0L;

    @Column(name = "PAYMENT_METHOD")
    private String paymentMethod;

    @Column(name = "PAYMENT_STATUS")
    private String paymentStatus = "pending"; // pending, paid, failed

    @Column(name = "CITY")
    private String city;

    @Column(name = "RECIPIENT_NAME")
    private String recipientName;

    @Column(name = "RECIPIENT_PHONE")
    private String recipientPhone;

    @Column(name = "RECIPIENT_ADDRESS")
    private String recipientAddress;

    /** pickup = tu den lay & tu mang tra | delivery = giao & nhan lai tan noi */
    @Column(name = "DELIVERY_METHOD")
    private String deliveryMethod = "pickup";

    /** Phi giao nhan (VND, da gom 2 chieu, = 0 neu tu lay hoac duoc mien phi). Giai ngan cho chu do. */
    @Column(name = "DELIVERY_FEE")
    private Long deliveryFee = 0L;

    @Column(name = "RECIPIENT_DISTRICT")
    private String recipientDistrict;

    @Column(name = "ESCROW_RELEASED_AT")
    private LocalDateTime escrowReleasedAt;

    @Column(name = "HAS_DISPUTE")
    private Integer hasDispute = 0;

    @Column(name = "INCIDENT_REPORT")
    private String incidentReport;

    /** payment_timeout | renter_cancel | late_cancel | owner_reject | no_show | payment_failed */
    @Column(name = "CANCEL_REASON")
    private String cancelReason;

    /** Phi huy giu lai cho chu do (huy muon / khach khong den nhan). */
    @Column(name = "CANCEL_FEE")
    private Long cancelFee = 0L;

    @Column(name = "CANCELLED_AT")
    private LocalDateTime cancelledAt;

    /** User huy don; null = he thong tu huy */
    @Column(name = "CANCELLED_BY")
    private Long cancelledBy;

    /** Phan loai duoc thue (null voi don rat cu) */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "VARIANT_ID")
    private ItemVariant variant;

    /** Ten phan loai luc dat (giu nguyen ke ca khi chu do doi ten sau nay) */
    @Column(name = "VARIANT_NAME", length = 60)
    private String variantName;

    /** So cai thue */
    @Column(name = "QUANTITY")
    private Integer quantity = 1;

    /** Coc: held (dang giu sau khi tra do) | claimed | disputed | released | partially_deducted | forfeited */
    @Column(name = "DEPOSIT_STATUS", length = 20)
    private String depositStatus = "held";

    /** Luc nguoi thue bao da tra do: chu do co 3 ngay de yeu cau khau tru, het han tu hoan coc */
    @Column(name = "RETURNED_AT")
    private LocalDateTime returnedAt;

    /** Nhom thanh toan: cac don dat cung luc tu gio hang, tra tien mot lan (null = don le) */
    @Column(name = "PAYMENT_GROUP_ID", length = 36)
    private String paymentGroupId;

    /** Ly do huy / tu choi nguoi dung chon (vd "Đổi kế hoạch: ...") */
    @Column(name = "CANCEL_NOTE", length = 500)
    private String cancelNote;

    @Column(name = "STATUS")
    private String status = "pending_payment"; // pending_payment, escrow_held, confirmed, item_received, in_use, returned, deposit_refunded, cancelled, disputed

    @Column(name = "EVENT_TYPE")
    private String eventType;

    @Column(name = "CREATED_AT", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "UPDATED_AT")
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        if (id == null) id = "R-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        // Cot DEPOSIT_STATUS trong DB la NOT NULL: gui NULL tuong minh se loi ORA-01400 (default cua cot khong ap dung)
        if (depositStatus == null) depositStatus = "held";
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() { updatedAt = LocalDateTime.now(); }
}