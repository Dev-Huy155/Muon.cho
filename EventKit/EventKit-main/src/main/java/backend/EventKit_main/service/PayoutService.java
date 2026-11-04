package backend.EventKit_main.service;

import backend.EventKit_main.dto.payout.PayoutResponse;
import backend.EventKit_main.repository.PayoutRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class PayoutService {
    private final PayoutRepository payoutRepository;
    public PayoutService(PayoutRepository payoutRepository) { this.payoutRepository = payoutRepository; }

    public List<PayoutResponse> getMine(Long ownerId) {
        return payoutRepository.findByOwner_IdOrderByCreatedAtDesc(ownerId).stream().map(PayoutResponse::from).collect(Collectors.toList());
    }
}
