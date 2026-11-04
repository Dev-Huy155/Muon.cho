package backend.EventKit_main.repository;

import backend.EventKit_main.entity.ItemTag;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ItemTagRepository extends JpaRepository<ItemTag, Long> {
}
