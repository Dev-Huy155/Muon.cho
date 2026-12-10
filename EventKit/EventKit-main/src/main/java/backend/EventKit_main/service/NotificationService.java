package backend.EventKit_main.service;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import backend.EventKit_main.dto.notification.NotificationResponse;
import backend.EventKit_main.entity.Notification;
import backend.EventKit_main.entity.User;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.NotificationRepository;
import backend.EventKit_main.repository.UserRepository;

@Service
public class NotificationService {
	private final NotificationRepository notificationRepository;
	private final UserRepository userRepository;
	private final EmailService emailService;

	@Value("${app.mail.notify-enabled:true}")
	private boolean emailEnabled;

	@Value("${app.frontend-url:http://localhost:5173}")
	private String frontendUrl;

	/**
	 * Loai thong bao duoc gui them qua email -> tieu de email. Cac loai khac chi
	 * hien trong app.
	 */
	static final Map<String, String> EMAIL_SUBJECTS = Map.ofEntries(Map.entry("RENTAL_NEW", "Bạn có đơn thuê mới"),
			Map.entry("RENTAL_CONFIRMED", "Đơn thuê đã được xác nhận"),
			Map.entry("RENTAL_REJECTED", "Đơn thuê bị từ chối"), Map.entry("RENTAL_DELIVERED", "Chủ đồ đã giao đồ"),
			Map.entry("RENTAL_RETURNED", "Người thuê báo đã trả đồ"),
			Map.entry("RENTAL_COMPLETED", "Đơn thuê hoàn tất"), Map.entry("RENTAL_CANCELLED", "Đơn thuê bị hủy"),
			Map.entry("RENTAL_EXPIRED", "Đơn thuê đã tự hủy vì quá hạn thanh toán"),
			Map.entry("RENTAL_NO_SHOW", "Đơn thuê bị hủy do không đến nhận đồ"),
			Map.entry("PAYOUT_RELEASED", "Tiền thuê đã được giải ngân"),
			Map.entry("PAYOUT_TRANSFERRED", "Đã chuyển tiền vào tài khoản của bạn"),
			Map.entry("REFUND_CREATED", "Bạn sẽ được hoàn tiền"),
			Map.entry("REFUND_TRANSFERRED", "Đã hoàn tiền cho bạn"),
			Map.entry("DISPUTE_OPENED", "Đơn thuê có báo cáo sự cố"),
			Map.entry("DISPUTE_RESOLVED", "Tranh chấp đã được xử lý"));

	public NotificationService(NotificationRepository notificationRepository, UserRepository userRepository,
			EmailService emailService) {
		this.notificationRepository = notificationRepository;
		this.userRepository = userRepository;
		this.emailService = emailService;
	}

	public void notify(Long userId, String message, String type) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
		Notification n = new Notification();
		n.setUser(user);
		n.setMessage(message);
		n.setType(type);
		n.setIsRead(0);
		notificationRepository.save(n);

		String subject = type == null ? null : EMAIL_SUBJECTS.get(type);
		if (emailEnabled && subject != null) {
			String body = "Xin chào " + (user.getFullName() == null ? "bạn" : user.getFullName()) + ",\n\n" + message
					+ "\n\n" + "Xem chi tiết tại: " + frontendUrl + "\n\n"
					+ "Mượn.Chợ\n(Email tự động, vui lòng không trả lời.)";
			emailService.sendNotification(user.getEmail(), "[Mượn.Chợ] " + subject, body);
		}
	}

	public List<NotificationResponse> getMyNotifications(Long userId) {
		return notificationRepository.findByUser_IdOrderByCreatedAtDesc(userId).stream().map(NotificationResponse::from)
				.collect(Collectors.toList());
	}

	public void markAsRead(Long userId, Long notificationId) {
		Notification n = notificationRepository.findById(notificationId)
				.orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông báo"));
		if (!n.getUser().getId().equals(userId))
			throw new ResourceNotFoundException("Không tìm thấy thông báo");
		n.setIsRead(1);
		notificationRepository.save(n);
	}

	public void markAllAsRead(Long userId) {
		List<Notification> list = notificationRepository.findByUser_IdOrderByCreatedAtDesc(userId);
		list.forEach(n -> n.setIsRead(1));
		notificationRepository.saveAll(list);
	}
}
