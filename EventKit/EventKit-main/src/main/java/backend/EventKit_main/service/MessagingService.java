package backend.EventKit_main.service;

import backend.EventKit_main.dto.messaging.ConversationResponse;
import backend.EventKit_main.dto.messaging.MessageResponse;
import backend.EventKit_main.entity.Conversation;
import backend.EventKit_main.entity.Item;
import backend.EventKit_main.entity.Message;
import backend.EventKit_main.entity.User;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.ConversationRepository;
import backend.EventKit_main.repository.ItemRepository;
import backend.EventKit_main.repository.MessageRepository;
import backend.EventKit_main.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class MessagingService {

    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;
    private final ItemRepository itemRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    public MessagingService(ConversationRepository conversationRepository, MessageRepository messageRepository,
                             ItemRepository itemRepository, UserRepository userRepository,
                             NotificationService notificationService) {
        this.conversationRepository = conversationRepository;
        this.messageRepository = messageRepository;
        this.itemRepository = itemRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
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

    public List<MessageResponse> history(Long userId, Long conversationId) {
        Conversation conv = getAndAssertAccess(conversationId, userId);
        List<Message> msgs = messageRepository.findByConversation_IdOrderByCreatedAtAsc(conv.getId());
        // Danh dau tat ca tin cua nguoi kia la da doc
        msgs.stream().filter(m -> !m.getSender().getId().equals(userId) && m.getIsRead() == 0)
                .forEach(m -> { m.setIsRead(1); messageRepository.save(m); });
        return msgs.stream().map(MessageResponse::from).collect(Collectors.toList());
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

        return MessageResponse.from(saved);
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
        String preview = msgs.isEmpty() ? "" : msgs.get(msgs.size() - 1).getContent();
        long unread = messageRepository.countByConversation_IdAndIsReadAndSender_IdNot(c.getId(), 0, currentUserId);
        return ConversationResponse.from(c, currentUserId, preview, unread);
    }
}
