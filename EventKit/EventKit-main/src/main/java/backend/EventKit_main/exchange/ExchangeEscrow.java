package backend.EventKit_main.exchange;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Ký quỹ cho trao đổi. BẢN MÔ PHỎNG: chỉ ghi sổ cái EXCHANGE_LEDGER, KHÔNG chuyển tiền thật.
 * Khi tích hợp cổng thanh toán, thay nội dung 3 hàm này (hold: thu tiền; refund: hoàn; payout: chuyển cho bên nhận)
 * mà không phải sửa ExchangeService. Hold nên trả về trạng thái chờ nếu cổng thanh toán xử lý bất đồng bộ.
 */
@Component
public class ExchangeEscrow {
    private final JdbcTemplate jdbc;
    public ExchangeEscrow(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    private void write(String exchangeId, long userId, String type, long amount, String note) {
        if (amount <= 0) return;
        jdbc.update("INSERT INTO EXCHANGE_LEDGER(exchange_id, user_id, entry_type, amount, note) VALUES (?,?,?,?,?)",
            exchangeId, userId, type, amount, note);
    }

    public void hold(String exchangeId, long userId, long amount, String note)   { write(exchangeId, userId, "HOLD", amount, note); }
    public void refund(String exchangeId, long userId, long amount, String note) { write(exchangeId, userId, "REFUND", amount, note); }
    public void payout(String exchangeId, long userId, long amount, String note) { write(exchangeId, userId, "PAYOUT", amount, note); }

    /** Số tiền user còn đang bị giữ = tổng HOLD - tổng REFUND. */
    public long heldBy(String exchangeId, long userId) {
        Number n = jdbc.queryForObject(
            "SELECT NVL(SUM(CASE entry_type WHEN 'HOLD' THEN amount WHEN 'REFUND' THEN -amount ELSE 0 END), 0) " +
            "FROM EXCHANGE_LEDGER WHERE exchange_id = ? AND user_id = ?", Number.class, exchangeId, userId);
        return n == null ? 0 : n.longValue();
    }
}
