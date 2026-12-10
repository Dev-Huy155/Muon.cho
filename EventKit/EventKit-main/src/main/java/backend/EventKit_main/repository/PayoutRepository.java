package backend.EventKit_main.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import backend.EventKit_main.entity.Payout;

public interface PayoutRepository extends JpaRepository<Payout, String> {
	List<Payout> findByOwner_IdOrderByCreatedAtDesc(Long ownerId);

	Optional<Payout> findByRental_Id(String rentalId);

	/**
	 * Da giai ngan trong he thong nhung admin chua chuyen khoan that cho chu do.
	 */
	List<Payout> findByStatusAndTransferredAtIsNullOrderByReleasedAtAsc(String status);
}
