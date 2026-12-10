package backend.EventKit_main.repository;

import backend.EventKit_main.entity.RefreshToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long> {
    Optional<RefreshToken> findByTokenHashAndRevoked(String tokenHash, Integer revoked);

    /** Thu hoi moi phien dang nhap cua 1 nguoi (sau khi doi / dat lai mat khau). */
    @Modifying
    @Query("update RefreshToken r set r.revoked = 1 where r.user.id = :userId and r.revoked = 0")
    int revokeAllForUser(@Param("userId") Long userId);
}
