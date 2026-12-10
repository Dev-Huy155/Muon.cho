package backend.EventKit_main.service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import backend.EventKit_main.dto.owner.BankStepRequest;
import backend.EventKit_main.dto.owner.VietText;
import backend.EventKit_main.entity.OwnerProfile;
import backend.EventKit_main.entity.Refund;
import backend.EventKit_main.entity.RenterBank;
import backend.EventKit_main.entity.User;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.OwnerProfileRepository;
import backend.EventKit_main.repository.RefundRepository;
import backend.EventKit_main.repository.RenterBankRepository;
import backend.EventKit_main.repository.UserRepository;

/**
 * Tai khoan nhan hoan tien cua nguoi thue + danh sach khoan hoan cua toi.
 * Luu / doi tai khoan luon can OTP gui ve email (chong bi chiem tai khoan roi doi so TK nhan tien).
 */
@Service
public class RefundAccountService {
    private final RenterBankRepository bankRepository;
    private final OwnerProfileRepository ownerProfileRepository;
    private final RefundRepository refundRepository;
    private final UserRepository userRepository;
    private final OtpService otpService;
    private final NotificationService notificationService;

    public RefundAccountService(RenterBankRepository bankRepository, OwnerProfileRepository ownerProfileRepository,
                                RefundRepository refundRepository, UserRepository userRepository,
                                OtpService otpService, NotificationService notificationService) {
        this.bankRepository = bankRepository;
        this.ownerProfileRepository = ownerProfileRepository;
        this.refundRepository = refundRepository;
        this.userRepository = userRepository;
        this.otpService = otpService;
        this.notificationService = notificationService;
    }

    /** Thong tin tai khoan (cho nguoi dung xem: so TK che bot). */
    @Transactional(readOnly = true)
    public Map<String, Object> mine(Long userId) {
        Bank b = resolve(userId);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("hasBank", b != null);
        if (b != null) {
            m.put("source", b.source());
            m.put("bankBin", b.bin());
            m.put("bankName", b.name());
            m.put("accountNoMasked", mask(b.accountNo()));
            m.put("accountName", b.accountName());
        }
        long pending = refundRepository.findByUser_IdOrderByCreatedAtDesc(userId).stream()
                .filter(r -> "pending".equals(r.getStatus())).mapToLong(r -> r.getAmount() == null ? 0 : r.getAmount()).sum();
        m.put("pendingRefundTotal", pending);
        return m;
    }

    public void sendOtp(Long userId) {
        otpService.sendOtp(user(userId).getEmail(), OwnerProfileService.OTP_CHANGE_BANK);
    }

    @Transactional
    public Map<String, Object> save(Long userId, BankStepRequest req) {
        User user = user(userId);
        String bin = req.getBankBin() == null ? "" : req.getBankBin().trim();
        String bankName = req.getBankName() == null ? "" : req.getBankName().trim();
        String accountNo = req.getAccountNo() == null ? "" : req.getAccountNo().replaceAll("[\\s.-]", "");
        String accountName = VietText.toBankName(req.getAccountName());
        if (!bin.matches("\\d{6}")) throw new BadRequestException("Vui lòng chọn ngân hàng trong danh sách");
        if (bankName.isEmpty() || bankName.length() > 100) throw new BadRequestException("Thiếu tên ngân hàng");
        if (!accountNo.matches("\\d{6,19}")) throw new BadRequestException("Số tài khoản chỉ gồm chữ số, dài 6–19 số");
        if (accountName.length() < 4 || accountName.length() > 50 || !accountName.contains(" "))
            throw new BadRequestException("Tên chủ tài khoản phải ghi đầy đủ họ tên, ví dụ NGUYEN THU HIEN");
        if (req.getOtp() == null || req.getOtp().isBlank())
            throw new BadRequestException("Vui lòng nhập mã OTP đã gửi về email");
        otpService.verify(user.getEmail(), OwnerProfileService.OTP_CHANGE_BANK, req.getOtp().trim());

        RenterBank b = bankRepository.findById(userId).orElseGet(() -> {
            RenterBank n = new RenterBank();
            n.setUserId(userId);
            return n;
        });
        boolean had = b.getAccountNo() != null;
        b.setBankBin(bin);
        b.setBankName(bankName);
        b.setAccountNo(accountNo);
        b.setAccountName(accountName);
        bankRepository.save(b);
        notificationService.notify(userId, (had ? "Tài khoản nhận hoàn tiền vừa được đổi sang " : "Đã lưu tài khoản nhận hoàn tiền ")
                + bankName + " ****" + accountNo.substring(Math.max(0, accountNo.length() - 4))
                + (had ? ". Nếu không phải bạn, hãy đổi mật khẩu ngay." : ""), "BANK_CHANGED");
        return mine(userId);
    }

    /** Cac khoan hoan tien cua toi (dang cho chuyen / da chuyen). */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> myRefunds(Long userId) {
        return refundRepository.findByUser_IdOrderByCreatedAtDesc(userId).stream().map(this::row).toList();
    }

    private Map<String, Object> row(Refund r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId());
        m.put("rentalId", r.getRental().getId());
        m.put("itemTitle", r.getRental().getItem().getTitle());
        m.put("amount", r.getAmount());
        m.put("reason", r.getReason());
        m.put("status", r.getStatus());
        m.put("createdAt", r.getCreatedAt() != null ? r.getCreatedAt().toString() : null);
        m.put("transferredAt", r.getTransferredAt() != null ? r.getTransferredAt().toString() : null);
        m.put("transferNote", r.getTransferNote());
        return m;
    }

    // ------------------------------------------------------------------ dung cho admin

    public record Bank(String source, String bin, String name, String accountNo, String accountName) { }

    /** Tai khoan de hoan tien: uu tien tai khoan nhan hoan tien, neu khong co thi dung tai khoan chu do (neu la chu do). */
    @Transactional(readOnly = true)
    public Bank resolve(Long userId) {
        RenterBank b = bankRepository.findById(userId).orElse(null);
        if (b != null) return new Bank("refund", b.getBankBin(), b.getBankName(), b.getAccountNo(), b.getAccountName());
        OwnerProfile p = ownerProfileRepository.findByUser_Id(userId).orElse(null);
        if (p != null && p.getBankAccountNo() != null && p.getBankBin() != null)
            return new Bank("owner", p.getBankBin(), p.getBankName(), p.getBankAccountNo(), p.getBankAccountName());
        return null;
    }

    private User user(Long userId) {
        return userRepository.findById(userId).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
    }

    private static String mask(String no) {
        if (no == null) return null;
        return "******" + no.substring(Math.max(0, no.length() - 4));
    }
}
