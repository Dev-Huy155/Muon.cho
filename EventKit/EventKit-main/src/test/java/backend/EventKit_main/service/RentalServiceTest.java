package backend.EventKit_main.service;

import backend.EventKit_main.dto.rental.RentalRequest;
import backend.EventKit_main.dto.rental.RentalResponse;
import backend.EventKit_main.dto.rental.RentalStatusRequest;
import backend.EventKit_main.entity.*;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.*;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/**
 * Test don vi cho RentalService: tinh tien (phi 5%, phi giao 2 chieu, mien phi), luong thanh toan,
 * huy don / huy muon / khach khong den, chong bom hang, tu huy don qua han, anh bang chung.
 * Khong can database: moi repository deu la mock. Chay: chuot phai file -> Run As -> JUnit Test.
 */
class RentalServiceTest {

    /** "Bay gio" trong test: 10:00 ngay 01/12/2026 gio Viet Nam. */
    private static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 1, 10, 0);

    private RentalRepository rentalRepo;
    private ItemRepository itemRepo;
    private UserRepository userRepo;
    private AvailabilityService availability;
    private PayoutRepository payoutRepo;
    private DisputeRepository disputeRepo;
    private NotificationService notifications;
    private VnPayService vnPay;
    private SettingsService settings;
    private RefundRepository refundRepo;
    private RentalEvidenceRepository evidenceRepo;
    private RentalService service;

    private User owner;
    private User renter;
    private Item item;
    /** Ban "trong DB" cua cac don da save, de findById tra lai dung doi tuong. */
    private final Map<String, Rental> db = new HashMap<>();

    @BeforeEach
    void setUp() {
        rentalRepo = mock(RentalRepository.class);
        itemRepo = mock(ItemRepository.class);
        userRepo = mock(UserRepository.class);
        availability = mock(AvailabilityService.class);
        // Mac dinh: con 1 cai trong, suc chua 1 (san pham mot loai)
        when(availability.capacity(any())).thenReturn(1);
        when(availability.remaining(any(), any(), any(), any(), any())).thenReturn(1);
        when(availability.lock(any())).thenAnswer(i -> i.getArgument(0));
        payoutRepo = mock(PayoutRepository.class);
        disputeRepo = mock(DisputeRepository.class);
        notifications = mock(NotificationService.class);
        vnPay = mock(VnPayService.class);
        settings = mock(SettingsService.class);
        refundRepo = mock(RefundRepository.class);
        evidenceRepo = mock(RentalEvidenceRepository.class);

        // SETTINGS: tra ve gia tri mac dinh truyen vao (giong khi bang SETTINGS chua co dong)
        when(settings.getInt(anyString(), anyInt())).thenAnswer(i -> i.getArgument(1));
        when(settings.getDouble(anyString(), anyDouble())).thenAnswer(i -> i.getArgument(1));

        when(rentalRepo.save(any(Rental.class))).thenAnswer(i -> {
            Rental r = i.getArgument(0);
            if (r.getId() == null) r.setId("R-TEST" + db.size());
            db.put(r.getId(), r);
            return r;
        });
        when(rentalRepo.findById(anyString())).thenAnswer(i -> Optional.ofNullable(db.get((String) i.getArgument(0))));
        when(payoutRepo.findByRental_Id(anyString())).thenReturn(Optional.empty());

        Clock clock = Clock.fixed(NOW.atZone(VN).toInstant(), VN);
        service = new RentalService(rentalRepo, itemRepo, userRepo, availability, payoutRepo, disputeRepo,
                notifications, vnPay, settings, refundRepo, evidenceRepo, clock);

        owner = user(1L, "Chu Do");
        renter = user(2L, "Nguoi Thue");
        item = new Item();
        item.setId(10L);
        item.setOwner(owner);
        item.setTitle("May anh Canon");
        item.setStatus("active");
        item.setDailyPrice(100_000L);
        item.setDeposit(500_000L);
        item.setCity("Ha Noi");
        item.setDistrict("Quan Ha Dong");
        when(itemRepo.findById(10L)).thenReturn(Optional.of(item));
        when(userRepo.findById(2L)).thenReturn(Optional.of(renter));
    }

    private static User user(Long id, String name) {
        User u = new User();
        u.setId(id);
        u.setFullName(name);
        u.setEmail(name.replace(" ", "").toLowerCase() + "@mail.com");
        return u;
    }

    private RentalRequest request(String method, String delivery, String district) {
        RentalRequest r = new RentalRequest();
        r.setItemId(10L);
        r.setStartDate(LocalDate.of(2026, 12, 5));
        r.setEndDate(LocalDate.of(2026, 12, 7)); // 3 ngay
        r.setPaymentMethod(method);
        r.setRecipientName("Nguoi Thue");
        r.setRecipientPhone("0901234567");
        r.setRecipientAddress("12 Tran Phu");
        r.setDeliveryMethod(delivery);
        r.setRecipientDistrict(district);
        return r;
    }

    private void enableDelivery(long perLeg, boolean freeSameDistrict, Long freeMin) {
        item.setDeliveryEnabled(1);
        item.setDeliveryFee(perLeg);
        item.setFreeSameDistrict(freeSameDistrict ? 1 : 0);
        item.setFreeDeliveryMin(freeMin);
    }

    /** Tao 1 don da thanh toan (escrow_held), bat dau tu ngay start. */
    private Rental paidRental(LocalDate start) {
        Rental r = new Rental();
        r.setId("R-PAID");
        r.setItem(item);
        r.setRenter(renter);
        r.setStartDate(start);
        r.setEndDate(start.plusDays(2));
        r.setDays(3);
        r.setRentalFee(300_000L);
        r.setServiceFee(15_000L);
        r.setDeposit(500_000L);
        r.setDeliveryFee(0L);
        r.setTotalPrice(815_000L);
        r.setPaymentStatus("paid");
        r.setStatus("escrow_held");
        db.put(r.getId(), r);
        return r;
    }

    // ------------------------------------------------------------------ tinh tien

    @Test
    @DisplayName("Tu den lay: tong = tien thue + coc + phi 5%, khong co phi giao")
    void pickupTotal() {
        RentalResponse res = service.create(2L, request("bank", "pickup", null), "127.0.0.1");
        assertEquals(300_000L, res.getRentalFee());
        assertEquals(15_000L, res.getServiceFee());
        assertEquals(0L, res.getDeliveryFee());
        assertEquals(815_000L, res.getTotal());
        assertEquals("pickup", res.getDeliveryMethod());
    }

    @Test
    @DisplayName("Giao tan noi khac quan: tinh 2 chieu, phi 5% chi tren tien thue")
    void deliveryTwoLegs() {
        enableDelivery(30_000L, true, null);
        RentalResponse res = service.create(2L, request("bank", "delivery", "Cau Giay"), "127.0.0.1");
        assertEquals(60_000L, res.getDeliveryFee());
        assertEquals(15_000L, res.getServiceFee());
        assertEquals(300_000L + 500_000L + 15_000L + 60_000L, res.getTotal());
    }

    @Test
    @DisplayName("Mien phi giao khi cung quan (khong phan biet dau, hoa thuong, tien to 'Quan')")
    void freeSameDistrict() {
        enableDelivery(30_000L, true, null);
        RentalResponse res = service.create(2L, request("bank", "delivery", "hà đông"), "127.0.0.1");
        assertEquals(0L, res.getDeliveryFee());
    }

    @Test
    @DisplayName("Mien phi giao khi tien thue dat nguong")
    void freeByAmount() {
        enableDelivery(30_000L, false, 300_000L);
        RentalResponse res = service.create(2L, request("bank", "delivery", "Cau Giay"), "127.0.0.1");
        assertEquals(0L, res.getDeliveryFee());
    }

    @Test
    @DisplayName("Mon chi cho tu den lay thi khong duoc chon giao tan noi")
    void deliveryNotAllowed() {
        assertThrows(BadRequestException.class,
                () -> service.create(2L, request("bank", "delivery", "Cau Giay"), "127.0.0.1"));
    }

    @Test
    @DisplayName("So quan: Quan 1 = Q.1, Huyen Quoc Oai = Quoc Oai, Quang Tri khac Tri")
    void districtMatching() {
        assertTrue(RentalService.sameDistrict("Quận 1", "Q.1"));
        assertTrue(RentalService.sameDistrict("Quận Hà Đông", "ha dong"));
        assertTrue(RentalService.sameDistrict("Huyện Quốc Oai", "Quốc Oai"));
        assertFalse(RentalService.sameDistrict("Quận 1", "Quận 10"));
        assertFalse(RentalService.sameDistrict("Quảng Trị", "Trị"));
        assertFalse(RentalService.sameDistrict("", ""));
    }

    // ------------------------------------------------------------------ thanh toan

    @Test
    @DisplayName("Chuyen khoan QR (bank): giu cho thanh toan, chua tao Payout")
    void bankStaysPending() {
        RentalResponse res = service.create(2L, request("bank", "pickup", null), "127.0.0.1");
        assertEquals("pending_payment", res.getStatus());
        verify(payoutRepo, never()).save(any());
    }

    @Test
    @DisplayName("Phuong thuc mo phong (momo): coi nhu da tra, Payout = tien thue + phi giao")
    void simulatedPaidCreatesPayout() {
        enableDelivery(30_000L, false, null);
        RentalResponse res = service.create(2L, request("momo", "delivery", "Cau Giay"), "127.0.0.1");
        assertEquals("escrow_held", res.getStatus());
        ArgumentCaptor<Payout> cap = ArgumentCaptor.forClass(Payout.class);
        verify(payoutRepo).save(cap.capture());
        assertEquals(300_000L + 60_000L, cap.getValue().getAmount());
        assertEquals("held", cap.getValue().getStatus());
    }

    @Test
    @DisplayName("Tien ve sau khi don tu huy: lich con trong thi mo lai don")
    void paymentAfterTimeoutRevives() {
        Rental r = paidRental(LocalDate.of(2026, 12, 5));
        r.setPaymentStatus("failed");
        r.setStatus("cancelled");
        r.setCancelReason("payment_timeout");
        when(availability.remaining(any(), any(), any(), any(), any())).thenReturn(1);

        service.confirmPaymentSuccess("R-PAID");

        assertEquals("escrow_held", r.getStatus());
        assertEquals("paid", r.getPaymentStatus());
        assertNull(r.getCancelReason());
        verify(refundRepo, never()).save(any());
    }

    @Test
    @DisplayName("Tien ve sau khi don tu huy nhung lich da co nguoi dat: tao khoan hoan toan bo")
    void paymentAfterTimeoutRefunds() {
        Rental r = paidRental(LocalDate.of(2026, 12, 5));
        r.setPaymentStatus("failed");
        r.setStatus("cancelled");
        r.setCancelReason("payment_timeout");
        when(availability.remaining(any(), any(), any(), any(), any())).thenReturn(0);

        service.confirmPaymentSuccess("R-PAID");

        assertEquals("cancelled", r.getStatus());
        ArgumentCaptor<Refund> cap = ArgumentCaptor.forClass(Refund.class);
        verify(refundRepo).save(cap.capture());
        assertEquals(815_000L, cap.getValue().getAmount());
    }

    // ------------------------------------------------------------------ huy don

    @Test
    @DisplayName("Huy som (con hon 24h): mien phi, hoan toan bo")
    void earlyCancelFree() {
        Rental r = paidRental(LocalDate.of(2026, 12, 10));
        RentalService.CancelQuote q = service.cancelPreview(2L, r.getId());
        assertEquals("renter_cancel", q.reason());
        assertEquals(0L, q.fee());
        assertEquals(815_000L, q.refund());
    }

    @Test
    @DisplayName("Huy muon (duoi 24h truoc ngay nhan): mat 50% tien thue cho chu do, hoan phan con lai")
    void lateCancelFee() {
        Rental r = paidRental(LocalDate.of(2026, 12, 2)); // nhan 00:00 ngay 02/12, gio la 10:00 ngay 01/12
        RentalStatusRequest req = new RentalStatusRequest();
        req.setAction("CANCEL");

        service.updateStatus(2L, r.getId(), req);

        assertEquals("cancelled", r.getStatus());
        assertEquals("late_cancel", r.getCancelReason());
        assertEquals(150_000L, r.getCancelFee());
        ArgumentCaptor<Payout> payout = ArgumentCaptor.forClass(Payout.class);
        verify(payoutRepo).save(payout.capture());
        assertEquals(150_000L, payout.getValue().getAmount());
        assertEquals("released", payout.getValue().getStatus());
        ArgumentCaptor<Refund> refund = ArgumentCaptor.forClass(Refund.class);
        verify(refundRepo).save(refund.capture());
        assertEquals(815_000L - 150_000L, refund.getValue().getAmount());
    }

    @Test
    @DisplayName("Chu do tu choi don da tra tien: hoan toan bo, xoa Payout")
    void ownerRejectRefundsAll() {
        Rental r = paidRental(LocalDate.of(2026, 12, 10));
        Payout p = new Payout();
        when(payoutRepo.findByRental_Id("R-PAID")).thenReturn(Optional.of(p));
        RentalStatusRequest req = new RentalStatusRequest();
        req.setAction("REJECT");

        service.updateStatus(1L, r.getId(), req);

        assertEquals("owner_reject", r.getCancelReason());
        verify(payoutRepo).delete(p);
        ArgumentCaptor<Refund> refund = ArgumentCaptor.forClass(Refund.class);
        verify(refundRepo).save(refund.capture());
        assertEquals(815_000L, refund.getValue().getAmount());
    }

    @Test
    @DisplayName("Khach khong den nhan: chi bao duoc tu ngay bat dau thue")
    void noShowTooEarly() {
        Rental r = paidRental(LocalDate.of(2026, 12, 5));
        r.setStatus("confirmed");
        RentalStatusRequest req = new RentalStatusRequest();
        req.setAction("NO_SHOW");
        assertThrows(BadRequestException.class, () -> service.updateStatus(1L, r.getId(), req));
    }

    @Test
    @DisplayName("Khach khong den nhan: chu do nhan 50% tien thue")
    void noShowFee() {
        Rental r = paidRental(LocalDate.of(2026, 11, 30));
        r.setStatus("confirmed");
        RentalStatusRequest req = new RentalStatusRequest();
        req.setAction("NO_SHOW");

        service.updateStatus(1L, r.getId(), req);

        assertEquals("no_show", r.getCancelReason());
        assertEquals(150_000L, r.getCancelFee());
    }

    @Test
    @DisplayName("Nguoi thue khong duoc dung thao tac cua chu do")
    void renterCannotConfirm() {
        Rental r = paidRental(LocalDate.of(2026, 12, 10));
        RentalStatusRequest req = new RentalStatusRequest();
        req.setAction("CONFIRM");
        assertThrows(BadRequestException.class, () -> service.updateStatus(2L, r.getId(), req));
    }

    // ------------------------------------------------------------------ chong bom hang

    @Test
    @DisplayName("Bom 3 lan trong 30 ngay: bi chan dat don moi")
    void flakyRenterBlocked() {
        when(rentalRepo.countByRenter_IdAndCancelReasonInAndCancelledAtAfter(eq(2L), anyCollection(), any()))
                .thenReturn(3L);
        assertThrows(BadRequestException.class,
                () -> service.create(2L, request("bank", "pickup", null), "127.0.0.1"));
    }

    @Test
    @DisplayName("Tu huy don qua han thanh toan: huy, nha lich, khong tao hoan tien (chua tra tien)")
    void expireUnpaid() {
        Rental r = paidRental(LocalDate.of(2026, 12, 10));
        r.setPaymentStatus("pending");
        r.setStatus("pending_payment");
        when(rentalRepo.findByStatusAndCreatedAtBefore(eq("pending_payment"), any())).thenReturn(List.of(r));

        int n = service.expireUnpaid();

        assertEquals(1, n);
        assertEquals("cancelled", r.getStatus());
        assertEquals("payment_timeout", r.getCancelReason());
        assertEquals("failed", r.getPaymentStatus());
        verify(refundRepo, never()).save(any());
        verify(notifications).notify(eq(2L), anyString(), eq("RENTAL_EXPIRED"));
    }

    // ------------------------------------------------------------------ anh bang chung

    @Test
    @DisplayName("Giao do ma khong co anh: bi tu choi")
    void deliverNeedsPhoto() {
        Rental r = paidRental(LocalDate.of(2026, 12, 10));
        r.setStatus("confirmed");
        RentalStatusRequest req = new RentalStatusRequest();
        req.setAction("DELIVERED");
        assertThrows(BadRequestException.class, () -> service.updateStatus(1L, r.getId(), req));
        assertEquals("confirmed", r.getStatus());
    }

    @Test
    @DisplayName("Giao do co anh: luu bang chung va chuyen sang item_received")
    void deliverWithPhoto() {
        Rental r = paidRental(LocalDate.of(2026, 12, 10));
        r.setStatus("confirmed");
        RentalStatusRequest req = new RentalStatusRequest();
        req.setAction("DELIVERED");
        req.setEvidenceUrls(List.of("/uploads/a.jpg", "/uploads/b.jpg"));
        req.setNote("Xuoc nhe goc trai");

        service.updateStatus(1L, r.getId(), req);

        assertEquals("item_received", r.getStatus());
        ArgumentCaptor<RentalEvidence> cap = ArgumentCaptor.forClass(RentalEvidence.class);
        verify(evidenceRepo).save(cap.capture());
        assertEquals("delivered", cap.getValue().getStep());
        assertEquals("/uploads/a.jpg\n/uploads/b.jpg", cap.getValue().getUrls());
    }

    @Test
    @DisplayName("Hoan tat don: giai ngan tien thue + phi giao, tao khoan hoan coc")
    void releaseRefundsDeposit() {
        Rental r = paidRental(LocalDate.of(2026, 11, 20));
        r.setStatus("returned");
        r.setDeliveryFee(60_000L);
        Payout p = new Payout();
        p.setStatus("held");
        when(payoutRepo.findByRental_Id("R-PAID")).thenReturn(Optional.of(p));
        RentalStatusRequest req = new RentalStatusRequest();
        req.setAction("RELEASE");

        service.updateStatus(1L, r.getId(), req);

        assertEquals("deposit_refunded", r.getStatus());
        assertEquals("released", p.getStatus());
        assertEquals(300_000L + 60_000L, p.getAmount());
        ArgumentCaptor<Refund> refund = ArgumentCaptor.forClass(Refund.class);
        verify(refundRepo).save(refund.capture());
        assertEquals(500_000L, refund.getValue().getAmount());
    }
}
