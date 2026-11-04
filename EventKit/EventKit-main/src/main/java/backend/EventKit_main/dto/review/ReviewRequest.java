package backend.EventKit_main.dto.review;

import lombok.Data;

@Data
public class ReviewRequest {
    private String rentalId;
    private Integer rating;
    private String comment;
}
