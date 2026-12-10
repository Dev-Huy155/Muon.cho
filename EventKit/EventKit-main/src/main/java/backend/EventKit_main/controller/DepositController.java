package backend.EventKit_main.controller;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import backend.EventKit_main.security.CurrentUser;
import backend.EventKit_main.service.DepositService;

import org.springframework.http.HttpStatus;

import java.util.*;

@RestController
@RequestMapping("/api/rentals/{rid}/deposit")
public class DepositController {
    private final DepositService svc;
    private final CurrentUser me;
    private final JdbcTemplate jdbc;
    public DepositController(DepositService svc, CurrentUser me, JdbcTemplate jdbc) { this.svc = svc; this.me = me; this.jdbc = jdbc; }

    public record ClaimReq(Long amount, String reason, String evidenceUrls) {}
    public record RespondReq(Boolean accept, String message) {}
    public record ResolveReq(Long finalDeduct, String note) {}

    @GetMapping
    public Map<String, Object> view(@PathVariable String rid, Authentication auth) {
        long uid = me.id(auth);
        List<Map<String, Object>> r = jdbc.queryForList(
            "SELECT r.renter_id, i.owner_id, r.deposit, r.deposit_status, r.returned_at FROM RENTALS r JOIN ITEMS i ON i.item_id=r.item_id WHERE r.rental_id=?", rid);
        if (r.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không có đơn");
        long renter = ((Number) r.get(0).get("RENTER_ID")).longValue(), owner = ((Number) r.get(0).get("OWNER_ID")).longValue();
        if (uid != renter && uid != owner && !me.isAdmin(auth)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không có quyền");
        Map<String, Object> out = new LinkedHashMap<>(r.get(0));
        out.put("claim", jdbc.queryForList("SELECT * FROM DEPOSIT_CLAIMS WHERE rental_id=?", rid));
        out.put("ledger", jdbc.queryForList("SELECT entry_type, amount, note, created_at FROM DEPOSIT_LEDGER WHERE rental_id=? ORDER BY ledger_id", rid));
        return out;
    }

    @PostMapping("/claim")
    public Map<String, Object> claim(@PathVariable String rid, @RequestBody ClaimReq b, Authentication auth) {
        svc.claim(rid, me.id(auth), b.amount() == null ? 0 : b.amount(), b.reason(), b.evidenceUrls());
        return Map.of("ok", true);
    }

    @PostMapping("/respond")
    public Map<String, Object> respond(@PathVariable String rid, @RequestBody RespondReq b, Authentication auth) {
        svc.respond(rid, me.id(auth), Boolean.TRUE.equals(b.accept()), b.message());
        return Map.of("ok", true);
    }

    @PostMapping("/admin-resolve")
    public Map<String, Object> resolve(@PathVariable String rid, @RequestBody ResolveReq b, Authentication auth) {
        if (!me.isAdmin(auth)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ admin");
        svc.adminResolve(rid, me.id(auth), b.finalDeduct() == null ? 0 : b.finalDeduct(), b.note());
        return Map.of("ok", true);
    }
}
