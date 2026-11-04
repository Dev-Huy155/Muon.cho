package backend.EventKit_main.service;

import backend.EventKit_main.dto.kyc.KycRequest;
import backend.EventKit_main.dto.kyc.KycResponse;
import backend.EventKit_main.entity.KycApplication;
import backend.EventKit_main.entity.User;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.KycApplicationRepository;
import backend.EventKit_main.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class KycService {
    private final KycApplicationRepository kycRepository;
    private final UserRepository userRepository;

    public KycService(KycApplicationRepository kycRepository, UserRepository userRepository) {
        this.kycRepository = kycRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public KycResponse submit(Long userId, KycRequest req) {
        User user = userRepository.findById(userId).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
        if ("pending".equals(user.getKycStatus())) throw new BadRequestException("Hồ sơ KYC của bạn đang chờ duyệt");
        if ("verified".equals(user.getKycStatus())) throw new BadRequestException("Tài khoản của bạn đã được xác minh");

        KycApplication app = new KycApplication();
        app.setUser(user); app.setStatus("pending");
        app.setIdFrontUrl(req.getIdFrontUrl()); app.setIdBackUrl(req.getIdBackUrl()); app.setSelfieUrl(req.getSelfieUrl());
        KycApplication saved = kycRepository.save(app);

        user.setKycStatus("pending"); user.setKycRejectedReason(null);
        userRepository.save(user);
        return KycResponse.from(saved);
    }

    public KycResponse getMine(Long userId) {
        return KycResponse.from(kycRepository.findTopByUser_IdOrderBySubmittedAtDesc(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Bạn chưa nộp hồ sơ KYC")));
    }
}
