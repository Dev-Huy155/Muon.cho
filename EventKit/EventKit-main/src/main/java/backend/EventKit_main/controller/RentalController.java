package backend.EventKit_main.controller;

import backend.EventKit_main.dto.rental.DisputeRequest;
import backend.EventKit_main.dto.rental.RentalRequest;
import backend.EventKit_main.dto.rental.RentalResponse;
import backend.EventKit_main.dto.rental.RentalStatusRequest;
import backend.EventKit_main.security.CurrentUser;
import backend.EventKit_main.service.RentalService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/rentals")
public class RentalController {
    private final RentalService rentalService;
    private final CurrentUser currentUser;

    public RentalController(RentalService rentalService, CurrentUser currentUser) {
        this.rentalService = rentalService;
        this.currentUser = currentUser;
    }

    @PostMapping
    public ResponseEntity<RentalResponse> create(@RequestBody RentalRequest req, HttpServletRequest http) {
        return ResponseEntity.ok(rentalService.create(currentUser.getUserId(), req, http.getRemoteAddr()));
    }

    @GetMapping("/mine")
    public ResponseEntity<List<RentalResponse>> mine() { return ResponseEntity.ok(rentalService.getMyRentals(currentUser.getUserId())); }

    @GetMapping("/owner")
    public ResponseEntity<List<RentalResponse>> owner() { return ResponseEntity.ok(rentalService.getOwnerRentals(currentUser.getUserId())); }

    @GetMapping("/{id}")
    public ResponseEntity<RentalResponse> getById(@PathVariable String id) { return ResponseEntity.ok(rentalService.getById(currentUser.getUserId(), id)); }

    @PutMapping("/{id}/status")
    public ResponseEntity<RentalResponse> updateStatus(@PathVariable String id, @RequestBody RentalStatusRequest req) {
        return ResponseEntity.ok(rentalService.updateStatus(currentUser.getUserId(), id, req));
    }

    @PostMapping("/{id}/dispute")
    public ResponseEntity<RentalResponse> dispute(@PathVariable String id, @RequestBody DisputeRequest req) {
        return ResponseEntity.ok(rentalService.reportDispute(currentUser.getUserId(), id, req.getMessage()));
    }
}
