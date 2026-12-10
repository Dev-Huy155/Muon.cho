package backend.EventKit_main.controller;

import backend.EventKit_main.dto.messaging.ConversationResponse;
import backend.EventKit_main.dto.messaging.PendingAttachmentResponse;
import backend.EventKit_main.dto.messaging.MessageRequest;
import backend.EventKit_main.dto.messaging.MessageResponse;
import backend.EventKit_main.dto.messaging.SendMessageWithAttachmentsRequest;
import backend.EventKit_main.dto.messaging.StartConversationRequest;
import backend.EventKit_main.security.CurrentUser;
import backend.EventKit_main.service.MessagingService;
import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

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

    @PostMapping("/{id}/messages/with-attachments")
    public ResponseEntity<MessageResponse> sendWithAttachments(
            @PathVariable Long id, @Valid @RequestBody SendMessageWithAttachmentsRequest req) {
        return ResponseEntity.ok(messagingService.sendWithAttachments(currentUser.getUserId(), id, req));
    }

    @PostMapping("/{id}/attachments")
    public ResponseEntity<PendingAttachmentResponse> uploadAttachment(
            @PathVariable Long id, @RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(messagingService.uploadAttachment(currentUser.getUserId(), id, file));
    }

    @DeleteMapping("/{id}/attachments/{attachmentId}")
    public ResponseEntity<Void> deletePendingAttachment(
            @PathVariable Long id, @PathVariable String attachmentId) {
        messagingService.deletePendingAttachment(currentUser.getUserId(), id, attachmentId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{conversationId}/messages/{messageId}/attachments/{attachmentId}")
    public ResponseEntity<Resource> attachment(
            @PathVariable Long conversationId,
            @PathVariable Long messageId,
            @PathVariable String attachmentId) {
        MessagingService.AttachmentDownload download = messagingService.loadAttachment(
                currentUser.getUserId(), conversationId, messageId, attachmentId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(download.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
                .header("X-Content-Type-Options", "nosniff")
                .body(download.resource());
    }
}
