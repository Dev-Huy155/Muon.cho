package backend.EventKit_main.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.LocalDate;

@Entity
@Table(name = "ITEM_AVAILABILITY")
@Getter
@Setter
public class ItemAvailability {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "AVAILABILITY_ID")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ITEM_ID", nullable = false)
    private Item item;

    @Column(name = "AVAIL_DATE", nullable = false)
    private LocalDate availDate;

    @Column(name = "IS_BOOKED")
    private Integer isBooked = 0;
}
