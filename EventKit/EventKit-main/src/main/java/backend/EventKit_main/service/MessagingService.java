package backend.EventKit_main.service;

import backend.EventKit_main.dto.messaging.ConversationResponse;
import backend.EventKit_main.dto.messaging.AttachmentResponse;
import backend.EventKit_main.dto.messaging.MessageResponse;
import backend.EventKit_main.dto.messaging.PendingAttachmentResponse;
import backend.EventKit_main.dto.messaging.SendMessageWithAttachmentsRequest;
import backend.EventKit_main.entity.Conversation;
import backend.EventKit_main.entity.Item;
import backend.EventKit_main.entity.Message;
import backend.EventKit_main.entity.MessageAttachment;
import backend.EventKit_main.entity.User;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.ConversationRepository;
import backend.EventKit_main.repository.ItemRepository;
import backend.EventKit_main.repository.MessageAttachmentRepository;
import backend.EventKit_main.repository.MessageRepository;
import backend.EventKit_main.repository.UserRepository;
import org.springframework.core.io.Resource;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.web.multipart.MultipartFile;

@Service
public class MessagingService {

    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;
    private final MessageAttachmentRepository attachmentRepository;
    private final ItemRepository itemRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final FileStorageService fileStorageService;

    public MessagingService(ConversationRepository conversationRepository, MessageRepository messageRepository,
                             MessageAttachmentRepository attachmentRepository,
                             ItemRepository itemRepository, UserRepository userRepository,
                             NotificationService notificationService, FileStorageService fileStorageService) {
        this.conversationRepository = conversationRepository;
        this.messageRepository = messageRepository;
        this.attachmentRepository = attachmentRepository;
        this.itemRepository = itemRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
        this.fileStorageService = fileStorageService;
    }

