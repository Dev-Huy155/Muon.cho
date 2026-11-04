package backend.EventKit_main.repository;

import backend.EventKit_main.entity.Dispute;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface DisputeRepository extends JpaRepository<Dispute, String> {
    List<Dispute> findAllByOrderByCreatedAtDesc();
}
