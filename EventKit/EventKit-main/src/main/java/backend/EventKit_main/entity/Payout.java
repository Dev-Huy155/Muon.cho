package backend.EventKit_main.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "PAYOUTS")
@Getter
@Setter
public class Payout {
    @Id
    @Column(name = "PAYOUT_ID", length = 36)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "OWNER_ID", nullable = false)
    private User owner;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "RENTAL_ID", nullable = false)
    private Rental rental;

    @Column(name = "AMOUNT", nullable = false)
    private Long amount;

    @Column(name = "STATUS")
    private String status = "held";

    @Column(name = "EXPECTED_AT")
    private LocalDate expectedAt;

    @Column(name = "RELEASED_AT")
    private LocalDateTime releasedAt;

    /** Admin da chuyen khoan that cho chu do */
    @Column(name = "TRANSFERRED_AT")
    private LocalDateTime transferredAt;

    public LocalDateTime getTransferredAt() {
        return transferredAt;
    }

    @Column(name = "TRANSFER_NOTE")
    private String transferNote;

    @Column(name = "CREATED_AT", updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (id == null) id = "P-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        createdAt = LocalDateTime.now();
    }
}