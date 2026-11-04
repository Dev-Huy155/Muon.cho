package backend.EventKit_main.repository;

import backend.EventKit_main.entity.Review;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ReviewRepository extends JpaRepository<Review, Long> {
    List<Review> findByItem_IdOrderByCreatedAtDesc(Long itemId);
    boolean existsByRental_Id(String rentalId);
}
