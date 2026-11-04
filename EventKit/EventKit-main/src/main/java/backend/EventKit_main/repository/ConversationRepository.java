package backend.EventKit_main.repository;

import backend.EventKit_main.entity.Conversation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface ConversationRepository extends JpaRepository<Conversation, Long> {

    Optional<Conversation> findByItem_IdAndRenter_IdAndOwner_Id(Long itemId, Long renterId, Long ownerId);

    @Query("SELECT c FROM Conversation c WHERE c.renter.id = :userId OR c.owner.id = :userId ORDER BY c.lastMessageAt DESC")
    List<Conversation> findAllForUser(@Param("userId") Long userId);
}
