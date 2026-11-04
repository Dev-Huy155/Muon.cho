package backend.EventKit_main.controller;

import backend.EventKit_main.dto.review.ReviewRequest;
import backend.EventKit_main.dto.review.ReviewResponse;
import backend.EventKit_main.security.CurrentUser;
import backend.EventKit_main.service.ReviewService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/reviews")
public class ReviewController {
    private final ReviewService reviewService;
    private final CurrentUser currentUser;

    public ReviewController(ReviewService reviewService, CurrentUser currentUser) {
        this.reviewService = reviewService;
        this.currentUser = currentUser;
    }

    @PostMapping
    public ResponseEntity<ReviewResponse> create(@RequestBody ReviewRequest req) { return ResponseEntity.ok(reviewService.create(currentUser.getUserId(), req)); }

    @GetMapping
    public ResponseEntity<List<ReviewResponse>> list(@RequestParam(required = false) Long itemId) { return ResponseEntity.ok(reviewService.list(itemId)); }
}
