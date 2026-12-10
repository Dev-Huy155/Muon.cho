package backend.EventKit_main.entity;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

/**
 * Mot lan thanh toan chuyen khoan QR (SePay) cho 1 don thue. Chi dung cho DEMO.
 */
@Entity
@Table(name = "sepay_payments")
@Getter
@Setter
public class SepayPayment {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	/** Ma thanh toan, khach ghi vao noi dung chuyen khoan. Vd: MUON48201937 */
	@Column(name = "payment_code", nullable = false, unique = true, length = 32)
	private String paymentCode;

	/**
	 * Ma doi tuong duoc thanh toan: RENTAL_ID cua don thue, hoac EXCHANGE_ID cua
	 * giao dich trao doi (xem refType). Ten cot giu "rental_id" de khong phai doi
	 * bang cu.
	 */
	@Column(name = "rental_id", nullable = false, length = 36)
	private String rentalId;

	/** RENTAL = thanh toan don thue | EXCHANGE = nop coc giao dich trao doi */
	@Column(name = "ref_type", nullable = false, length = 16)
	private String refType = "RENTAL";

	/**
	 * Nguoi tra tien (bat buoc voi EXCHANGE: webhook SePay khong biet ai dang dang
	 * nhap)
	 */
	@Column(name = "user_id")
	private Long userId;

	/** So tien can thanh toan (VND) */
	@Column(nullable = false)
	private Long amount;

	/** PENDING | PAID */
	@Column(nullable = false, length = 16)
	private String status = "PENDING";

	/** id giao dich phia SePay (chong xu ly trung) */
	@Column(name = "sepay_txn_id", unique = true)
	private Long sepayTxnId;

	@Column(name = "bank_reference", length = 64)
	private String bankReference;

	@Column(name = "paid_amount")
	private Long paidAmount;

	@Column(name = "created_at", nullable = false)
	private LocalDateTime createdAt = LocalDateTime.now();

	@Column(name = "expires_at", nullable = false)
	private LocalDateTime expiresAt;

	@Column(name = "paid_at")
	private LocalDateTime paidAt;
}