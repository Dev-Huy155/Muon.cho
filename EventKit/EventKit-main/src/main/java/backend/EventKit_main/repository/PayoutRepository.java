package backend.EventKit_main.repository;

import backend.EventKit_main.entity.Payout;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface PayoutRepository extends JpaRepository<Payout, String> {
    List<Payout> findByOwner_IdOrderByCreatedAtDesc(Long ownerId);
    Optional<Payout> findByRental_Id(String rentalId);
}
