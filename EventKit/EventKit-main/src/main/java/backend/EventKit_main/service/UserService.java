package backend.EventKit_main.service;

import backend.EventKit_main.dto.UserResponse;
import backend.EventKit_main.dto.UserUpdateRequest;
import backend.EventKit_main.entity.User;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.UserRepository;
import org.springframework.stereotype.Service;

@Service
public class UserService {
    private final UserRepository userRepository;
    public UserService(UserRepository userRepository) { this.userRepository = userRepository; }

    public User getEntityById(Long id) {
        return userRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
    }

    public UserResponse getById(Long id) { return UserResponse.from(getEntityById(id)); }

    public UserResponse update(Long id, UserUpdateRequest req) {
        User user = getEntityById(id);
        if (req.getName() != null && !req.getName().isBlank()) user.setFullName(req.getName());
        if (req.getPhone() != null) user.setPhone(req.getPhone());
        if (req.getCity() != null) user.setCity(req.getCity());
        return UserResponse.from(userRepository.save(user));
    }
}
