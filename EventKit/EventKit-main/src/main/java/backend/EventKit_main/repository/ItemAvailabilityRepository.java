package backend.EventKit_main.repository;

import backend.EventKit_main.entity.ItemAvailability;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;

public interface ItemAvailabilityRepository extends JpaRepository<ItemAvailability, Long> {
    List<ItemAvailability> findByItem_IdAndAvailDateBetween(Long itemId, LocalDate start, LocalDate end);
    List<ItemAvailability> findByItem_IdAndAvailDateBetweenAndIsBooked(Long itemId, LocalDate start, LocalDate end, Integer isBooked);
}
