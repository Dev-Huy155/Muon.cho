package backend.EventKit_main.service;

import backend.EventKit_main.dto.rental.RentalRequest;
import backend.EventKit_main.dto.rental.RentalResponse;
import backend.EventKit_main.dto.rental.RentalStatusRequest;
import backend.EventKit_main.entity.*;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Luong Escrow + Thanh toan:
 *  pending_payment --(thanh toan VNPay thanh cong)--> escrow_held
 *  escrow_held --(owner CONFIRM)--> confirmed --(owner DELIVERED)--> item_received
 *  item_received --(renter RECEIVED)--> in_use --(renter RETURNED)--> returned
 *  returned --(owner RELEASE)--> deposit_refunded
 *  pending_payment/escrow_held --(owner REJECT | renter CANCEL)--> cancelled
 */
@Service
public class RentalService {

    private final RentalRepository rentalRepository;
    private final ItemRepository itemRepository;
    private final UserRepository userRepository;
    private final ItemAvailabilityRepository availabilityRepository;
    private final PayoutRepository payoutRepository;
    private final DisputeRepository disputeRepository;
    private final NotificationService notificationService;
    private final VnPayService vnPayService;
    private final SettingsService settingsService;

    public RentalService(RentalRepository rentalRepository, ItemRepository itemRepository,
                          UserRepository userRepository, ItemAvailabilityRepository availabilityRepository,
                          PayoutRepository payoutRepository, DisputeRepository disputeRepository,
                          NotificationService notificationService, VnPayService vnPayService,
                          SettingsService settingsService) {
        this.rentalRepository = rentalRepository;
        this.itemRepository = itemRepository;
        this.userRepository = userRepository;
        this.availabilityRepository = availabilityRepository;
        this.payoutRepository = payoutRepository;
        this.disputeRepository = disputeRepository;
        this.notificationService = notificationService;
        this.vnPayService = vnPayService;
        this.settingsService = settingsService;
    }

