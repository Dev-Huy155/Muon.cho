package backend.EventKit_main.entity;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

/** Anh bang chung tinh trang do khi giao (chu do) va khi tra (nguoi thue). */
@Entity
@Table(name = "RENTAL_EVIDENCE")
@Getter
@Setter
public class RentalEvidence {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "EVIDENCE_ID")
	private Long id;

	@Column(name = "RENTAL_ID", nullable = false, length = 36)
	private String rentalId;

	@Column(name = "USER_ID", nullable = false)
	private Long userId;

	/** delivered | returned */
	@Column(name = "STEP", nullable = false, length = 20)
	private String step;

	/** Cac duong dan anh, cach nhau boi xuong dong */
	@Column(name = "URLS", nullable = false, length = 2000)
	private String urls;

	@Column(name = "NOTE", length = 500)
	private String note;

	@Column(name = "CREATED_AT", updatable = false)
	private LocalDateTime createdAt;

	@PrePersist
	protected void onCreate() {
		createdAt = LocalDateTime.now();
	}
}
