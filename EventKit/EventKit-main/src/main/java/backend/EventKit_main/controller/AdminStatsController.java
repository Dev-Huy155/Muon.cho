package backend.EventKit_main.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import backend.EventKit_main.dto.admin.AdminStatsResponse;
import backend.EventKit_main.service.AdminStatsService;

/** /api/admin/** da duoc SecurityConfig gioi han cho ADMIN. */
@RestController
public class AdminStatsController {

	private final AdminStatsService adminStatsService;

	public AdminStatsController(AdminStatsService adminStatsService) {
		this.adminStatsService = adminStatsService;
	}

	@GetMapping("/api/admin/stats")
	public ResponseEntity<AdminStatsResponse> stats() {
		return ResponseEntity.ok(adminStatsService.stats());
	}
}
