package backend.EventKit_main.repository;

import java.time.LocalDateTime;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import backend.EventKit_main.entity.SepayPayment;

public interface SepayPaymentRepository extends JpaRepository<SepayPayment, Long> {

	Optional<SepayPayment> findByPaymentCode(String paymentCode);

	boolean existsByPaymentCode(String paymentCode);

	/**
	 * Chuyen PENDING -> PAID trong 1 cau UPDATE (an toan khi webhook den trung /
	 * dong thoi). Tra ve 0 neu: ma khong ton tai, da PAID truoc do, hoac chuyen
	 * thieu tien.
	 */
	@Modifying(clearAutomatically = true)
	@Query("""
			update SepayPayment p
			   set p.status = 'PAID', p.sepayTxnId = :txnId, p.paidAmount = :paid,
			       p.bankReference = :ref, p.paidAt = :now
			 where p.paymentCode = :code
			   and p.status = 'PENDING'
			   and p.amount <= :paid
			""")
	int markPaid(@Param("code") String code, @Param("txnId") Long txnId, @Param("paid") Long paid,
			@Param("ref") String ref, @Param("now") LocalDateTime now);
}