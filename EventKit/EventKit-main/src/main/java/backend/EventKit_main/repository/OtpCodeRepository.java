package backend.EventKit_main.repository;

import backend.EventKit_main.entity.OtpCode;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface OtpCodeRepository extends JpaRepository<OtpCode, Long> {
    Optional<OtpCode> findTopByEmailAndPurposeAndUsedOrderByCreatedAtDesc(String email, String purpose, Integer used);
}
