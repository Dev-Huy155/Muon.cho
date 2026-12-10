package backend.EventKit_main.exchange;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Tác vụ định kỳ (cần @EnableScheduling). MẶC ĐỊNH TẮT: bật bằng eventkit.exchange.auto-jobs=true sau khi đã test.
 * Mỗi giao dịch xử lý trong transaction riêng (systemAct) nên một giao dịch lỗi không làm hỏng các giao dịch khác.
 * Không có tác vụ nào tự chuyển quyền sở hữu hay tự tịch thu cọc.
 */
@Component
public class ExchangeJobs {
    private final ExchangeService svc;
    @Value("${eventkit.exchange.auto-jobs:false}")
    private boolean enabled;

    public ExchangeJobs(ExchangeService svc) { this.svc = svc; }

    @Scheduled(fixedDelay = 900_000)
    public void run() {
        if (!enabled) return;
        for (String id : svc.idsToExpire()) {
            try { svc.systemAct(id, ExAction.EXPIRE); } catch (Exception ignore) { }
        }
        for (String id : svc.idsToAutoClose()) {
            try { svc.systemAct(id, ExAction.AUTO_CLOSE); } catch (Exception ignore) { }
        }
    }
}
