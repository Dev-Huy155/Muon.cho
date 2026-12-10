package backend.EventKit_main.service;

import backend.EventKit_main.dto.UserResponse;
import backend.EventKit_main.dto.dispute.DisputeResponse;
import backend.EventKit_main.dto.item.ItemResponse;
import backend.EventKit_main.dto.kyc.KycResponse;
import backend.EventKit_main.dto.rental.RentalResponse;
import backend.EventKit_main.entity.*;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class AdminService {

    private final UserRepository userRepository;
    private final ItemRepository itemRepository;
    private final RentalRepository rentalRepository;
    private final KycApplicationRepository kycRepository;
    private final DisputeRepository disputeRepository;
    private final OwnerProfileRepository ownerProfileRepository;
    private final RentalService rentalService;
    private final NotificationService notificationService;

    public AdminService(UserRepository userRepository, ItemRepository itemRepository,
                         RentalRepository rentalRepository, KycApplicationRepository kycRepository,
                         DisputeRepository disputeRepository, OwnerProfileRepository ownerProfileRepository,
                         RentalService rentalService, NotificationService notificationService) {
        this.userRepository = userRepository;
        this.itemRepository = itemRepository;
        this.rentalRepository = rentalRepository;
        this.kycRepository = kycRepository;
        this.disputeRepository = disputeRepository;
        this.ownerProfileRepository = ownerProfileRepository;
        this.rentalService = rentalService;
        this.notificationService = notificationService;
    }

    public List<UserResponse> users() {
        return userRepository.findAllByOrderByCreatedAtDesc().stream().map(UserResponse::from).collect(Collectors.toList());
    }

    @Transactional
    public UserResponse toggleLock(Long userId) {
        User u = userRepository.findById(userId).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
        if (u.isAdminFlag()) throw new BadRequestException("Không thể khóa tài khoản Admin");
        u.setIsLocked(u.isLockedFlag() ? 0 : 1);
        return UserResponse.from(userRepository.save(u));
    }

    public List<ItemResponse> items() {
        return itemRepository.findAllByOrderByCreatedAtDesc().stream().map(ItemResponse::from).collect(Collectors.toList());
    }

    @Transactional
    public ItemResponse approveItem(Long itemId) {
        Item i = itemRepository.findById(itemId).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm"));
        i.setStatus("active"); i.setAdminRejectReason(null);
        itemRepository.save(i);
        notificationService.notify(i.getOwner().getId(), "Admin đã duyệt sản phẩm \"" + i.getTitle() + "\"", "ITEM_APPROVED");
        return ItemResponse.from(i);
    }

    @Transactional
    public ItemResponse rejectItem(Long itemId, String reason) {
        Item i = itemRepository.findById(itemId).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm"));
        i.setStatus("rejected"); i.setAdminRejectReason(reason);
        itemRepository.save(i);
        notificationService.notify(i.getOwner().getId(), "Sản phẩm \"" + i.getTitle() + "\" bị từ chối: " + reason, "ITEM_REJECTED");
        return ItemResponse.from(i);
    }

    public List<KycResponse> kycApplications() {
        return kycRepository.findAllByOrderBySubmittedAtDesc().stream().map(KycResponse::from).collect(Collectors.toList());
    }

    @Transactional
    public KycResponse decideKyc(Long userId, String status, String reason) {
        if (!"verified".equals(status) && !"rejected".equals(status)) throw new BadRequestException("Trạng thái KYC không hợp lệ");
        KycApplication app = kycRepository.findTopByUser_IdOrderBySubmittedAtDesc(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ KYC"));
        User user = app.getUser();

        app.setStatus(status); app.setRejectedReason("rejected".equals(status) ? reason : null);
        kycRepository.save(app);

        user.setKycStatus(status); user.setKycRejectedReason("rejected".equals(status) ? reason : null);
        userRepository.save(user);

        if ("verified".equals(status)) {
            ownerProfileRepository.findByUser_Id(userId).ifPresent(p -> { p.setVerifiedAt(LocalDateTime.now()); ownerProfileRepository.save(p); });
            // Ban nhap soan trong luc cho KYC -> dua vao hang cho duyet san pham
            itemRepository.findByOwner_IdAndStatus(userId, "draft").forEach(it -> { it.setStatus("pending_review"); itemRepository.save(it); });
            notificationService.notify(userId, "Hồ sơ KYC của bạn đã được duyệt. Bạn có thể đăng sản phẩm!", "KYC_VERIFIED");
        } else {
            notificationService.notify(userId, "Hồ sơ KYC bị từ chối: " + reason, "KYC_REJECTED");
        }
        return KycResponse.from(app);
    }

    public List<RentalResponse> rentals() {
        return rentalRepository.findAllByOrderByCreatedAtDesc().stream().map(RentalResponse::from).collect(Collectors.toList());
    }

    public List<DisputeResponse> disputes() {
        return disputeRepository.findAllByOrderByCreatedAtDesc().stream().map(DisputeResponse::from).collect(Collectors.toList());
    }

    @Transactional
    public DisputeResponse resolveDispute(String disputeId, Integer renterRefundPct, String resolution) {
        if (renterRefundPct == null || renterRefundPct < 0 || renterRefundPct > 100) throw new BadRequestException("Tỷ lệ hoàn cọc phải từ 0 đến 100");
        Dispute d = disputeRepository.findById(disputeId).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tranh chấp"));
        if (!"open".equals(d.getStatus())) throw new BadRequestException("Tranh chấp này đã được xử lý");

        d.setStatus("resolved"); d.setRenterRefundPct(renterRefundPct); d.setOwnerKeepPct(100 - renterRefundPct);
        d.setResolution(resolution); d.setResolvedAt(LocalDateTime.now());
        disputeRepository.save(d);

        Rental rental = d.getRental();
        rentalService.settleAfterDispute(rental, renterRefundPct);

        notificationService.notify(rental.getRenter().getId(), "Tranh chấp đơn " + rental.getId() + " đã xử lý: hoàn " + renterRefundPct + "% tiền cọc", "DISPUTE_RESOLVED");
        notificationService.notify(rental.getItem().getOwner().getId(), "Tranh chấp đơn " + rental.getId() + " đã xử lý: bạn giữ " + (100 - renterRefundPct) + "% tiền cọc", "DISPUTE_RESOLVED");
        return DisputeResponse.from(d);
    }
}
