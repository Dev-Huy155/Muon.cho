package backend.EventKit_main.exchange;

import java.util.*;

import static backend.EventKit_main.exchange.ExAction.*;
import static backend.EventKit_main.exchange.ExStatus.*;

/**
 * NGUỒN DUY NHẤT của luồng trạng thái. Mọi API đều đi qua đây; không có chỗ nào khác tự đổi status.
 * Bảng EXCHANGE_TRANSITIONS trong SQL v6 phải khớp với edges() (tools/check_flow.py kiểm tra).
 *
 * both = true: cả hai bên đều phải thực hiện hành động; mỗi lần chỉ ghi nhận phần của người bấm,
 *              khi đủ cả hai mới chuyển trạng thái.
 */
public final class ExchangeFlow {
    private ExchangeFlow() { }

    public enum Actor { PROPOSER, RECEIVER, ADMIN, SYSTEM }

    public record Rule(ExStatus from, ExAction action, ExStatus to, Set<Actor> actors, boolean both) { }

    private static Rule one(ExStatus from, ExAction a, ExStatus to, Actor... who) {
        return new Rule(from, a, to, EnumSet.copyOf(Arrays.asList(who)), false);
    }
    private static Rule both(ExStatus from, ExAction a, ExStatus to) {
        return new Rule(from, a, to, EnumSet.of(Actor.PROPOSER, Actor.RECEIVER), true);
    }

    public static final List<Rule> RULES = List.of(
        one(PROPOSED,    ACCEPT,          ACCEPTED,    Actor.RECEIVER),
        one(PROPOSED,    REJECT,          REJECTED,    Actor.RECEIVER),
        one(PROPOSED,    CANCEL,          CANCELLED,   Actor.PROPOSER),
        one(PROPOSED,    EXPIRE,          EXPIRED,     Actor.SYSTEM),

        both(ACCEPTED,   SIGN,            SIGNED),
        one(ACCEPTED,    CANCEL,          CANCELLED,   Actor.PROPOSER, Actor.RECEIVER),

        both(SIGNED,     PAY_DEPOSIT,     FUNDED),
        one(SIGNED,      CANCEL,          CANCELLED,   Actor.PROPOSER, Actor.RECEIVER),

        both(FUNDED,     CONFIRM_RECEIVED, IN_EXCHANGE),
        one(FUNDED,      CANCEL,          CANCELLED,   Actor.PROPOSER, Actor.RECEIVER),   // chỉ khi chưa ai xác nhận nhận hàng
        one(FUNDED,      OPEN_DISPUTE,    DISPUTED,    Actor.PROPOSER, Actor.RECEIVER),

        both(IN_EXCHANGE, CLOSE,          SETTLED),
        one(IN_EXCHANGE, AUTO_CLOSE,      SETTLED,     Actor.SYSTEM),                     // chỉ đổi hẳn, sau thời gian bảo hành
        one(IN_EXCHANGE, OPEN_DISPUTE,    DISPUTED,    Actor.PROPOSER, Actor.RECEIVER),

        one(DISPUTED,    RESOLVE,         SETTLED,     Actor.ADMIN)
    );

    public static Optional<Rule> find(ExStatus from, ExAction action) {
        for (Rule r : RULES) if (r.from() == from && r.action() == action) return Optional.of(r);
        return Optional.empty();
    }

    /** Tập cạnh from->to (so khớp với SQL). */
    public static SortedSet<String> edges() {
        SortedSet<String> out = new TreeSet<>();
        for (Rule r : RULES) out.add(r.from().db() + "->" + r.to().db());
        return out;
    }

    /** Hành động còn hợp lệ cho một vai trò ở trạng thái hiện tại (UI chỉ hiện nút trong danh sách này). */
    public static List<ExAction> allowed(ExStatus from, Actor role, String kind) {
        List<ExAction> out = new ArrayList<>();
        for (Rule r : RULES) {
            if (r.from() != from || !r.actors().contains(role)) continue;
            if (r.action() == AUTO_CLOSE || r.action() == EXPIRE) continue;           // chỉ hệ thống
            if (r.action() == RESOLVE && role != Actor.ADMIN) continue;
            out.add(r.action());
        }
        return out;
    }

    /** Tên bước ghi trong EXCHANGE_STEPS cho hành động "cả hai cùng làm". */
    public static String stepFor(ExAction a, String kind) {
        switch (a) {
            case SIGN: return "sign";
            case PAY_DEPOSIT: return "deposit";
            case CONFIRM_RECEIVED: return "received";
            case CLOSE: return "temp".equals(kind) ? "returned" : "close_ok";
            default: throw new IllegalArgumentException("Hành động không có bước: " + a);
        }
    }
}
