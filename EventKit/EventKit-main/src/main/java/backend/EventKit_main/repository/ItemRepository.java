package backend.EventKit_main.repository;

import backend.EventKit_main.entity.Item;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ItemRepository extends JpaRepository<Item, Long> {
    List<Item> findByOwner_IdOrderByCreatedAtDesc(Long ownerId);
    List<Item> findByStatusOrderByCreatedAtDesc(String status);
    List<Item> findAllByOrderByCreatedAtDesc();
}
