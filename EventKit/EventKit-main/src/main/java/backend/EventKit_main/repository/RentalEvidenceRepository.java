package backend.EventKit_main.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import backend.EventKit_main.entity.RentalEvidence;

public interface RentalEvidenceRepository extends JpaRepository<RentalEvidence, Long> {
	List<RentalEvidence> findByRentalIdOrderByCreatedAtAsc(String rentalId);
}
