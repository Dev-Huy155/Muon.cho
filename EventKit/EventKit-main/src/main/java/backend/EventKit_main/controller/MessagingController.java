package backend.EventKit_main.controller;

import backend.EventKit_main.dto.messaging.ConversationResponse;
import backend.EventKit_main.dto.messaging.MessageRequest;
import backend.EventKit_main.dto.messaging.MessageResponse;
import backend.EventKit_main.dto.messaging.StartConversationRequest;
import backend.EventKit_main.security.CurrentUser;
import backend.EventKit_main.service.MessagingService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/conversations")
public class MessagingController {

    private final MessagingService messagingService;
    private final CurrentUser currentUser;

    public MessagingController(MessagingService messagingService, CurrentUser currentUser) {
        this.messagingService = messagingService;
        this.currentUser = currentUser;
    }

    /** Renter bam "Nhan tin voi chu do" o trang chi tiet san pham. */
    @PostMapping
    public ResponseEntity<ConversationResponse> start(@RequestBody StartConversationRequest req) {
        return ResponseEntity.ok(messagingService.startConversation(currentUser.getUserId(), req.getItemId()));
    }

    @GetMapping("/mine")
    public ResponseEntity<List<ConversationResponse>> mine() {
        return ResponseEntity.ok(messagingService.myConversations(currentUser.getUserId()));
    }

    @GetMapping("/{id}/messages")
    public ResponseEntity<List<MessageResponse>> history(@PathVariable Long id) {
        return ResponseEntity.ok(messagingService.history(currentUser.getUserId(), id));
    }

    @PostMapping("/{id}/messages")
    public ResponseEntity<MessageResponse> send(@PathVariable Long id, @Valid @RequestBody MessageRequest req) {
        return ResponseEntity.ok(messagingService.send(currentUser.getUserId(), id, req.getContent()));
    }
}
