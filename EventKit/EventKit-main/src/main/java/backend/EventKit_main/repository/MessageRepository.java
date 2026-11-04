package backend.EventKit_main.repository;

import backend.EventKit_main.entity.Message;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MessageRepository extends JpaRepository<Message, Long> {
    List<Message> findByConversation_IdOrderByCreatedAtAsc(Long conversationId);
    long countByConversation_IdAndIsReadAndSender_IdNot(Long conversationId, Integer isRead, Long senderId);
}
