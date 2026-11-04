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

    @Column(name = "ESCROW_RELEASED_AT")
    private LocalDateTime escrowReleasedAt;

    @Column(name = "HAS_DISPUTE")
    private Integer hasDispute = 0;

    @Column(name = "INCIDENT_REPORT")
    private String incidentReport;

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
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() { updatedAt = LocalDateTime.now(); }
}
