package backend.EventKit_main.service;

import backend.EventKit_main.dto.rental.BatchRentalRequest;
import backend.EventKit_main.dto.rental.BatchRentalResponse;
import backend.EventKit_main.dto.rental.RentalRequest;
import backend.EventKit_main.dto.rental.RentalResponse;
import backend.EventKit_main.dto.rental.RentalStatusRequest;
import backend.EventKit_main.entity.*;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.text.Normalizer;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Luong Escrow + Thanh toan:
 *  pending_payment --(thanh toan VNPay thanh cong)--> escrow_held
 *  escrow_held --(owner CONFIRM)--> confirmed --(owner DELIVERED)--> item_received
 *  item_received --(renter RECEIVED)--> in_use --(renter RETURNED)--> returned
 *  returned --(owner RELEASE)--> deposit_refunded
 *  pending_payment/escrow_held --(owner REJECT | renter CANCEL)--> cancelled
 *  pending_payment --(qua han thanh toan, tac vu RentalJobs)--> cancelled [payment_timeout]
 *  confirmed --(owner NO_SHOW: qua ngay nhan ma khach khong den)--> cancelled [no_show]
 *
 * Huy don da thanh toan: phi huy (neu co) giai ngan cho chu do, phan con lai tao REFUNDS cho nguoi thue.
 * Cac tham so (thoi han, % phi, nguong khoa) doc tu bang SETTINGS, xem DataSeeder.
 */
@Service
public class RentalService {

    private final RentalRepository rentalRepository;
    private final ItemRepository itemRepository;
    private final UserRepository userRepository;
    private final AvailabilityService availability;
    private final PayoutRepository payoutRepository;
    private final DisputeRepository disputeRepository;
    private final NotificationService notificationService;
    private final VnPayService vnPayService;
    private final SettingsService settingsService;
    private final RefundRepository refundRepository;
    private final RentalEvidenceRepository evidenceRepository;
    private final Clock clock;

    private static final Logger log = LoggerFactory.getLogger(RentalService.class);

    /** Vi Muon.Cho: moi khoan hoan cho nguoi thue cong vao vi (null trong unit test -> chi tao Refund) */
    private WalletService walletService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setWalletService(WalletService walletService) {
        this.walletService = walletService;
    }

    /** Ly do huy duoc tinh la "bom hang" khi dem so lan vi pham. */
    static final Set<String> FLAKE_REASONS = Set.of("payment_timeout", "late_cancel", "no_show");

    public RentalService(RentalRepository rentalRepository, ItemRepository itemRepository,
                          UserRepository userRepository, AvailabilityService availability,
                          PayoutRepository payoutRepository, DisputeRepository disputeRepository,
                          NotificationService notificationService, VnPayService vnPayService,
                          SettingsService settingsService, RefundRepository refundRepository,
                          RentalEvidenceRepository evidenceRepository, Clock clock) {
        this.rentalRepository = rentalRepository;
        this.itemRepository = itemRepository;
        this.userRepository = userRepository;
        this.availability = availability;
        this.payoutRepository = payoutRepository;
        this.disputeRepository = disputeRepository;
        this.notificationService = notificationService;
        this.vnPayService = vnPayService;
        this.settingsService = settingsService;
        this.refundRepository = refundRepository;
        this.evidenceRepository = evidenceRepository;
        this.clock = clock;
    }

    // ---------------------------------------------------------------- CREATE
    @Transactional
    public RentalResponse create(Long renterId, RentalRequest req, String clientIp) {
        Rental saved = build(renterId, req);
        RentalResponse resp = RentalResponse.from(saved);

        if ("vnpay".equalsIgnoreCase(req.getPaymentMethod())) {
            String returnUrl = (req.getReturnUrl() != null && !req.getReturnUrl().isBlank())
                    ? req.getReturnUrl() : "http://localhost:5173/payment-result";
            resp.setPaymentUrl(vnPayService.createPaymentUrl(saved.getId(), saved.getTotalPrice(), clientIp, returnUrl));
        } else if ("bank".equalsIgnoreCase(req.getPaymentMethod())) {
            // Chuyen khoan QR (SePay): giu pending_payment, SepayService goi confirmPaymentSuccess khi tien ve.
        } else {
            // Cac phuong thuc khac (momo/zalopay/atm/intl) chua tich hop cong that trong pham vi do an:
            // coi nhu thanh toan ngay de khong chan luong demo.
            confirmPaymentSuccess(saved.getId());
            resp = RentalResponse.from(getEntityById(saved.getId()));
        }
        return resp;
    }

    public static final int MAX_BATCH_LINES = 10;
    public static final String GROUP_PREFIX = "G-";