    /** Renter bam "Nhan tin voi chu do" o trang chi tiet san pham -> tao hoi thoai (hoac lay lai cai da co). */
    @Transactional
    public ConversationResponse startConversation(Long renterId, Long itemId) {
        Item item = itemRepository.findById(itemId).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm"));
        if (item.getOwner().getId().equals(renterId)) {
            throw new BadRequestException("Bạn không thể tự nhắn tin với chính mình");
        }
        User renter = userRepository.findById(renterId).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));

        Conversation conv = conversationRepository
                .findByItem_IdAndRenter_IdAndOwner_Id(itemId, renterId, item.getOwner().getId())
                .orElseGet(() -> {
                    Conversation c = new Conversation();
                    c.setItem(item); c.setRenter(renter); c.setOwner(item.getOwner());
                    return conversationRepository.save(c);
                });
        return toResponse(conv, renterId);
    }

    public List<ConversationResponse> myConversations(Long userId) {
        return conversationRepository.findAllForUser(userId).stream()
                .map(c -> toResponse(c, userId)).collect(Collectors.toList());
    }

    @Transactional
    public List<MessageResponse> history(Long userId, Long conversationId) {
        Conversation conv = getAndAssertAccess(conversationId, userId);
        List<Message> msgs = messageRepository.findByConversation_IdOrderByCreatedAtAsc(conv.getId());
        // Danh dau tat ca tin cua nguoi kia la da doc
        msgs.stream().filter(m -> !m.getSender().getId().equals(userId) && m.getIsRead() == 0)
                .forEach(m -> { m.setIsRead(1); messageRepository.save(m); });
        return toMessageResponses(msgs);
    }

    @Transactional
    public MessageResponse send(Long senderId, Long conversationId, String content) {
        if (content == null || content.isBlank()) throw new BadRequestException("Nội dung tin nhắn không được để trống");
        Conversation conv = getAndAssertAccess(conversationId, senderId);
        User sender = userRepository.findById(senderId).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));

        Message m = new Message();
        m.setConversation(conv); m.setSender(sender); m.setContent(content.trim()); m.setIsRead(0);
        Message saved = messageRepository.save(m);

        conv.setLastMessageAt(LocalDateTime.now());
        conversationRepository.save(conv);

        Long receiverId = conv.getRenter().getId().equals(senderId) ? conv.getOwner().getId() : conv.getRenter().getId();
        notificationService.notify(receiverId, sender.getFullName() + " đã gửi tin nhắn mới", "MESSAGE_NEW");

        return toMessageResponse(saved);
    }

    @Transactional
    public PendingAttachmentResponse uploadAttachment(Long uploaderId, Long conversationId, MultipartFile file) {
        Conversation conversation = getAndAssertAccess(conversationId, uploaderId);
        User uploader = userRepository.findById(uploaderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
        cleanupExpiredPendingAttachments();

        FileStorageService.StoredPrivateImage stored = fileStorageService.storePrivateImage(file);
        MessageAttachment attachment = new MessageAttachment();
        attachment.setId(UUID.randomUUID().toString());
        attachment.setConversation(conversation);
        attachment.setUploader(uploader);
        attachment.setStorageKey(stored.key());
        attachment.setContentType(stored.contentType());
        attachment.setSizeBytes(stored.size());
        try {
            return PendingAttachmentResponse.from(attachmentRepository.save(attachment));
        } catch (DataAccessException e) {
            try {
                fileStorageService.deletePrivateImage(stored.key());
            } catch (IllegalStateException cleanupFailure) {
                e.addSuppressed(cleanupFailure);
            }
            throw e;
        }
    }

    @Transactional
    public MessageResponse sendWithAttachments(Long senderId, Long conversationId,
                                                SendMessageWithAttachmentsRequest request) {
        List<String> attachmentIds = request.getAttachmentIds() == null
                ? List.of()
                : request.getAttachmentIds();
        String content = request.getContent();
        if ((content == null || content.isBlank()) && attachmentIds.isEmpty()) {
            throw new BadRequestException("Nội dung tin nhắn không được để trống");
        }
        if (attachmentIds.size() > 5) {
            throw new BadRequestException("Mỗi tin nhắn chỉ được gửi tối đa 5 ảnh");
        }
        if (attachmentIds.stream().distinct().count() != attachmentIds.size()) {
            throw new BadRequestException("Danh sách ảnh không hợp lệ");
        }

        Conversation conversation = getAndAssertAccess(conversationId, senderId);
        User sender = userRepository.findById(senderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));

        List<MessageAttachment> attachments = new ArrayList<>();
        if (!attachmentIds.isEmpty()) {
            Map<String, MessageAttachment> byId = new HashMap<>();
            attachmentRepository.findAllByIdForUpdate(attachmentIds)
                    .forEach(attachment -> byId.put(attachment.getId(), attachment));
            if (byId.size() != attachmentIds.size()) {
                throw new ResourceNotFoundException("Không tìm thấy ảnh đính kèm");
            }
            for (String id : attachmentIds) {
                MessageAttachment attachment = byId.get(id);
                boolean ownedPendingAttachment = attachment.getMessage() == null
                        && attachment.getConversation().getId().equals(conversationId)
                        && attachment.getUploader().getId().equals(senderId);
                if (!ownedPendingAttachment) {
                    throw new ResourceNotFoundException("Không tìm thấy ảnh đính kèm");
                }
                attachments.add(attachment);
            }
        }

        Message message = new Message();
        message.setConversation(conversation);
        message.setSender(sender);
        message.setContent(content == null || content.isBlank() ? " " : content.trim());
        message.setIsRead(0);
        Message saved = messageRepository.save(message);

        for (MessageAttachment attachment : attachments) {
            attachment.setMessage(saved);
            attachmentRepository.save(attachment);
        }

        conversation.setLastMessageAt(LocalDateTime.now());
        conversationRepository.save(conversation);

        Long receiverId = conversation.getRenter().getId().equals(senderId)
                ? conversation.getOwner().getId()
                : conversation.getRenter().getId();
        notificationService.notify(receiverId, sender.getFullName() + " đã gửi tin nhắn mới", "MESSAGE_NEW");

        return toMessageResponse(saved);
    }

    @Transactional
    public void deletePendingAttachment(Long uploaderId, Long conversationId, String attachmentId) {
        getAndAssertAccess(conversationId, uploaderId);
        MessageAttachment attachment = attachmentRepository
                .findByIdAndConversation_IdAndUploader_IdAndMessageIsNull(
                        attachmentId, conversationId, uploaderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy ảnh đính kèm"));
        fileStorageService.deletePrivateImage(attachment.getStorageKey());
        attachmentRepository.delete(attachment);
    }

    @Transactional(readOnly = true)
    public AttachmentDownload loadAttachment(Long userId, Long conversationId, Long messageId, String attachmentId) {
        getAndAssertAccess(conversationId, userId);
        MessageAttachment attachment = attachmentRepository
                .findByIdAndMessage_IdAndConversation_Id(attachmentId, messageId, conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy ảnh đính kèm"));
        return new AttachmentDownload(
                fileStorageService.loadPrivateImage(attachment.getStorageKey()),
                attachment.getContentType());
    }

    private MessageResponse toMessageResponse(Message message) {
        return toMessageResponses(List.of(message)).get(0);
    }

    private List<MessageResponse> toMessageResponses(List<Message> messages) {
        List<MessageResponse> responses = messages.stream()
                .map(MessageResponse::from)
                .collect(Collectors.toList());
        if (messages.isEmpty()) return responses;

        Map<Long, List<AttachmentResponse>> attachmentsByMessage = new HashMap<>();
        for (int start = 0; start < messages.size(); start += 500) {
            List<Long> messageIds = messages.subList(start, Math.min(start + 500, messages.size()))
                    .stream()
                    .map(Message::getId)
                    .collect(Collectors.toList());
            attachmentRepository.findByMessage_IdInOrderByCreatedAtAsc(messageIds)
                    .forEach(attachment -> attachmentsByMessage
                            .computeIfAbsent(attachment.getMessage().getId(), ignored -> new ArrayList<>())
                            .add(AttachmentResponse.from(attachment)));
        }

        for (MessageResponse response : responses) {
            List<AttachmentResponse> attachments = attachmentsByMessage.get(response.getId());
            if (attachments != null) response.setAttachments(attachments);
        }
        return responses;
    }

    private void cleanupExpiredPendingAttachments() {
        List<MessageAttachment> expired = attachmentRepository
                .findByMessageIsNullAndCreatedAtBefore(LocalDateTime.now().minusHours(24));
        for (MessageAttachment attachment : expired) {
            fileStorageService.deletePrivateImage(attachment.getStorageKey());
        }
        attachmentRepository.deleteAll(expired);
    }

    private Conversation getAndAssertAccess(Long conversationId, Long userId) {
        Conversation conv = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hội thoại"));
        boolean related = conv.getRenter().getId().equals(userId) || conv.getOwner().getId().equals(userId);
        if (!related) throw new ResourceNotFoundException("Không tìm thấy hội thoại");
        return conv;
    }

    private ConversationResponse toResponse(Conversation c, Long currentUserId) {
        List<Message> msgs = messageRepository.findByConversation_IdOrderByCreatedAtAsc(c.getId());
        String preview = "";
        if (!msgs.isEmpty()) {
            Message lastMessage = msgs.get(msgs.size() - 1);
            preview = lastMessage.getContent();
            if (preview == null || preview.isBlank()) {
                boolean hasAttachments = !attachmentRepository
                        .findByMessage_IdOrderByCreatedAtAsc(lastMessage.getId()).isEmpty();
                if (hasAttachments) preview = "📷 Đã gửi một hình ảnh";
            }
        }
        long unread = messageRepository.countByConversation_IdAndIsReadAndSender_IdNot(c.getId(), 0, currentUserId);
        return ConversationResponse.from(c, currentUserId, preview, unread);
    }

    public record AttachmentDownload(Resource resource, String contentType) {}
}
