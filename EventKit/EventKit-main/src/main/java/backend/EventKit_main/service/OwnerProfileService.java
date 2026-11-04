package backend.EventKit_main.service;

import backend.EventKit_main.dto.owner.OwnerProfileRequest;
import backend.EventKit_main.dto.owner.OwnerProfileResponse;
import backend.EventKit_main.entity.OwnerProfile;
import backend.EventKit_main.entity.User;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.OwnerProfileRepository;
import backend.EventKit_main.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

@Service
public class OwnerProfileService {
    private final OwnerProfileRepository ownerProfileRepository;
    private final UserRepository userRepository;

    public OwnerProfileService(OwnerProfileRepository ownerProfileRepository, UserRepository userRepository) {
        this.ownerProfileRepository = ownerProfileRepository;
        this.userRepository = userRepository;
    }

    public OwnerProfileResponse becomeOwner(Long userId, OwnerProfileRequest req) {
        User user = userRepository.findById(userId).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
        OwnerProfile profile = ownerProfileRepository.findByUser_Id(userId).orElse(new OwnerProfile());
        profile.setUser(user);
        profile.setShopName(req.getShopName());
        profile.setPickupAddress(req.getPickupAddress());
        profile.setBankAccount(req.getBankAccount());
        if ("verified".equals(user.getKycStatus())) profile.setVerifiedAt(LocalDateTime.now());
        OwnerProfile saved = ownerProfileRepository.save(profile);
        user.setIsOwner(1);
        userRepository.save(user);
        return OwnerProfileResponse.from(saved);
    }

    public OwnerProfileResponse getMyProfile(Long userId) {
        return OwnerProfileResponse.from(ownerProfileRepository.findByUser_Id(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Bạn chưa đăng ký làm chủ đồ")));
    }

    public OwnerProfileResponse updateMyProfile(Long userId, OwnerProfileRequest req) {
        OwnerProfile profile = ownerProfileRepository.findByUser_Id(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Bạn chưa đăng ký làm chủ đồ"));
        if (req.getShopName() != null) profile.setShopName(req.getShopName());
        if (req.getPickupAddress() != null) profile.setPickupAddress(req.getPickupAddress());
        if (req.getBankAccount() != null) profile.setBankAccount(req.getBankAccount());
        return OwnerProfileResponse.from(ownerProfileRepository.save(profile));
    }
}