    /**
     * Dat nhieu mon cung luc (tu gio hang): tao tung don trong CUNG mot transaction - mot mon loi
     * (kin lich, het hang...) thi khong don nao duoc tao. Tra tien mot lan cho ca nhom.
     */
    @Transactional
    public BatchRentalResponse createBatch(Long renterId, BatchRentalRequest req, String clientIp) {
        List<BatchRentalRequest.Line> lines = req.getLines();
        if (lines == null || lines.isEmpty()) throw new BadRequestException("Chưa chọn món nào để thuê");
        if (lines.size() > MAX_BATCH_LINES) throw new BadRequestException("Mỗi lần thanh toán tối đa " + MAX_BATCH_LINES + " món");
        boolean wantDelivery = DELIVERY.equalsIgnoreCase(req.getDeliveryMethod());

        String groupId = GROUP_PREFIX + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        List<Rental> created = new ArrayList<>();
        int index = 0;
        for (BatchRentalRequest.Line line : lines) {
            index++;
            if (line.getItemId() == null) throw new BadRequestException("Món thứ " + index + " thiếu mã sản phẩm");
            Item item = itemRepository.findById(line.getItemId())
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm"));
            RentalRequest one = new RentalRequest();
            one.setItemId(line.getItemId());
            one.setVariantId(line.getVariantId());
            one.setQuantity(line.getQuantity());
            one.setStartDate(line.getStartDate());
            one.setEndDate(line.getEndDate());
            one.setPaymentMethod(req.getPaymentMethod());
            one.setEventType(req.getEventType());
            one.setRecipientName(req.getRecipientName());
            one.setRecipientPhone(req.getRecipientPhone());
            boolean delivery = wantDelivery && item.getDeliveryEnabled() != null && item.getDeliveryEnabled() == 1;
            one.setDeliveryMethod(delivery ? DELIVERY : PICKUP);
            one.setRecipientAddress(delivery ? req.getRecipientAddress() : null);
            one.setRecipientDistrict(delivery ? req.getRecipientDistrict() : null);
            Rental r;
            try {
                r = build(renterId, one);
            } catch (BadRequestException e) {
                throw new BadRequestException("\"" + item.getTitle() + "\": " + e.getMessage());
            }
            r.setPaymentGroupId(groupId);
            created.add(rentalRepository.save(r));
        }
        long total = created.stream().mapToLong(r -> nz(r.getTotalPrice())).sum();

        String paymentUrl = null;
        if ("vnpay".equalsIgnoreCase(req.getPaymentMethod())) {
            String returnUrl = (req.getReturnUrl() != null && !req.getReturnUrl().isBlank())
                    ? req.getReturnUrl() : "http://localhost:5173/payment-result";
            paymentUrl = vnPayService.createPaymentUrl(groupId, total, clientIp, returnUrl);
        } else if (!"bank".equalsIgnoreCase(req.getPaymentMethod())) {
            // Phuong thuc gia lap (giong don le): coi nhu tra tien ngay
            confirmPaymentSuccess(groupId);
        }
        List<RentalResponse> out = created.stream().map(r -> RentalResponse.from(getEntityById(r.getId()))).toList();
        return new BatchRentalResponse(groupId, total, out, paymentUrl);
    }

    /** Tong so tien cua mot nhom (chi cac don con cho thanh toan) - dung khi tao QR. */
    public long groupAmountDue(Long renterId, String groupId) {
        List<Rental> rs = rentalRepository.findByPaymentGroupIdOrderByCreatedAtAsc(groupId);
        if (rs.isEmpty()) throw new BadRequestException("Không tìm thấy nhóm đơn " + groupId);
        if (rs.stream().anyMatch(r -> !r.getRenter().getId().equals(renterId)))
            throw new BadRequestException("Bạn không phải người thuê của nhóm đơn này");
        List<Rental> pending = rs.stream().filter(r -> "pending_payment".equals(r.getStatus())).toList();
        if (pending.isEmpty()) throw new BadRequestException("Nhóm đơn không còn đơn nào chờ thanh toán");
        return pending.stream().mapToLong(r -> nz(r.getTotalPrice())).sum();
    }

