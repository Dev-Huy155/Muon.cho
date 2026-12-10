package backend.EventKit_main.repository;

import backend.EventKit_main.entity.Rental;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface RentalRepository extends JpaRepository<Rental, String> {
    List<Rental> findByRenter_IdOrderByCreatedAtDesc(Long renterId);
    List<Rental> findAllByOrderByCreatedAtDesc();

    @Query("SELECT r FROM Rental r WHERE r.item.owner.id = :ownerId ORDER BY r.createdAt DESC")
    List<Rental> findByItemOwnerId(@Param("ownerId") Long ownerId);

    /** Don cho thanh toan qua han (cho tac vu tu huy). */
    List<Rental> findByStatusAndCreatedAtBefore(String status, LocalDateTime before);

    /** Don da tra do qua han chu do yeu cau khau tru coc -> tu hoan coc */
    List<Rental> findByStatusAndDepositStatusAndReturnedAtBefore(String status, String depositStatus, LocalDateTime before);

    /** Cac don trong cung mot nhom thanh toan (dat nhieu mon tu gio hang) */
    List<Rental> findByPaymentGroupIdOrderByCreatedAtAsc(String paymentGroupId);

    /** Don dang giu do cua 1 phan loai, co ngay giao voi [from, to] (tinh lich trong theo so luong). */
    @Query("SELECT r FROM Rental r WHERE r.variant.id = :variantId AND r.status IN :statuses "
            + "AND r.startDate <= :to AND r.endDate >= :from")
    List<Rental> findHolding(@Param("variantId") Long variantId, @Param("statuses") java.util.Collection<String> statuses,
                             @Param("from") java.time.LocalDate from, @Param("to") java.time.LocalDate to);

    /** Bo lien ket toi phan loai sap bi xoa (don cu da xong van giu ten phan loai trong VARIANT_NAME). */
    @org.springframework.data.jpa.repository.Modifying
    @Query("UPDATE Rental r SET r.variant = null WHERE r.variant.id = :variantId")
    int detachVariant(@Param("variantId") Long variantId);

    /** Nhu tren cho don cu chua gan phan loai (tinh theo san pham). */
    @Query("SELECT r FROM Rental r WHERE r.item.id = :itemId AND r.variant IS NULL AND r.status IN :statuses "
            + "AND r.startDate <= :to AND r.endDate >= :from")
    List<Rental> findHoldingLegacy(@Param("itemId") Long itemId, @Param("statuses") java.util.Collection<String> statuses,
                                   @Param("from") java.time.LocalDate from, @Param("to") java.time.LocalDate to);

    /** Dem so lan "bom" (bo thanh toan, huy muon, khong den nhan) cua nguoi thue trong mot khoang thoi gian. */
    long countByRenter_IdAndCancelReasonInAndCancelledAtAfter(Long renterId, Collection<String> reasons, LocalDateTime after);
}
