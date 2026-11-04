package backend.EventKit_main.repository;

import backend.EventKit_main.entity.OwnerProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface OwnerProfileRepository extends JpaRepository<OwnerProfile, Long> {
    Optional<OwnerProfile> findByUser_Id(Long userId);
}
