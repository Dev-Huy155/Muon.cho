package backend.EventKit_main.repository;

import backend.EventKit_main.entity.Rental;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface RentalRepository extends JpaRepository<Rental, String> {
    List<Rental> findByRenter_IdOrderByCreatedAtDesc(Long renterId);
    List<Rental> findAllByOrderByCreatedAtDesc();

    @Query("SELECT r FROM Rental r WHERE r.item.owner.id = :ownerId ORDER BY r.createdAt DESC")
    List<Rental> findByItemOwnerId(@Param("ownerId") Long ownerId);
}