    /** Kiem tra + tinh tien + luu mot don o trang thai pending_payment (chua xu ly thanh toan). */
    private Rental build(Long renterId, RentalRequest req) {
        if (req.getStartDate() == null || req.getEndDate() == null) throw new BadRequestException("Vui lòng chọn ngày thuê và ngày trả");
        if (req.getEndDate().isBefore(req.getStartDate())) throw new BadRequestException("Ngày trả phải sau hoặc bằng ngày bắt đầu");
        if (req.getStartDate().isBefore(LocalDate.now(clock))) throw new BadRequestException("Ngày bắt đầu không được ở quá khứ");
        requireNotFlaky(renterId);
        if (req.getRecipientName() == null || req.getRecipientName().isBlank()) throw new BadRequestException("Tên người nhận không được để trống");
        if (req.getRecipientPhone() == null || req.getRecipientPhone().isBlank()) throw new BadRequestException("Số điện thoại người nhận không được để trống");
        boolean delivery = DELIVERY.equalsIgnoreCase(req.getDeliveryMethod());
        if (delivery) {
            if (req.getRecipientAddress() == null || req.getRecipientAddress().isBlank()) throw new BadRequestException("Địa chỉ nhận đồ không được để trống");
            if (req.getRecipientDistrict() == null || req.getRecipientDistrict().isBlank()) throw new BadRequestException("Vui lòng nhập quận/huyện nhận đồ");
        }

        Item item = itemRepository.findById(req.getItemId()).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm"));
        if (delivery && (item.getDeliveryEnabled() == null || item.getDeliveryEnabled() != 1))
            throw new BadRequestException("Món này chỉ cho tự đến lấy, chủ đồ không nhận giao tận nơi");
        if (!"active".equals(item.getStatus())) throw new BadRequestException("Sản phẩm hiện không khả dụng để thuê");
        if (item.getOwner().getId().equals(renterId)) throw new BadRequestException("Bạn không thể tự thuê sản phẩm của chính mình");
        if (availability.isExchangeLocked(item.getId()))
            throw new BadRequestException("Món này đang nằm trong một giao dịch trao đổi nên tạm thời chưa cho thuê");

        User renter = userRepository.findById(renterId).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));

        // ---- Phan loai + so luong ----
        ItemVariant variant = pickVariant(item, req.getVariantId());
        int qty = req.getQuantity() == null ? Math.max(1, nzi(item.getMinQuantity())) : req.getQuantity();
        int minQty = Math.max(1, nzi(item.getMinQuantity()));
        if (qty < minQty) throw new BadRequestException("Món này cần thuê tối thiểu " + minQty + " cái");
        if (qty > availability.capacity(variant))
            throw new BadRequestException("Chủ đồ chỉ có " + availability.capacity(variant) + " cái"
                    + (variant != null && !ItemVariant.DEFAULT_NAME.equals(variant.getName()) ? " " + variant.getName() : ""));
        variant = availability.lock(variant); // khoa: 2 nguoi dat cung luc khong vuot so luong
        int left = availability.remaining(item, variant, req.getStartDate(), req.getEndDate(), null);
        if (left < qty) {
            throw new BadRequestException(left == 0
                    ? "Sản phẩm đã kín lịch trong khoảng ngày này, vui lòng chọn ngày khác"
                    : "Trong khoảng ngày này chỉ còn " + left + " cái, vui lòng giảm số lượng hoặc đổi ngày");
        }

        int minDays = settingsService.getInt("min_rental_days", 1);
        int days = (int) ChronoUnit.DAYS.between(req.getStartDate(), req.getEndDate()) + 1;
        if (days < minDays) throw new BadRequestException("Số ngày thuê tối thiểu là " + minDays + " ngày");

        double feeRate = settingsService.getDouble("service_fee_rate", 0.05);
        long unitPrice = variant != null && variant.getDailyPrice() != null ? variant.getDailyPrice() : item.getDailyPrice();
        long unitDeposit = variant != null && variant.getDeposit() != null ? variant.getDeposit()
                : (item.getDeposit() != null ? item.getDeposit() : 0L);
        long rentalFee = (long) days * unitPrice * qty;
        long serviceFee = Math.round(rentalFee * feeRate);
        long deposit = unitDeposit * qty;
        // Server tu tinh phi giao, khong tin so tien client gui len. Phi 5% chi tinh tren tien thue.
        long deliveryFee = delivery ? deliveryFee(item, rentalFee, req.getRecipientDistrict()) : 0L;

        Rental rental = new Rental();
        rental.setItem(item);
        rental.setVariant(variant);
        rental.setVariantName(variant != null && !ItemVariant.DEFAULT_NAME.equals(variant.getName()) ? variant.getName() : null);
        rental.setQuantity(qty);
        rental.setRenter(renter);
        rental.setStartDate(req.getStartDate());
        rental.setEndDate(req.getEndDate());
        rental.setDays(days);
        rental.setRentalFee(rentalFee);
        rental.setServiceFee(serviceFee);
        rental.setDeposit(deposit);
        rental.setDeliveryMethod(delivery ? DELIVERY : PICKUP);
        rental.setDeliveryFee(deliveryFee);
        rental.setRecipientDistrict(delivery ? req.getRecipientDistrict().trim() : null);
        rental.setTotalPrice(rentalFee + deposit + serviceFee + deliveryFee);
        rental.setPaymentMethod(req.getPaymentMethod());
        rental.setPaymentStatus("pending");
        rental.setEventType(req.getEventType());
        rental.setCity(item.getCity());
        rental.setRecipientName(req.getRecipientName());
        rental.setRecipientPhone(req.getRecipientPhone());
        rental.setRecipientAddress(delivery || (req.getRecipientAddress() != null && !req.getRecipientAddress().isBlank())
                ? req.getRecipientAddress().trim()
                : "Tự đến lấy tại " + pickupPlace(item));
        rental.setStatus("pending_payment"); // cho thanh toan xong moi vao escrow_held
        return rentalRepository.save(rental);
    }

    /** Duoc goi khi VNPay bao thanh toan thanh cong (return URL hoac IPN). */
    @Transactional
    public void confirmPaymentSuccess(String rentalId) {
        if (rentalId != null && rentalId.startsWith(GROUP_PREFIX)) {
            // Ca nhom tra mot lan: xac nhan tung don (don nao da tu huy + het lich thi tu tao hoan tien)
            for (Rental r : rentalRepository.findByPaymentGroupIdOrderByCreatedAtAsc(rentalId)) {
                boolean cancelledBeforePay = "cancelled".equals(r.getStatus())
                        && !"payment_timeout".equals(r.getCancelReason()) && !"paid".equals(r.getPaymentStatus());
                if (cancelledBeforePay) {
                    // Don nay da bi huy truoc khi tien ve nhung tien ca nhom van chuyen vao -> hoan phan cua don nay
                    r.setPaymentStatus("paid");
                    rentalRepository.save(r);
                    createRefund(r, nz(r.getTotalPrice()), "Đơn " + r.getId() + " đã hủy trước khi thanh toán nhóm " + rentalId);
                    continue;
                }
                confirmOne(r.getId());
            }
            return;
        }
        confirmOne(rentalId);
    }

    private void confirmOne(String rentalId) {
        Rental rental = getEntityById(rentalId);
        if ("cancelled".equals(rental.getStatus()) && "payment_timeout".equals(rental.getCancelReason())) {
            // Tien ve sau khi don da tu huy vi qua han: mo lai don neu lich con trong, neu khong thi hoan tien.
            int want = rental.getQuantity() == null ? 1 : rental.getQuantity();
            boolean free = availability.remaining(rental.getItem(), rental.getVariant(), rental.getStartDate(),
                    rental.getEndDate(), rental.getId()) >= want;
            if (!free) {
                rental.setPaymentStatus("paid");
                rentalRepository.save(rental);
                createRefund(rental, rental.getTotalPrice(), "Tiền về sau khi đơn đã tự hủy và lịch đã có người khác đặt");
                notificationService.notify(rental.getRenter().getId(), "Đơn " + rental.getId()
                        + " đã hết hạn thanh toán và lịch đã có người đặt. Tiền bạn chuyển sẽ được hoàn lại.", "REFUND_CREATED");
                return;
            }
            rental.setStatus("pending_payment");
            rental.setCancelReason(null);
            rental.setCancelledAt(null);
            rental.setCancelledBy(null);
            rental.setCancelFee(0L);
        }
        if (!"pending_payment".equals(rental.getStatus())) return; // da xu ly roi, tranh goi lap

        rental.setPaymentStatus("paid");
        rental.setStatus("escrow_held");
        rentalRepository.save(rental);

        Payout payout = new Payout();
        payout.setOwner(rental.getItem().getOwner());
        payout.setRental(rental);
        payout.setAmount(ownerAmount(rental));
        payout.setStatus("held");
        int delayDays = settingsService.getInt("payout_delay_days", 3);
        payout.setExpectedAt(rental.getEndDate().plusDays(delayDays));
        payoutRepository.save(payout);

        notificationService.notify(rental.getItem().getOwner().getId(),
                "Bạn có đơn thuê mới " + rental.getId() + " cho \"" + rental.getItem().getTitle() + "\"", "RENTAL_NEW");
    }

    @Transactional
    public void confirmPaymentFailed(String rentalId) {
        if (rentalId != null && rentalId.startsWith(GROUP_PREFIX)) {
            for (Rental r : rentalRepository.findByPaymentGroupIdOrderByCreatedAtAsc(rentalId)) failOne(r.getId());
            return;
        }
        failOne(rentalId);
    }

    private void failOne(String rentalId) {
        Rental rental = getEntityById(rentalId);
        if (!"pending_payment".equals(rental.getStatus())) return;
        rental.setPaymentStatus("failed");
        rental.setStatus("cancelled");
        rental.setCancelReason("payment_failed");
        rental.setCancelledAt(LocalDateTime.now(clock));
        rentalRepository.save(rental);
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
                if (cancelNote(req) == null) throw new BadRequestException("Vui lòng chọn lý do từ chối để người thuê biết");
                cancel(rental, "owner_reject", userId, 0L);
                rental.setCancelNote(cancelNote(req));
                notificationService.notify(renterId, "Đơn " + code + " đã bị chủ đồ từ chối (" + cancelNote(req)
                        + "). Bạn được hoàn 100% số tiền đã thanh toán", "RENTAL_REJECTED");
                break;
            case "DELIVERED":
                require(isOwner, "Chỉ chủ đồ mới được xác nhận đã giao đồ");
                requireStatus(rental, "confirmed");
                saveEvidence(rental, userId, "delivered", req);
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
                saveEvidence(rental, userId, "returned", req);
                rental.setStatus("returned");
                rental.setReturnedAt(LocalDateTime.now(clock));
                rental.setDepositStatus("held"); // chu do co 3 ngay de yeu cau khau tru, het han tu hoan coc
                notificationService.notify(ownerId, "Người thuê báo đã trả đồ cho đơn " + code + ", hãy kiểm tra và xác nhận", "RENTAL_RETURNED");
                break;
            case "RELEASE":
                require(isOwner, "Chỉ chủ đồ mới được xác nhận nhận lại đồ");
                requireStatus(rental, "returned");
                if ("claimed".equals(rental.getDepositStatus()) || "disputed".equals(rental.getDepositStatus()))
                    throw new BadRequestException("Đơn đang có yêu cầu khấu trừ cọc, chờ người thuê phản hồi hoặc quản trị viên xử lý");
                rental.setStatus("deposit_refunded");
                rental.setDepositStatus("released");
                rental.setEscrowReleasedAt(LocalDateTime.now(clock));
                releasePayout(rental, ownerAmount(rental));
                if ("paid".equals(rental.getPaymentStatus()))
                    createRefund(rental, nz(rental.getDeposit()), "Hoàn cọc đơn " + code);
                notificationService.notify(renterId, "Đơn " + code + " hoàn tất, tiền cọc đã được hoàn lại", "RENTAL_COMPLETED");
                notificationService.notify(ownerId, "Tiền thuê đơn " + code + " đã được giải ngân", "PAYOUT_RELEASED");
                break;
            case "CANCEL":
                require(isRenter, "Chỉ người thuê mới được hủy đơn");
                requireStatus(rental, "pending_payment", "escrow_held", "confirmed");
                CancelQuote q = quoteRenterCancel(rental);
                cancel(rental, q.reason(), userId, q.fee());
                rental.setCancelNote(cancelNote(req));
                notificationService.notify(ownerId, "Người thuê đã hủy đơn " + code
                        + (cancelNote(req) != null ? " (" + cancelNote(req) + ")" : "")
                        + (q.fee() > 0 ? ", bạn nhận phí hủy " + q.fee() + "đ" : ""), "RENTAL_CANCELLED");
                break;
            case "NO_SHOW":
                require(isOwner, "Chỉ chủ đồ mới được báo khách không đến nhận");
                requireStatus(rental, "confirmed");
                if (LocalDate.now(clock).isBefore(rental.getStartDate()))
                    throw new BadRequestException("Chỉ báo khách không đến nhận từ ngày bắt đầu thuê trở đi");
                long noShowFee = pct(nz(rental.getRentalFee()), settingsService.getInt("no_show_fee_pct", 50));
                cancel(rental, "no_show", userId, noShowFee);
                rental.setCancelNote(cancelNote(req));
                notificationService.notify(renterId, "Đơn " + code + " bị hủy do bạn không đến nhận đồ. Phí giữ lại cho chủ đồ: "
                        + noShowFee + "đ, phần còn lại sẽ được hoàn", "RENTAL_NO_SHOW");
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

    // -------------------------------------------------------------- GIAO NHAN
    public static final String PICKUP = "pickup";
    public static final String DELIVERY = "delivery";
    /** Giao tan noi = giao di + nhan lai, tinh 2 chieu. */
    private static final int DELIVERY_LEGS = 2;

    /** Phi giao (da gom 2 chieu). Mien phi neu cung quan (khi chu bat) hoac tien thue dat nguong. */
    long deliveryFee(Item item, long rentalFee, String recipientDistrict) {
        long perLeg = item.getDeliveryFee() != null ? item.getDeliveryFee() : 0L;
        if (perLeg <= 0) return 0L;
        boolean freeByDistrict = item.getFreeSameDistrict() != null && item.getFreeSameDistrict() == 1
                && sameDistrict(item.getDistrict(), recipientDistrict);
        boolean freeByAmount = item.getFreeDeliveryMin() != null && item.getFreeDeliveryMin() > 0
                && rentalFee >= item.getFreeDeliveryMin();
        return (freeByDistrict || freeByAmount) ? 0L : perLeg * DELIVERY_LEGS;
    }

    /** "Quận Hà Đông" = "ha dong" = "Hà Đông"; "Quận 1" = "Q.1" = "q1". */
    static boolean sameDistrict(String a, String b) {
        String x = normDistrict(a), y = normDistrict(b);
        return !x.isEmpty() && x.equals(y);
    }

    static String normDistrict(String s) {
        if (s == null) return "";
        String n = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "")
                .replace('đ', 'd').replace('Đ', 'D').toLowerCase().trim();
        // Bo tien to "quan/huyen/thi xa/thanh pho/tp" (phai co dau cham, khoang trang hoac so phia sau,
        // de "Quang Tri" khong bi cat), roi "q1"/"q.1" -> "1".
        n = n.replaceAll("^(quan|huyen|thi xa|thanh pho|tp)(\\.|\\s+|(?=\\d))\\s*", "");
        n = n.replaceAll("^q\\.?\\s*(?=\\d)", "");
        return n.replaceAll("[^a-z0-9]", "");
    }

    private static String pickupPlace(Item item) {
        String d = item.getDistrict(), c = item.getCity();
        if (d != null && !d.isBlank()) return d + (c != null && !c.isBlank() ? ", " + c : "");
        return c != null && !c.isBlank() ? c : "địa chỉ của chủ đồ";
    }

    /** Tien giai ngan cho chu do = tien thue + phi giao (phi 5% la cua nen tang, tinh rieng). */
    private static long ownerAmount(Rental rental) {
        long fee = rental.getRentalFee() != null ? rental.getRentalFee() : 0L;
        long ship = rental.getDeliveryFee() != null ? rental.getDeliveryFee() : 0L;
        return fee + ship;
    }

    // ------------------------------------------------------ HUY DON / CHONG BOM HANG
    /** Bao gia khi nguoi thue huy: phi giu lai cho chu do + so tien duoc hoan. */
    public record CancelQuote(String reason, long fee, long refund, String message) { }

    /** Nguoi thue huy: huy sat ngay nhan (trong N gio truoc ngay bat dau) mat % tien thue. */
    CancelQuote quoteRenterCancel(Rental rental) {
        boolean paid = "paid".equals(rental.getPaymentStatus());
        if (!paid) return new CancelQuote("renter_cancel", 0, 0, "Đơn chưa thanh toán, hủy miễn phí.");
        int lateHours = settingsService.getInt("late_cancel_hours", 24);
        int feePct = settingsService.getInt("late_cancel_fee_pct", 50);
        LocalDateTime startAt = rental.getStartDate().atStartOfDay();
        boolean late = !LocalDateTime.now(clock).isBefore(startAt.minusHours(lateHours));
        long fee = late ? pct(nz(rental.getRentalFee()), feePct) : 0L;
        long refund = nz(rental.getTotalPrice()) - fee;
        String msg = late
                ? "Hủy trong vòng " + lateHours + " giờ trước ngày nhận: mất " + feePct + "% tiền thuê (" + fee
                        + "đ) cho chủ đồ, được hoàn " + refund + "đ."
                : "Hủy miễn phí, được hoàn toàn bộ " + refund + "đ.";
        return new CancelQuote(late ? "late_cancel" : "renter_cancel", fee, refund, msg);
    }

    /** Cho frontend hien canh bao truoc khi nguoi thue bam huy. */
    public CancelQuote cancelPreview(Long userId, String rentalId) {
        Rental rental = getEntityById(rentalId);
        require(rental.getRenter().getId().equals(userId), "Chỉ người thuê mới được hủy đơn");
        requireStatus(rental, "pending_payment", "escrow_held", "confirmed");
        return quoteRenterCancel(rental);
    }

    /**
     * Huy don. Neu da thanh toan: phi huy (neu co) thanh Payout da giai ngan cho chu do,
     * phan con lai thanh khoan REFUNDS cho nguoi thue (admin chuyen khoan tay).
     */
    private void cancel(Rental rental, String reason, Long byUserId, long fee) {
        boolean paid = "paid".equals(rental.getPaymentStatus());
        long keep = paid ? Math.max(0L, Math.min(fee, nz(rental.getTotalPrice()))) : 0L;
        rental.setStatus("cancelled");
        rental.setDepositStatus("released"); // coc (neu da tra) hoan cung khoan hoan tien huy don
        rental.setCancelReason(reason);
        rental.setCancelledAt(LocalDateTime.now(clock));
        rental.setCancelledBy(byUserId);
        rental.setCancelFee(keep);

        Optional<Payout> existing = payoutRepository.findByRental_Id(rental.getId());
        if (keep > 0) {
            Payout p = existing.orElseGet(Payout::new);
            p.setOwner(rental.getItem().getOwner());
            p.setRental(rental);
            p.setAmount(keep);
            p.setStatus("released");
            p.setReleasedAt(LocalDateTime.now(clock));
            Payout savedP = payoutRepository.save(p);
            if (walletService != null) walletService.creditPayout(savedP != null ? savedP : p);
        } else {
            existing.ifPresent(payoutRepository::delete);
        }
        if (paid) createRefund(rental, nz(rental.getTotalPrice()) - keep, refundReason(reason, rental.getId()));
    }

    private static String refundReason(String reason, String rentalId) {
        if ("owner_reject".equals(reason)) return "Chủ đồ từ chối đơn " + rentalId;
        if ("late_cancel".equals(reason)) return "Hủy muộn đơn " + rentalId + " (đã trừ phí hủy)";
        if ("no_show".equals(reason)) return "Không đến nhận đồ, đơn " + rentalId + " (đã trừ phí)";
        return "Hủy đơn " + rentalId;
    }

    /** Chan dat don moi neu nguoi thue "bom" qua nhieu lan gan day. */
    void requireNotFlaky(Long renterId) {
        int limit = settingsService.getInt("flake_limit", 3);
        int windowDays = settingsService.getInt("flake_window_days", 30);
        if (limit <= 0) return;
        long count = rentalRepository.countByRenter_IdAndCancelReasonInAndCancelledAtAfter(
                renterId, FLAKE_REASONS, LocalDateTime.now(clock).minusDays(windowDays));
        if (count >= limit)
            throw new BadRequestException("Bạn đã bỏ thanh toán, hủy muộn hoặc không đến nhận đồ " + count + " lần trong "
                    + windowDays + " ngày gần đây nên tạm thời không thể đặt thêm. Vui lòng liên hệ hỗ trợ.");
    }

    /** Tac vu dinh ky: huy cac don cho thanh toan qua han va nha lich. Tra ve so don da huy. */
    @Transactional
    public int expireUnpaid() {
        int minutes = settingsService.getInt("payment_timeout_minutes", 30);
        List<Rental> overdue = rentalRepository.findByStatusAndCreatedAtBefore("pending_payment",
                LocalDateTime.now(clock).minusMinutes(minutes));
        for (Rental r : overdue) {
            cancel(r, "payment_timeout", null, 0L);
            r.setPaymentStatus("failed");
            rentalRepository.save(r);
            notificationService.notify(r.getRenter().getId(), "Đơn " + r.getId() + " đã tự hủy vì quá " + minutes
                    + " phút chưa thanh toán. Lịch đã được mở lại cho người khác.", "RENTAL_EXPIRED");
        }
        if (!overdue.isEmpty()) log.info("Tu huy {} don qua han thanh toan", overdue.size());
        return overdue.size();
    }

    // ------------------------------------------------------ ANH BANG CHUNG GIAO NHAN
    private static final int MAX_EVIDENCE = 6;

    private void saveEvidence(Rental rental, Long userId, String step, RentalStatusRequest req) {
        List<String> urls = new ArrayList<>();
        if (req.getEvidenceUrls() != null)
            for (String u : req.getEvidenceUrls())
                if (u != null && !u.isBlank()) urls.add(u.trim());
        if (urls.isEmpty())
            throw new BadRequestException("Cần ít nhất 1 ảnh tình trạng đồ khi " + ("delivered".equals(step) ? "giao" : "trả") + " đồ");
        if (urls.size() > MAX_EVIDENCE) throw new BadRequestException("Tối đa " + MAX_EVIDENCE + " ảnh");
        String joined = String.join("\n", urls);
        if (joined.length() > 2000) throw new BadRequestException("Đường dẫn ảnh quá dài");
        RentalEvidence e = new RentalEvidence();
        e.setRentalId(rental.getId());
        e.setUserId(userId);
        e.setStep(step);
        e.setUrls(joined);
        String note = req.getNote() == null ? null : req.getNote().trim();
        e.setNote(note == null || note.isEmpty() ? null : (note.length() > 500 ? note.substring(0, 500) : note));
        evidenceRepository.save(e);
    }

    /** Anh giao nhan cua mot don: nguoi thue, chu do hoac admin moi xem duoc. */
    public List<Map<String, Object>> getEvidence(Long userId, boolean admin, String rentalId) {
        Rental r = getEntityById(rentalId);
        boolean related = r.getRenter().getId().equals(userId) || r.getItem().getOwner().getId().equals(userId);
        if (!related && !admin) throw new ResourceNotFoundException("Không tìm thấy đơn thuê");
        List<Map<String, Object>> out = new ArrayList<>();
        for (RentalEvidence e : evidenceRepository.findByRentalIdOrderByCreatedAtAsc(rentalId)) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("step", e.getStep());
            m.put("userId", e.getUserId());
            m.put("by", e.getUserId().equals(r.getRenter().getId()) ? "renter" : "owner");
            m.put("urls", List.of(e.getUrls().split("\n")));
            m.put("note", e.getNote());
            m.put("at", e.getCreatedAt() != null ? e.getCreatedAt().toString() : null);
            out.add(m);
        }
        return out;
    }

    // -------------------------------------------------------------- HELPERS
    /** Ly do huy nguoi dung nhap (null neu bo trong), cat con 300 ky tu. */
    private static String cancelNote(RentalStatusRequest req) {
        if (req == null || req.getNote() == null) return null;
        String n = req.getNote().trim().replaceAll("\\s+", " ");
        if (n.isEmpty()) return null;
        return n.length() > 300 ? n.substring(0, 300) : n;
    }

    private void createRefund(Rental rental, long amount, String reason) {
        if (amount <= 0) return;
        Refund rf = new Refund();
        rf.setRental(rental);
        rf.setUser(rental.getRenter());
        rf.setAmount(amount);
        rf.setReason(reason.length() > 200 ? reason.substring(0, 200) : reason);
        Refund saved = refundRepository.save(rf);
        if (walletService != null) walletService.creditRefund(saved != null ? saved : rf);
    }

    private static long nz(Long v) { return v == null ? 0L : v; }

    private static long pct(long amount, int percent) {
        int p = Math.max(0, Math.min(100, percent));
        return Math.round(amount * p / 100.0);
    }

    private void releasePayout(Rental rental, long amount) {
        payoutRepository.findByRental_Id(rental.getId()).ifPresent(p -> {
            p.setAmount(amount); p.setStatus("released"); p.setReleasedAt(LocalDateTime.now(clock));
            payoutRepository.save(p);
            if (walletService != null) walletService.creditPayout(p); // tien thue vao vi chu do
        });
    }

    /**
     * Chot tien coc sau khi tra do: deduct (>= 0) tra cho chu do (cong vao khoan giai ngan cua don),
     * phan con lai hoan cho nguoi thue qua bang REFUNDS (admin chuyen khoan, co VietQR).
     */
    @Transactional
    public void settleDeposit(String rentalId, long deduct, String why) {
        Rental rental = getEntityById(rentalId);
        if (!"returned".equals(rental.getStatus())) return; // da chot roi (goi lap tu job / 2 nguoi cung bam)
        long deposit = nz(rental.getDeposit());
        long d = Math.max(0, Math.min(deduct, deposit));
        long refund = deposit - d;
        rental.setStatus("deposit_refunded");
        rental.setDepositStatus(d == 0 ? "released" : (refund == 0 ? "forfeited" : "partially_deducted"));
        rental.setEscrowReleasedAt(LocalDateTime.now(clock));
        releasePayout(rental, ownerAmount(rental) + d);
        if ("paid".equals(rental.getPaymentStatus()))
            createRefund(rental, refund, (d == 0 ? "Hoàn cọc đơn " : "Hoàn cọc (đã trừ " + d + "đ) đơn ") + rental.getId());
        rentalRepository.save(rental);
        String code = rental.getId();
        notificationService.notify(rental.getRenter().getId(), "Đơn " + code + " hoàn tất (" + why + "): hoàn cọc "
                + refund + "đ" + (d > 0 ? ", khấu trừ " + d + "đ" : "") + (refund > 0 ? ". Tiền cọc đã về ví Mượn.Chợ, vào Tài khoản → Ví để rút." : "."), "RENTAL_COMPLETED");
        notificationService.notify(rental.getItem().getOwner().getId(), "Đơn " + code + " đã chốt cọc (" + why + ")"
                + (d > 0 ? ": bạn nhận thêm " + d + "đ tiền khấu trừ" : "") + ". Tiền thuê đã được giải ngân", "PAYOUT_RELEASED");
    }

    /** Don tra do qua 3 ngay ma chu do khong yeu cau khau tru (DepositService goi dinh ky). */
    public List<String> overdueHeldDeposits(int days) {
        return rentalRepository.findByStatusAndDepositStatusAndReturnedAtBefore("returned", "held",
                LocalDateTime.now(clock).minusDays(days)).stream().map(Rental::getId).toList();
    }

    @Transactional
    public void settleAfterDispute(Rental rental, int renterRefundPct) {
        long ownerShare = Math.round(rental.getDeposit() * (100 - renterRefundPct) / 100.0);
        rental.setStatus("deposit_refunded");
        rental.setDepositStatus(ownerShare == 0 ? "released" : (renterRefundPct == 0 ? "forfeited" : "partially_deducted"));
        rental.setEscrowReleasedAt(LocalDateTime.now(clock));
        releasePayout(rental, ownerAmount(rental) + ownerShare);
        long renterShare = nz(rental.getDeposit()) - ownerShare;
        if ("paid".equals(rental.getPaymentStatus()))
            createRefund(rental, renterShare, "Hoàn " + renterRefundPct + "% cọc sau tranh chấp đơn " + rental.getId());
        rentalRepository.save(rental);
    }

    /** Chon phan loai: khong gui variantId thi lay phan loai dang hien duy nhat; san pham cu chua co phan loai -> null. */
    private ItemVariant pickVariant(Item item, Long variantId) {
        List<ItemVariant> all = item.getVariants() == null ? List.of() : item.getVariants();
        if (variantId != null) {
            ItemVariant v = all.stream().filter(x -> variantId.equals(x.getId())).findFirst()
                    .orElseThrow(() -> new BadRequestException("Phân loại không thuộc sản phẩm này"));
            if (v.isHiddenFlag()) throw new BadRequestException("Phân loại " + v.getName() + " đang tạm ngừng cho thuê");
            return v;
        }
        List<ItemVariant> visible = all.stream().filter(v -> !v.isHiddenFlag()).toList();
        if (visible.isEmpty()) return null;
        if (visible.size() > 1) throw new BadRequestException("Vui lòng chọn " + (item.getVariantLabel() != null ? item.getVariantLabel().toLowerCase() : "phân loại"));
        return visible.get(0);
    }

    private static int nzi(Integer n) { return n == null ? 0 : n; }

    private void require(boolean condition, String message) { if (!condition) throw new BadRequestException(message); }

    private void requireStatus(Rental rental, String... allowed) {
        if (Set.of(allowed).contains(rental.getStatus())) return;
        throw new BadRequestException("Đơn thuê đang ở trạng thái \"" + rental.getStatus() + "\", không thể thực hiện thao tác này");
    }
}
