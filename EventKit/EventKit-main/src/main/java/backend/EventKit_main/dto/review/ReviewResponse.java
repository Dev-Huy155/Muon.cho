package backend.EventKit_main.dto.review;

import backend.EventKit_main.entity.Review;
import lombok.Data;

@Data
public class ReviewResponse {
    private Long id;
    private String rentalId;
    private Long itemId;
    private String reviewerName;
    private Integer rating;
    private String comment;
    private String date;

    public static ReviewResponse from(Review r) {
        ReviewResponse x = new ReviewResponse();
        x.setId(r.getId());
        x.setRentalId(r.getRental().getId());
        x.setItemId(r.getItem().getId());
        x.setReviewerName(r.getReviewer().getFullName());
        x.setRating(r.getRating());
        x.setComment(r.getCommentText());
        x.setDate(r.getCreatedAt() != null ? r.getCreatedAt().toLocalDate().toString() : null);
        return x;
    }
}
