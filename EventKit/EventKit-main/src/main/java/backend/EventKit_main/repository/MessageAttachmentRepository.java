package backend.EventKit_main.repository;

import backend.EventKit_main.entity.MessageAttachment;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface MessageAttachmentRepository extends JpaRepository<MessageAttachment, String> {
    List<MessageAttachment> findByMessage_IdOrderByCreatedAtAsc(Long messageId);
    List<MessageAttachment> findByMessage_IdInOrderByCreatedAtAsc(Collection<Long> messageIds);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<MessageAttachment> findByIdAndConversation_IdAndUploader_IdAndMessageIsNull(
            String id, Long conversationId, Long uploaderId);

    Optional<MessageAttachment> findByIdAndMessage_IdAndConversation_Id(
            String id, Long messageId, Long conversationId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT attachment FROM MessageAttachment attachment WHERE attachment.id IN :ids")
    List<MessageAttachment> findAllByIdForUpdate(@Param("ids") List<String> ids);

    List<MessageAttachment> findByMessageIsNullAndCreatedAtBefore(LocalDateTime cutoff);
}
