package backend.EventKit_main.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import backend.EventKit_main.entity.WalletTxn;

public interface WalletTxnRepository extends JpaRepository<WalletTxn, String> {

    List<WalletTxn> findTop100ByUser_IdOrderByCreatedAtDesc(Long userId);

    List<WalletTxn> findByTypeAndStatusOrderByCreatedAtAsc(String type, String status);

    boolean existsByRefundId(String refundId);

    /** Tong da cong vao vi cho mot khoan giai ngan (khoan nay co the tang khi chot coc sau) */
    @Query("select coalesce(sum(t.amount), 0L) from WalletTxn t where t.payoutId = :payoutId and t.type = 'credit'")
    Long creditedForPayout(@Param("payoutId") String payoutId);

    /** So du = credit da vao - rut (dang cho + da chuyen) */
    @Query("select coalesce(sum(case when t.type = 'credit' and t.status = 'done' then t.amount "
            + "when t.type = 'withdraw' and t.status in ('pending', 'done') then -t.amount else 0L end), 0L) "
            + "from WalletTxn t where t.user.id = :userId")
    Long balance(@Param("userId") Long userId);

    @Query("select coalesce(sum(t.amount), 0L) from WalletTxn t where t.user.id = :userId "
            + "and t.type = 'withdraw' and t.status = 'pending'")
    Long pendingWithdraw(@Param("userId") Long userId);

    /** Khoa dong USERS cua nguoi dung trong transaction (chong 2 lenh rut cung luc vuot so du) */
    @Query(value = "SELECT USER_ID FROM USERS WHERE USER_ID = :userId FOR UPDATE", nativeQuery = true)
    List<Number> lockUser(@Param("userId") Long userId);
}
