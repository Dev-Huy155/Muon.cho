package backend.EventKit_main.service;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import backend.EventKit_main.dto.owner.VietText;
import backend.EventKit_main.entity.Payout;
import backend.EventKit_main.entity.Refund;
import backend.EventKit_main.entity.User;
import backend.EventKit_main.entity.WalletTxn;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.PayoutRepository;
import backend.EventKit_main.repository.RefundRepository;
import backend.EventKit_main.repository.UserRepository;
import backend.EventKit_main.repository.WalletTxnRepository;

/**
 * Vi Muon.Cho cua nguoi thue.
 * - Moi khoan hoan (coc, huy don) cong vao vi + thong bao "vao Tai khoan -> Vi de rut".
 * - Nguoi thue tu bam rut ve tai khoan ngan hang da khai (OTP) -> yeu cau cho admin.
 * - Admin chuyen that (VietQR + ma giao dich), duyet mo phong, hoac tu choi (tien tra lai vi).
 * - app.wallet.auto-simulate=true: lenh rut tu duyet mo phong ngay (de demo).
 */
@Service
public class WalletService {
    // Mot vi cho moi nguoi dung: nguoi thue nhan tien hoan, chu do nhan tien thue (creditPayout).
    public static final long MIN_WITHDRAW = 10_000;

    private final WalletTxnRepository txnRepository;
    private final RefundRepository refundRepository;
    private final PayoutRepository payoutRepository;
    private final UserRepository userRepository;
    private final RefundAccountService refundAccountService;
    private final NotificationService notificationService;
    private final Clock clock;

    @Value("${app.wallet.auto-simulate:${WALLET_AUTO_SIMULATE:false}}")
    private boolean autoSimulate;

    public WalletService(WalletTxnRepository txnRepository, RefundRepository refundRepository,
                         PayoutRepository payoutRepository, UserRepository userRepository,
                         RefundAccountService refundAccountService,
                         NotificationService notificationService, Clock clock) {
        this.txnRepository = txnRepository;
        this.refundRepository = refundRepository;
        this.payoutRepository = payoutRepository;
        this.userRepository = userRepository;
        this.refundAccountService = refundAccountService;
        this.notificationService = notificationService;
        this.clock = clock;
    }

    // ------------------------------------------------------------------ cong vao vi

    /** Goi ngay sau khi tao Refund: chuyen khoan hoan thanh so du vi. */
    @Transactional
    public void creditRefund(Refund rf) {
        if (rf.getAmount() == null || rf.getAmount() <= 0 || txnRepository.existsByRefundId(rf.getId())) return;
        WalletTxn t = new WalletTxn();
        t.setUser(rf.getUser());
        t.setType(WalletTxn.CREDIT);
        t.setAmount(rf.getAmount());
        t.setStatus("done");
        t.setRentalId(rf.getRental().getId());
        t.setRefundId(rf.getId());
        t.setNote(rf.getReason());
        t.setProcessedAt(LocalDateTime.now(clock));
        txnRepository.save(t);
        rf.setStatus("wallet");
        rf.setTransferredAt(LocalDateTime.now(clock));
        rf.setTransferNote("Vào ví Mượn.Chợ");
        refundRepository.save(rf);
        notificationService.notify(rf.getUser().getId(), vnd(rf.getAmount()) + " (" + rf.getReason()
                + ") đã được hoàn về ví Mượn.Chợ của bạn. Vào Tài khoản → Ví để rút về ngân hàng.", "WALLET_CREDIT");
    }

