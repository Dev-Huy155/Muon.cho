package backend.EventKit_main.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "DISPUTES")
@Getter
@Setter
public class Dispute {
    @Id
    @Column(name = "DISPUTE_ID", length = 36)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "RENTAL_ID", nullable = false)
    private Rental rental;

    @Column(name = "DESCRIPTION", nullable = false)
    private String description;

    @Column(name = "STATUS")
    private String status = "open";

    @Column(name = "DEPOSIT_AMOUNT")
    private Long depositAmount = 0L;

    @Column(name = "RENTER_REFUND_PCT")
    private Integer renterRefundPct;

    @Column(name = "OWNER_KEEP_PCT")
    private Integer ownerKeepPct;

    @Column(name = "RESOLUTION")
    private String resolution;

    @Column(name = "CREATED_AT", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "RESOLVED_AT")
    private LocalDateTime resolvedAt;

    @PrePersist
    protected void onCreate() {
        if (id == null) id = "D-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        createdAt = LocalDateTime.now();
    }
}
