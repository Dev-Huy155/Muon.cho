package backend.EventKit_main.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import backend.EventKit_main.entity.RenterBank;

public interface RenterBankRepository extends JpaRepository<RenterBank, Long> {
}