    /**
     * Goi moi khi mot khoan giai ngan chuyen sang "released": cong phan chua vao vi cho chu do.
     * Goi lai voi so tien lon hon (vd chot coc co khau tru) thi chi cong phan chenh lech.
     */
    @Transactional
    public void creditPayout(Payout p) {
        if (p == null || p.getAmount() == null || !"released".equals(p.getStatus())) return;
        long diff = p.getAmount() - nz(txnRepository.creditedForPayout(p.getId()));
        if (diff <= 0) return;
        String rentalId = p.getRental() != null ? p.getRental().getId() : null;
        boolean cancelled = p.getRental() != null && "cancelled".equals(p.getRental().getStatus());
        WalletTxn t = new WalletTxn();
        t.setUser(p.getOwner());
        t.setType(WalletTxn.CREDIT);
        t.setAmount(diff);
        t.setStatus("done");
        t.setRentalId(rentalId);
        t.setPayoutId(p.getId());
        t.setNote((cancelled ? "Phí hủy đơn " : "Tiền thuê đơn ") + rentalId);
        t.setProcessedAt(LocalDateTime.now(clock));
        txnRepository.save(t);
        p.setTransferredAt(LocalDateTime.now(clock));
        p.setTransferNote("Vào ví Mượn.Chợ");
        payoutRepository.save(p);
        notificationService.notify(p.getOwner().getId(), vnd(diff) + " (" + t.getNote()
                + ") đã về ví Mượn.Chợ của bạn. Vào Tài khoản → Ví để rút về ngân hàng.", "WALLET_CREDIT");
    }

    // ------------------------------------------------------------------ nguoi thue

