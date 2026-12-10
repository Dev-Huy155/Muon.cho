package backend.EventKit_main.entity;

import java.time.LocalDateTime;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

/**
 * Giao dich vi Muon.Cho.
 * credit  = tien hoan (coc, huy don) cong vao vi, status luon "done".
 * withdraw = nguoi thue rut ve ngan hang: pending (cho admin chuyen) -> done | rejected (tra lai vi).
 * So du = tong credit done - tong withdraw (pending + done).
 */
@Entity
@Table(name = "WALLET_TXNS")
@Getter
@Setter
public class WalletTxn {
    public static final String CREDIT = "credit";
    public static final String WITHDRAW = "withdraw";

    @Id
    @Column(name = "TXN_ID", length = 36)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "USER_ID", nullable = false)
    private User user;

    @Column(name = "TYPE", nullable = false, length = 16)
    private String type;

    @Column(name = "AMOUNT", nullable = false)
    private Long amount;

    /** done | pending | rejected */
    @Column(name = "STATUS", nullable = false, length = 16)
    private String status;

    @Column(name = "RENTAL_ID", length = 36)
    private String rentalId;

    @Column(name = "REFUND_ID", length = 36)
    private String refundId;

    /** Khoan giai ngan cho chu do (tien thue + khau tru coc) */
    @Column(name = "PAYOUT_ID", length = 36)
    private String payoutId;

    @Column(name = "NOTE", length = 300)
    private String note;

    // Tai khoan nhan (chup lai luc rut, doi tai khoan sau khong anh huong yeu cau cu)
    @Column(name = "BANK_BIN", length = 10)
    private String bankBin;
    @Column(name = "BANK_NAME", length = 100)
    private String bankName;
    @Column(name = "ACCOUNT_NO", length = 30)
    private String accountNo;
    @Column(name = "ACCOUNT_NAME", length = 60)
    private String accountName;

    @Column(name = "TRANSFER_NOTE", length = 500)
    private String transferNote;

    /** 1 = admin duyet mo phong (khong chuyen tien that) */
    @Column(name = "SIMULATED", nullable = false)
    private Integer simulated = 0;

    @Column(name = "CREATED_AT", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "PROCESSED_AT")
    private LocalDateTime processedAt;

    @PrePersist
    protected void onCreate() {
        if (id == null) id = (WITHDRAW.equals(type) ? "W-" : "C-") + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        if (createdAt == null) createdAt = LocalDateTime.now();
    }
}
