package backend.EventKit_main.controller;

import backend.EventKit_main.dto.notification.NotificationResponse;
import backend.EventKit_main.security.CurrentUser;
import backend.EventKit_main.service.NotificationService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
    private final NotificationService notificationService;
    private final CurrentUser currentUser;

    public NotificationController(NotificationService notificationService, CurrentUser currentUser) {
        this.notificationService = notificationService;
        this.currentUser = currentUser;
    }

    @GetMapping("/me")
    public ResponseEntity<List<NotificationResponse>> mine() { return ResponseEntity.ok(notificationService.getMyNotifications(currentUser.getUserId())); }

    @PutMapping("/{id}/read")
    public ResponseEntity<Void> markAsRead(@PathVariable Long id) { notificationService.markAsRead(currentUser.getUserId(), id); return ResponseEntity.noContent().build(); }

    @PutMapping("/read-all")
    public ResponseEntity<Void> markAllAsRead() { notificationService.markAllAsRead(currentUser.getUserId()); return ResponseEntity.noContent().build(); }
}
