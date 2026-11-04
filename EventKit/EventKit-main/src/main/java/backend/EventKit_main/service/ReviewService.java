package backend.EventKit_main.service;

import backend.EventKit_main.dto.review.ReviewRequest;
import backend.EventKit_main.dto.review.ReviewResponse;
import backend.EventKit_main.entity.Item;
import backend.EventKit_main.entity.Rental;
import backend.EventKit_main.entity.Review;
import backend.EventKit_main.entity.User;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.ItemRepository;
import backend.EventKit_main.repository.RentalRepository;
import backend.EventKit_main.repository.ReviewRepository;
import backend.EventKit_main.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class ReviewService {
    private final ReviewRepository reviewRepository;
    private final RentalRepository rentalRepository;
    private final ItemRepository itemRepository;
    private final UserRepository userRepository;

    public ReviewService(ReviewRepository reviewRepository, RentalRepository rentalRepository,
                          ItemRepository itemRepository, UserRepository userRepository) {
        this.reviewRepository = reviewRepository;
        this.rentalRepository = rentalRepository;
        this.itemRepository = itemRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public ReviewResponse create(Long reviewerId, ReviewRequest req) {
        Rental rental = rentalRepository.findById(req.getRentalId()).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn thuê"));
        if (!rental.getRenter().getId().equals(reviewerId)) throw new BadRequestException("Bạn chỉ có thể đánh giá đơn thuê của chính mình");
        if (!"deposit_refunded".equals(rental.getStatus())) throw new BadRequestException("Chỉ có thể đánh giá sau khi đơn thuê đã hoàn tất");
        if (reviewRepository.existsByRental_Id(rental.getId())) throw new BadRequestException("Đơn thuê này đã được đánh giá rồi");
        if (req.getRating() == null || req.getRating() < 1 || req.getRating() > 5) throw new BadRequestException("Điểm đánh giá phải từ 1 đến 5");

        User reviewer = userRepository.findById(reviewerId).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));

        Review review = new Review();
        review.setRental(rental); review.setItem(rental.getItem()); review.setReviewer(reviewer);
        review.setRating(req.getRating()); review.setCommentText(req.getComment());
        Review saved = reviewRepository.save(review);

        recalculateItemRating(rental.getItem());
        return ReviewResponse.from(saved);
    }

    public List<ReviewResponse> list(Long itemId) {
        List<Review> reviews = itemId == null ? reviewRepository.findAll() : reviewRepository.findByItem_IdOrderByCreatedAtDesc(itemId);
        return reviews.stream().map(ReviewResponse::from).collect(Collectors.toList());
    }

    private void recalculateItemRating(Item item) {
        List<Review> reviews = reviewRepository.findByItem_IdOrderByCreatedAtDesc(item.getId());
        double avg = reviews.stream().mapToInt(Review::getRating).average().orElse(0.0);
        item.setRatingAvg(Math.round(avg * 10.0) / 10.0);
        item.setReviewCount(reviews.size());
        itemRepository.save(item);
    }
}
