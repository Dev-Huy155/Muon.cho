package backend.EventKit_main.repository;

import backend.EventKit_main.entity.KycApplication;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface KycApplicationRepository extends JpaRepository<KycApplication, Long> {
    Optional<KycApplication> findTopByUser_IdOrderBySubmittedAtDesc(Long userId);
    List<KycApplication> findAllByOrderBySubmittedAtDesc();
}
