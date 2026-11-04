package backend.EventKit_main.service;

import backend.EventKit_main.dto.notification.NotificationResponse;
import backend.EventKit_main.entity.Notification;
import backend.EventKit_main.entity.User;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.NotificationRepository;
import backend.EventKit_main.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class NotificationService {
    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;

    public NotificationService(NotificationRepository notificationRepository, UserRepository userRepository) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
    }

    public void notify(Long userId, String message, String type) {
        User user = userRepository.findById(userId).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
        Notification n = new Notification();
        n.setUser(user); n.setMessage(message); n.setType(type); n.setIsRead(0);
        notificationRepository.save(n);
    }

    public List<NotificationResponse> getMyNotifications(Long userId) {
        return notificationRepository.findByUser_IdOrderByCreatedAtDesc(userId).stream().map(NotificationResponse::from).collect(Collectors.toList());
    }

    public void markAsRead(Long userId, Long notificationId) {
        Notification n = notificationRepository.findById(notificationId).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông báo"));
        if (!n.getUser().getId().equals(userId)) throw new ResourceNotFoundException("Không tìm thấy thông báo");
        n.setIsRead(1);
        notificationRepository.save(n);
    }

    public void markAllAsRead(Long userId) {
        List<Notification> list = notificationRepository.findByUser_IdOrderByCreatedAtDesc(userId);
        list.forEach(n -> n.setIsRead(1));
        notificationRepository.saveAll(list);
    }
}