    // ---------------------------------------------------------------- CREATE
    @Transactional
    public RentalResponse create(Long renterId, RentalRequest req, String clientIp) {
        if (req.getStartDate() == null || req.getEndDate() == null) throw new BadRequestException("Vui lòng chọn ngày thuê và ngày trả");
        if (req.getEndDate().isBefore(req.getStartDate())) throw new BadRequestException("Ngày trả phải sau hoặc bằng ngày bắt đầu");
        if (req.getStartDate().isBefore(LocalDate.now())) throw new BadRequestException("Ngày bắt đầu không được ở quá khứ");

        Item item = itemRepository.findById(req.getItemId()).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm"));
        if (!"active".equals(item.getStatus())) throw new BadRequestException("Sản phẩm hiện không khả dụng để thuê");
        if (item.getOwner().getId().equals(renterId)) throw new BadRequestException("Bạn không thể tự thuê sản phẩm của chính mình");

        User renter = userRepository.findById(renterId).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));

        boolean overlapped = !availabilityRepository
                .findByItem_IdAndAvailDateBetweenAndIsBooked(item.getId(), req.getStartDate(), req.getEndDate(), 1).isEmpty();
        if (overlapped) throw new BadRequestException("Sản phẩm đã có người đặt trong khoảng ngày này, vui lòng chọn ngày khác");

        int minDays = settingsService.getInt("min_rental_days", 1);
        int days = (int) ChronoUnit.DAYS.between(req.getStartDate(), req.getEndDate()) + 1;
        if (days < minDays) throw new BadRequestException("Số ngày thuê tối thiểu là " + minDays + " ngày");

        double feeRate = settingsService.getDouble("service_fee_rate", 0.05);
        long rentalFee = (long) days * item.getDailyPrice();
        long serviceFee = Math.round(rentalFee * feeRate);
        long deposit = item.getDeposit() != null ? item.getDeposit() : 0L;

        Rental rental = new Rental();
        rental.setItem(item);
        rental.setRenter(renter);
        rental.setStartDate(req.getStartDate());
        rental.setEndDate(req.getEndDate());
        rental.setDays(days);
        rental.setRentalFee(rentalFee);
        rental.setServiceFee(serviceFee);
        rental.setDeposit(deposit);
        rental.setTotalPrice(rentalFee + deposit + serviceFee);
        rental.setPaymentMethod(req.getPaymentMethod());
        rental.setPaymentStatus("pending");
        rental.setEventType(req.getEventType());
        rental.setCity(item.getCity());
        rental.setStatus("pending_payment"); // cho thanh toan xong moi vao escrow_held
        Rental saved = rentalRepository.save(rental);

        markAvailability(item, req.getStartDate(), req.getEndDate(), 1);

        RentalResponse resp = RentalResponse.from(saved);

        if ("vnpay".equalsIgnoreCase(req.getPaymentMethod())) {
            String returnUrl = (req.getReturnUrl() != null && !req.getReturnUrl().isBlank())
                    ? req.getReturnUrl() : "http://localhost:5173/payment-result";
            resp.setPaymentUrl(vnPayService.createPaymentUrl(saved.getId(), saved.getTotalPrice(), clientIp, returnUrl));
        } else {
            // Cac phuong thuc khac (momo/zalopay/atm/bank/intl) chua tich hop cong that trong pham vi do an:
            // coi nhu thanh toan ngay de khong chan luong demo.
            confirmPaymentSuccess(saved.getId());
            resp = RentalResponse.from(getEntityById(saved.getId()));
        }
        return resp;
    }

    /** Duoc goi khi VNPay bao thanh toan thanh cong (return URL hoac IPN). */
    @Transactional
    public void confirmPaymentSuccess(String rentalId) {
        Rental rental = getEntityById(rentalId);
        if (!"pending_payment".equals(rental.getStatus())) return; // da xu ly roi, tranh goi lap

        rental.setPaymentStatus("paid");
        rental.setStatus("escrow_held");
        rentalRepository.save(rental);

        Payout payout = new Payout();
        payout.setOwner(rental.getItem().getOwner());
        payout.setRental(rental);
        payout.setAmount(rental.getRentalFee());
        payout.setStatus("held");
        int delayDays = settingsService.getInt("payout_delay_days", 3);
        payout.setExpectedAt(rental.getEndDate().plusDays(delayDays));
        payoutRepository.save(payout);

        notificationService.notify(rental.getItem().getOwner().getId(),
                "Bạn có đơn thuê mới " + rental.getId() + " cho \"" + rental.getItem().getTitle() + "\"", "RENTAL_NEW");
    }

    @Transactional
    public void confirmPaymentFailed(String rentalId) {
        Rental rental = getEntityById(rentalId);
        if (!"pending_payment".equals(rental.getStatus())) return;
        rental.setPaymentStatus("failed");
        rental.setStatus("cancelled");
        rentalRepository.save(rental);
        markAvailability(rental.getItem(), rental.getStartDate(), rental.getEndDate(), 0);
    }

    // ----------------------------------------------------------------- QUERY
    public List<RentalResponse> getMyRentals(Long renterId) {
        return rentalRepository.findByRenter_IdOrderByCreatedAtDesc(renterId).stream().map(RentalResponse::from).collect(Collectors.toList());
    }

    public List<RentalResponse> getOwnerRentals(Long ownerId) {
        return rentalRepository.findByItemOwnerId(ownerId).stream().map(RentalResponse::from).collect(Collectors.toList());
    }

    public RentalResponse getById(Long userId, String rentalId) {
        Rental r = getEntityById(rentalId);
        boolean related = r.getRenter().getId().equals(userId) || r.getItem().getOwner().getId().equals(userId);
        if (!related) throw new ResourceNotFoundException("Không tìm thấy đơn thuê");
        return RentalResponse.from(r);
    }

    public Rental getEntityById(String rentalId) {
        return rentalRepository.findById(rentalId).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn thuê"));
    }

    // ---------------------------------------------------------- STATUS FLOW
    @Transactional
    public RentalResponse updateStatus(Long userId, String rentalId, RentalStatusRequest req) {
        Rental rental = getEntityById(rentalId);
        String action = req.getAction() == null ? "" : req.getAction().toUpperCase();

        boolean isOwner = rental.getItem().getOwner().getId().equals(userId);
        boolean isRenter = rental.getRenter().getId().equals(userId);
        Long ownerId = rental.getItem().getOwner().getId();
        Long renterId = rental.getRenter().getId();
        String code = rental.getId();

        switch (action) {
            case "CONFIRM":
                require(isOwner, "Chỉ chủ đồ mới được xác nhận đơn thuê");
                requireStatus(rental, "escrow_held");
                rental.setStatus("confirmed");
                notificationService.notify(renterId, "Đơn " + code + " đã được chủ đồ xác nhận", "RENTAL_CONFIRMED");
                break;
            case "REJECT":
                require(isOwner, "Chỉ chủ đồ mới được từ chối đơn thuê");
                requireStatus(rental, "pending_payment", "escrow_held");
                cancelAndRelease(rental);
                notificationService.notify(renterId, "Đơn " + code + " đã bị từ chối, tiền sẽ được hoàn lại", "RENTAL_REJECTED");
                break;
            case "DELIVERED":
                require(isOwner, "Chỉ chủ đồ mới được xác nhận đã giao đồ");
                requireStatus(rental, "confirmed");
                rental.setStatus("item_received");
                notificationService.notify(renterId, "Chủ đồ đã giao đồ cho đơn " + code + ", hãy kiểm tra và xác nhận", "RENTAL_DELIVERED");
                break;
            case "RECEIVED":
                require(isRenter, "Chỉ người thuê mới được xác nhận đã nhận đồ");
                requireStatus(rental, "item_received");
                rental.setStatus("in_use");
                notificationService.notify(ownerId, "Người thuê đã nhận đồ cho đơn " + code, "RENTAL_IN_USE");
                break;
            case "RETURNED":
                require(isRenter, "Chỉ người thuê mới được xác nhận đã trả đồ");
                requireStatus(rental, "in_use");
                rental.setStatus("returned");
                notificationService.notify(ownerId, "Người thuê báo đã trả đồ cho đơn " + code + ", hãy kiểm tra và xác nhận", "RENTAL_RETURNED");
                break;
            case "RELEASE":
                require(isOwner, "Chỉ chủ đồ mới được xác nhận nhận lại đồ");
                requireStatus(rental, "returned");
                rental.setStatus("deposit_refunded");
                rental.setEscrowReleasedAt(LocalDateTime.now());
                releasePayout(rental, rental.getRentalFee());
                notificationService.notify(renterId, "Đơn " + code + " hoàn tất, tiền cọc đã được hoàn lại", "RENTAL_COMPLETED");
                notificationService.notify(ownerId, "Tiền thuê đơn " + code + " đã được giải ngân", "PAYOUT_RELEASED");
                break;
            case "CANCEL":
                require(isRenter, "Chỉ người thuê mới được hủy đơn");
                requireStatus(rental, "pending_payment", "escrow_held", "confirmed");
                cancelAndRelease(rental);
                notificationService.notify(ownerId, "Người thuê đã hủy đơn " + code, "RENTAL_CANCELLED");
                break;
            default:
                throw new BadRequestException("Hành động không hợp lệ: " + req.getAction());
        }
        return RentalResponse.from(rentalRepository.save(rental));
    }

    @Transactional
    public RentalResponse reportDispute(Long userId, String rentalId, String message) {
        Rental rental = getEntityById(rentalId);
        require(rental.getRenter().getId().equals(userId), "Chỉ người thuê mới được báo cáo sự cố");
        requireStatus(rental, "item_received", "in_use", "returned");
        if (message == null || message.isBlank()) throw new BadRequestException("Vui lòng mô tả sự cố");

        rental.setHasDispute(1);
        rental.setIncidentReport(message);
        rental.setStatus("disputed");

        Dispute d = new Dispute();
        d.setRental(rental);
        d.setDescription(message);
        d.setStatus("open");
        d.setDepositAmount(rental.getDeposit());
        disputeRepository.save(d);

        notificationService.notify(rental.getItem().getOwner().getId(),
                "Đơn " + rental.getId() + " có báo cáo sự cố, Admin sẽ xử lý", "DISPUTE_OPENED");
        return RentalResponse.from(rentalRepository.save(rental));
    }

    // -------------------------------------------------------------- HELPERS
    private void cancelAndRelease(Rental rental) {
        rental.setStatus("cancelled");
        markAvailability(rental.getItem(), rental.getStartDate(), rental.getEndDate(), 0);
        payoutRepository.findByRental_Id(rental.getId()).ifPresent(payoutRepository::delete);
    }

    private void releasePayout(Rental rental, long amount) {
        payoutRepository.findByRental_Id(rental.getId()).ifPresent(p -> {
            p.setAmount(amount); p.setStatus("released"); p.setReleasedAt(LocalDateTime.now());
            payoutRepository.save(p);
        });
    }

    @Transactional
    public void settleAfterDispute(Rental rental, int renterRefundPct) {
        long ownerShare = Math.round(rental.getDeposit() * (100 - renterRefundPct) / 100.0);
        rental.setStatus("deposit_refunded");
        rental.setEscrowReleasedAt(LocalDateTime.now());
        releasePayout(rental, rental.getRentalFee() + ownerShare);
        rentalRepository.save(rental);
    }

    private void markAvailability(Item item, LocalDate start, LocalDate end, int isBooked) {
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            ItemAvailability avail = availabilityRepository.findByItem_IdAndAvailDateBetween(item.getId(), d, d)
                    .stream().findFirst().orElse(new ItemAvailability());
            avail.setItem(item); avail.setAvailDate(d); avail.setIsBooked(isBooked);
            availabilityRepository.save(avail);
        }
    }

    private void require(boolean condition, String message) { if (!condition) throw new BadRequestException(message); }

    private void requireStatus(Rental rental, String... allowed) {
        if (Set.of(allowed).contains(rental.getStatus())) return;
        throw new BadRequestException("Đơn thuê đang ở trạng thái \"" + rental.getStatus() + "\", không thể thực hiện thao tác này");
    }
}
