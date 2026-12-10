package backend.EventKit_main.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import backend.EventKit_main.entity.Refund;

public interface RefundRepository extends JpaRepository<Refund, String> {
	List<Refund> findByStatusOrderByCreatedAtAsc(String status);

	List<Refund> findByUser_IdOrderByCreatedAtDesc(Long userId);

	List<Refund> findByRental_Id(String rentalId);
}
