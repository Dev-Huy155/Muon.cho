package backend.EventKit_main.dto.item;

import lombok.Data;
import java.util.List;

@Data
public class ItemRequest {
    private String category;
    private String title;
    private String description;
    private Long dailyPrice;
    private Long deposit;
    private String city;
    private String district;
    private List<String> images;
    private List<String> tags;
}
