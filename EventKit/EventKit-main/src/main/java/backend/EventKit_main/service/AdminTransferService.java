package backend.EventKit_main.service;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import backend.EventKit_main.entity.OwnerProfile;
import backend.EventKit_main.entity.Payout;
import backend.EventKit_main.entity.Refund;
import backend.EventKit_main.entity.User;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.OwnerProfileRepository;
import backend.EventKit_main.repository.PayoutRepository;
import backend.EventKit_main.repository.RefundRepository;

/**
 * Man hinh "Giai ngan" cua admin: danh sach tien he thong da ghi nhan nhung chua chuyen khoan that.
 *  - payouts: tien thue (+ phi giao, phi huy) phai chuyen cho chu do
 *  - refunds: tien coc / tien huy don phai hoan cho nguoi thue
 * Admin chuyen khoan bang app ngan hang roi bam "Da chuyen" kem ghi chu (ma giao dich / link anh bien lai).
 */
@Service
public class AdminTransferService {
    private final PayoutRepository payoutRepository;
    private final RefundRepository refundRepository;
    private final OwnerProfileRepository ownerProfileRepository;
    private final NotificationService notificationService;
    private final RefundAccountService refundAccountService;
    private final WalletService walletService;
    private final Clock clock;

    public AdminTransferService(PayoutRepository payoutRepository, RefundRepository refundRepository,
                                OwnerProfileRepository ownerProfileRepository, NotificationService notificationService,
                                RefundAccountService refundAccountService, WalletService walletService, Clock clock) {
        this.refundAccountService = refundAccountService;
        this.walletService = walletService;
        this.payoutRepository = payoutRepository;
        this.refundRepository = refundRepository;
        this.ownerProfileRepository = ownerProfileRepository;
        this.notificationService = notificationService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> pending() {
        List<Map<String, Object>> payouts = new ArrayList<>();
        long payoutTotal = 0;
        for (Payout p : payoutRepository.findByStatusAndTransferredAtIsNullOrderByReleasedAtAsc("released")) {
            User owner = p.getOwner();
            OwnerProfile prof = ownerProfileRepository.findByUser_Id(owner.getId()).orElse(null);
            String bank = prof == null ? null : prof.getBankAccount();
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", p.getId());
            m.put("rentalId", p.getRental().getId());
            m.put("itemTitle", p.getRental().getItem().getTitle());
            m.put("amount", p.getAmount());
            m.put("toName", owner.getFullName());
            m.put("toPhone", owner.getPhone());
            m.put("toEmail", owner.getEmail());
            m.put("bankAccount", bank);
            // Du lieu tach rieng de admin tao ma VietQR (quet bang app ngan hang)
            if (prof != null && prof.getBankAccountNo() != null) {
                m.put("bankBin", prof.getBankBin());
                m.put("bankName", prof.getBankName());
                m.put("bankAccountNo", prof.getBankAccountNo());
                m.put("bankAccountName", prof.getBankAccountName());
                m.put("bankNameMatches", backend.EventKit_main.dto.owner.VietText.toBankName(owner.getFullName())
                        .equals(prof.getBankAccountName()));
            }
            m.put("note", "cancelled".equals(p.getRental().getStatus()) ? "Phí hủy đơn" : "Tiền thuê + phí giao");
            m.put("since", p.getReleasedAt() != null ? p.getReleasedAt().toString() : null);
            payouts.add(m);
            payoutTotal += p.getAmount() == null ? 0 : p.getAmount();
        }

        // "Hoan nguoi thue" = cac yeu cau rut tu vi Muon.Cho (tien hoan da vao vi, khach tu bam rut)
        List<Map<String, Object>> refunds = walletService.pendingWithdrawals();
        long refundTotal = refunds.stream().mapToLong(m -> ((Number) m.get("amount")).longValue()).sum();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("payouts", payouts);
        out.put("refunds", refunds);
        out.put("payoutTotal", payoutTotal);
        out.put("refundTotal", refundTotal);
        return out;
    }

    @Transactional
    public void markPayoutTransferred(String payoutId, String note) {
        Payout p = payoutRepository.findById(payoutId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy khoản giải ngân"));
        if (!"released".equals(p.getStatus())) throw new BadRequestException("Khoản này chưa được giải ngân trong hệ thống");
        if (p.getTransferredAt() != null) throw new BadRequestException("Khoản này đã được đánh dấu chuyển khoản");
        p.setTransferredAt(LocalDateTime.now(clock));
        p.setTransferNote(clean(note));
        payoutRepository.save(p);
        notificationService.notify(p.getOwner().getId(), "Đã chuyển " + p.getAmount() + "đ cho đơn "
                + p.getRental().getId() + " vào tài khoản của bạn", "PAYOUT_TRANSFERRED");
    }

    @Transactional
    public void markRefundTransferred(String refundId, String note) {
        if (refundId != null && refundId.startsWith("W-")) { // yeu cau rut vi
            walletService.markTransferred(refundId, note);
            return;
        }
        Refund r = refundRepository.findById(refundId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy khoản hoàn tiền"));
        if (!"pending".equals(r.getStatus())) throw new BadRequestException("Khoản này đã được đánh dấu chuyển khoản");
        r.setStatus("transferred");
        r.setTransferredAt(LocalDateTime.now(clock));
        r.setTransferNote(clean(note));
        refundRepository.save(r);
        notificationService.notify(r.getUser().getId(), "Đã hoàn " + r.getAmount() + "đ cho đơn "
                + r.getRental().getId() + " (" + r.getReason() + ")", "REFUND_TRANSFERRED");
    }

    private static String clean(String note) {
        if (note == null || note.isBlank()) throw new BadRequestException("Nhập mã giao dịch hoặc ghi chú chuyển khoản");
        String t = note.trim();
        return t.length() > 500 ? t.substring(0, 500) : t;
    }
}
