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
 * Khoan nen tang phai hoan cho nguoi thue. Admin chuyen khoan tay roi danh dau
 * "transferred".
 */
@Entity
@Table(name = "REFUNDS")
@Getter
@Setter
public class Refund {
	@Id
	@Column(name = "REFUND_ID", length = 36)
	private String id;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "RENTAL_ID", nullable = false)
	private Rental rental;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "USER_ID", nullable = false)
	private User user;

	@Column(name = "AMOUNT", nullable = false)
	private Long amount;

	@Column(name = "REASON", nullable = false, length = 200)
	private String reason;

	/** pending | transferred */
	@Column(name = "STATUS", nullable = false, length = 16)
	private String status = "pending";

	@Column(name = "CREATED_AT", updatable = false)
	private LocalDateTime createdAt;

	@Column(name = "TRANSFERRED_AT")
	private LocalDateTime transferredAt;

	@Column(name = "TRANSFER_NOTE", length = 500)
	private String transferNote;

	@PrePersist
	protected void onCreate() {
		if (id == null)
			id = "RF-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
		createdAt = LocalDateTime.now();
	}
}
