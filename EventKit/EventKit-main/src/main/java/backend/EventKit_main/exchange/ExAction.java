package backend.EventKit_main.exchange;

/** Hành động người dùng/hệ thống có thể thực hiện. Đường dẫn API = slug(). */
public enum ExAction {
    ACCEPT("accept"), REJECT("reject"), CANCEL("cancel"),
    SIGN("sign"), PAY_DEPOSIT("pay-deposit"), CONFIRM_RECEIVED("received"),
    CLOSE("close"),              // đổi tạm: xác nhận đã nhận lại đồ của mình; đổi hẳn: xác nhận hài lòng
    OPEN_DISPUTE("dispute"), RESOLVE("resolve"),
    EXPIRE("expire"), AUTO_CLOSE("auto-close");

    private final String slug;
    ExAction(String slug) { this.slug = slug; }
    public String slug() { return slug; }

    public static ExAction fromSlug(String s) {
        for (ExAction a : values()) if (a.slug.equals(s)) return a;
        throw new IllegalArgumentException("Hành động không tồn tại: " + s);
    }
}
