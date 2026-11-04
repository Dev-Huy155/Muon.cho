package backend.EventKit_main.repository;

import backend.EventKit_main.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);
    boolean existsByEmail(String email);
    Optional<User> findByAuthProviderAndProviderId(String authProvider, String providerId);
    List<User> findAllByOrderByCreatedAtDesc();
}
