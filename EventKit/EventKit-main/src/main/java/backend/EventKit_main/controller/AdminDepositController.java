package backend.EventKit_main.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import backend.EventKit_main.security.CurrentUser;

@RestController
@RequestMapping("/api/admin/deposit-disputes")
public class AdminDepositController {
	private final JdbcTemplate jdbc;
	private final CurrentUser me;

	public AdminDepositController(JdbcTemplate jdbc, CurrentUser me) {
		this.jdbc = jdbc;
		this.me = me;
	}

	@GetMapping
	public List<Map<String, Object>> list(Authentication auth) {
		if (!me.isAdmin(auth)) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ admin");
		}

		return jdbc.queryForList("SELECT r.rental_id, r.deposit, r.deposit_status, c.amount AS claim_amount, c.reason "
				+ "FROM RENTALS r LEFT JOIN DEPOSIT_CLAIMS c ON c.rental_id = r.rental_id "
				+ "WHERE r.deposit_status = 'disputed' ORDER BY r.rental_id");
	}
}
