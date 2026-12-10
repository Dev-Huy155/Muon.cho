package backend.EventKit_main.repository;

import backend.EventKit_main.entity.OtpCode;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface OtpCodeRepository extends JpaRepository<OtpCode, Long> {
    Optional<OtpCode> findTopByEmailAndPurposeAndUsedOrderByCreatedAtDesc(String email, String purpose, Integer used);

    /** Ma gui gan nhat (de chan bam "Gui lai" lien tuc). */
    Optional<OtpCode> findTopByEmailAndPurposeOrderByCreatedAtDesc(String email, String purpose);

    /** Cac ma cu chua dung - vo hieu hoa khi gui ma moi. */
    List<OtpCode> findByEmailAndPurposeAndUsed(String email, String purpose, Integer used);

    /** So ma da gui cho 1 email tu moc thoi gian (gioi han so lan gui moi gio). */
    long countByEmailAndCreatedAtAfter(String email, LocalDateTime after);
}
