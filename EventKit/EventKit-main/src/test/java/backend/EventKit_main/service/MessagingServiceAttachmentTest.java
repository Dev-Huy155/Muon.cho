package backend.EventKit_main.service;

import backend.EventKit_main.entity.Conversation;
import backend.EventKit_main.entity.User;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.ConversationRepository;
import backend.EventKit_main.repository.ItemRepository;
import backend.EventKit_main.repository.MessageAttachmentRepository;
import backend.EventKit_main.repository.MessageRepository;
import backend.EventKit_main.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MessagingServiceAttachmentTest {
    @Mock
    private ConversationRepository conversationRepository;
    @Mock
    private MessageRepository messageRepository;
    @Mock
    private MessageAttachmentRepository attachmentRepository;
    @Mock
    private ItemRepository itemRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private NotificationService notificationService;
    @Mock
    private FileStorageService fileStorageService;

    private MessagingService messagingService;
    private Conversation conversation;

    @BeforeEach
    void setUp() {
        messagingService = new MessagingService(
                conversationRepository,
                messageRepository,
                attachmentRepository,
                itemRepository,
                userRepository,
                notificationService,
                fileStorageService);

        User renter = new User();
        renter.setId(11L);
        User owner = new User();
        owner.setId(22L);
        conversation = new Conversation();
        conversation.setId(99L);
        conversation.setRenter(renter);
        conversation.setOwner(owner);
    }

    @Test
    void deniesImageAccessToUsersOutsideTheConversation() {
        when(conversationRepository.findById(99L)).thenReturn(Optional.of(conversation));

        assertThrows(
                ResourceNotFoundException.class,
                () -> messagingService.loadAttachment(33L, 99L, 44L, "attachment-id"));

        verifyNoInteractions(attachmentRepository, fileStorageService);
    }
}