    @Transactional(readOnly = true)
    public Map<String, Object> summary(Long userId) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("balance", nz(txnRepository.balance(userId)));
        m.put("pendingWithdraw", nz(txnRepository.pendingWithdraw(userId)));
        m.put("minWithdraw", MIN_WITHDRAW);
        m.put("autoSimulate", autoSimulate);
        m.put("bank", refundAccountService.mine(userId));
        List<Map<String, Object>> txns = new ArrayList<>();
        for (WalletTxn t : txnRepository.findTop100ByUser_IdOrderByCreatedAtDesc(userId)) txns.add(row(t));
        m.put("txns", txns);
        return m;
    }

    @Transactional
    public Map<String, Object> withdraw(Long userId, Long amountReq) {
        txnRepository.lockUser(userId); // tuan tu hoa cac lenh rut cua cung mot nguoi
        long balance = nz(txnRepository.balance(userId));
        long amount = amountReq == null ? balance : amountReq;
        if (balance <= 0) throw new BadRequestException("Ví chưa có tiền để rút");
        if (amount <= 0) throw new BadRequestException("Số tiền rút phải lớn hơn 0");
        if (amount > balance) throw new BadRequestException("Số dư chỉ còn " + vnd(balance));
        if (amount < MIN_WITHDRAW && amount != balance)
            throw new BadRequestException("Rút tối thiểu " + vnd(MIN_WITHDRAW) + " (hoặc rút hết số dư)");
        RefundAccountService.Bank bank = refundAccountService.resolve(userId);
        if (bank == null)
            throw new BadRequestException("Hãy thêm tài khoản ngân hàng nhận tiền trước khi rút (Tài khoản → Ví)");

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
        WalletTxn t = new WalletTxn();
        t.setUser(user);
        t.setType(WalletTxn.WITHDRAW);
        t.setAmount(amount);
        t.setStatus("pending");
        t.setNote("Rút về " + bank.name() + " ****" + last4(bank.accountNo()));
        t.setBankBin(bank.bin());
        t.setBankName(bank.name());
        t.setAccountNo(bank.accountNo());
        t.setAccountName(bank.accountName());
        txnRepository.save(t);

        if (autoSimulate) {
            finish(t, "MÔ PHỎNG (tự duyệt)", true);
        } else {
            notificationService.notify(userId, "Đã nhận yêu cầu rút " + vnd(amount) + " về " + bank.name() + " ****"
                    + last4(bank.accountNo()) + ". Tiền sẽ được chuyển trong giờ làm việc.", "WALLET_WITHDRAW");
        }
        return summary(userId);
    }

    // ------------------------------------------------------------------ admin

    /** Yeu cau rut dang cho chuyen (cung dang du lieu voi danh sach "Hoan nguoi thue" cu de admin quet VietQR). */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> pendingWithdrawals() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (WalletTxn t : txnRepository.findByTypeAndStatusOrderByCreatedAtAsc(WalletTxn.WITHDRAW, "pending")) {
            User u = t.getUser();
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", t.getId());
            m.put("rentalId", null);
            m.put("itemTitle", "Rút tiền từ ví");
            m.put("amount", t.getAmount());
            m.put("toName", u.getFullName());
            m.put("toPhone", u.getPhone());
            m.put("toEmail", u.getEmail());
            m.put("bankBin", t.getBankBin());
            m.put("bankName", t.getBankName());
            m.put("bankAccountNo", t.getAccountNo());
            m.put("bankAccountName", t.getAccountName());
            m.put("bankAccount", t.getBankName() + " — " + t.getAccountNo() + " — " + t.getAccountName());
            m.put("bankNameMatches", VietText.toBankName(u.getFullName()).equals(t.getAccountName()));
            m.put("note", "Rút ví " + t.getId());
            m.put("since", t.getCreatedAt() != null ? t.getCreatedAt().toString() : null);
            m.put("kind", "withdraw");
            out.add(m);
        }
        return out;
    }

    @Transactional
    public void markTransferred(String txnId, String note) {
        if (note == null || note.isBlank()) throw new BadRequestException("Nhập mã giao dịch ngân hàng");
        finish(pending(txnId), note.trim(), false);
    }

    @Transactional
    public void simulate(String txnId) {
        finish(pending(txnId), "MÔ PHỎNG", true);
    }

    @Transactional
    public void reject(String txnId, String reason) {
        WalletTxn t = pending(txnId);
        String why = reason == null || reason.isBlank() ? "Thông tin tài khoản không hợp lệ" : reason.trim();
        t.setStatus("rejected");
        t.setTransferNote(why.length() > 500 ? why.substring(0, 500) : why);
        t.setProcessedAt(LocalDateTime.now(clock));
        txnRepository.save(t);
        notificationService.notify(t.getUser().getId(), "Yêu cầu rút " + vnd(t.getAmount()) + " bị từ chối: " + why
                + ". Tiền đã trả lại ví, kiểm tra tài khoản nhận rồi rút lại.", "WALLET_WITHDRAW");
    }

    // ------------------------------------------------------------------ noi bo

    private WalletTxn pending(String txnId) {
        WalletTxn t = txnRepository.findById(txnId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy yêu cầu rút " + txnId));
        if (!WalletTxn.WITHDRAW.equals(t.getType()) || !"pending".equals(t.getStatus()))
            throw new BadRequestException("Yêu cầu này đã được xử lý");
        return t;
    }

    private void finish(WalletTxn t, String note, boolean simulated) {
        t.setStatus("done");
        t.setTransferNote(note.length() > 500 ? note.substring(0, 500) : note);
        t.setSimulated(simulated ? 1 : 0);
        t.setProcessedAt(LocalDateTime.now(clock));
        txnRepository.save(t);
        notificationService.notify(t.getUser().getId(), (simulated ? "[Mô phỏng] " : "") + "Đã chuyển " + vnd(t.getAmount())
                + " từ ví về " + t.getBankName() + " ****" + last4(t.getAccountNo())
                + (simulated ? "" : " (mã giao dịch " + t.getTransferNote() + ")"), "WALLET_WITHDRAW");
    }

    private Map<String, Object> row(WalletTxn t) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId());
        m.put("type", t.getType());
        m.put("amount", t.getAmount());
        m.put("status", t.getStatus());
        m.put("rentalId", t.getRentalId());
        m.put("note", t.getNote());
        m.put("transferNote", t.getTransferNote());
        m.put("simulated", t.getSimulated() != null && t.getSimulated() == 1);
        m.put("createdAt", t.getCreatedAt() != null ? t.getCreatedAt().toString() : null);
        m.put("processedAt", t.getProcessedAt() != null ? t.getProcessedAt().toString() : null);
        return m;
    }

    private static long nz(Long v) { return v == null ? 0 : v; }

    private static String last4(String no) { return no == null ? "" : no.substring(Math.max(0, no.length() - 4)); }

    static String vnd(Long v) { return String.format("%,d", v == null ? 0 : v).replace(',', '.') + "đ"; }
}
