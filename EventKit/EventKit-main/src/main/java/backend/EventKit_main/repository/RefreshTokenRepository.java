package backend.EventKit_main.repository;

import backend.EventKit_main.entity.RefreshToken;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long> {
    Optional<RefreshToken> findByTokenHashAndRevoked(String tokenHash, Integer revoked);
}
