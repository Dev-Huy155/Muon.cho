package backend.EventKit_main.repository;

import backend.EventKit_main.entity.ItemVariant;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface ItemVariantRepository extends JpaRepository<ItemVariant, Long> {
    /** Khoa dong phan loai trong luc tao don: 2 nguoi dat cung luc khong vuot qua so luong. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select v from ItemVariant v where v.id = :id")
    Optional<ItemVariant> lockById(@Param("id") Long id);
}
