package backend.EventKit_main.exchange;

/** Trạng thái giao dịch trao đổi. Giá trị lưu DB = tên viết thường (xem EXCHANGES.status). */
public enum ExStatus {
    PROPOSED, ACCEPTED, SIGNED, FUNDED, IN_EXCHANGE, DISPUTED, SETTLED, REJECTED, CANCELLED, EXPIRED;

    public String db() { return name().toLowerCase(); }

    public static ExStatus of(String s) {
        if (s == null) throw new IllegalArgumentException("status null");
        return valueOf(s.toUpperCase());
    }

    /** Trạng thái kết thúc: không còn chuyển đi đâu nữa. */
    public boolean terminal() {
        return this == SETTLED || this == REJECTED || this == CANCELLED || this == EXPIRED;
    }
}
