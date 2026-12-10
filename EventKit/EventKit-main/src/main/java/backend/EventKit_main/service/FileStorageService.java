package backend.EventKit_main.service;

import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.exception.ResourceNotFoundException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class FileStorageService {
    private static final Set<String> ALLOWED_EXT = Set.of("jpg", "jpeg", "png", "webp", "gif");
    private static final long MAX_PRIVATE_IMAGE_SIZE = 5L * 1024 * 1024;
    private static final Map<String, String> PRIVATE_IMAGE_TYPES = Map.of(
            "jpg", "image/jpeg",
            "jpeg", "image/jpeg",
            "png", "image/png",
            "webp", "image/webp");
    private final Path root;
    private final Path privateRoot;

    public FileStorageService(@Value("${app.upload-dir:uploads}") String uploadDir) throws IOException {
        this.root = Paths.get(uploadDir).toAbsolutePath().normalize();
        Path parent = root.getParent();
        String privateDirectory = root.getFileName() == null
                ? "uploads-private"
                : root.getFileName() + "-private";
        this.privateRoot = (parent == null ? Paths.get(privateDirectory) : parent.resolve(privateDirectory))
                .toAbsolutePath()
                .normalize();
        Files.createDirectories(root);
        Files.createDirectories(privateRoot);
    }

    public String store(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new BadRequestException("File rỗng");
        String original = file.getOriginalFilename() == null ? "" : file.getOriginalFilename();
        int dot = original.lastIndexOf('.');
        String ext = dot >= 0 ? original.substring(dot + 1).toLowerCase() : "";
        if (!ALLOWED_EXT.contains(ext)) throw new BadRequestException("Chỉ chấp nhận ảnh JPG, PNG, WEBP, GIF");

        String name = UUID.randomUUID() + "." + ext;
        try { Files.copy(file.getInputStream(), root.resolve(name), StandardCopyOption.REPLACE_EXISTING); }
        catch (IOException e) { throw new RuntimeException("Không lưu được file: " + e.getMessage()); }
        return "/uploads/" + name;
    }

    public StoredPrivateImage storePrivateImage(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new BadRequestException("File rỗng");
        if (file.getSize() > MAX_PRIVATE_IMAGE_SIZE) {
            throw new BadRequestException("Mỗi ảnh không được vượt quá 5MB");
        }

        String original = file.getOriginalFilename() == null ? "" : file.getOriginalFilename();
        int dot = original.lastIndexOf('.');
        String ext = dot >= 0 ? original.substring(dot + 1).toLowerCase(Locale.ROOT) : "";
        String expectedType = PRIVATE_IMAGE_TYPES.get(ext);
        String contentType = file.getContentType() == null
                ? ""
                : file.getContentType().split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
        if (expectedType == null || !expectedType.equals(contentType)) {
            throw new BadRequestException("Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP");
        }
        validateImageSignature(file, contentType);

        String key = UUID.randomUUID() + "." + ext;
        Path destination = privateRoot.resolve(key).normalize();
        if (!destination.startsWith(privateRoot)) {
            throw new BadRequestException("Tên file không hợp lệ");
        }
        try (InputStream input = file.getInputStream()) {
            Files.copy(input, destination);
        } catch (IOException e) {
            throw new IllegalStateException("Không lưu được ảnh chat", e);
        }
        return new StoredPrivateImage(key, contentType, file.getSize());
    }

    public Resource loadPrivateImage(String key) {
        Path path = privateImagePath(key);
        if (!Files.isRegularFile(path)) {
            throw new ResourceNotFoundException("Không tìm thấy ảnh đính kèm");
        }
        return new FileSystemResource(path);
    }

    public void deletePrivateImage(String key) {
        try {
            Files.deleteIfExists(privateImagePath(key));
        } catch (IOException e) {
            throw new IllegalStateException("Không xóa được ảnh chat", e);
        }
    }

    private void validateImageSignature(MultipartFile file, String contentType) {
        try (InputStream input = file.getInputStream()) {
            byte[] header = input.readNBytes(12);
            boolean valid = switch (contentType) {
                case "image/jpeg" -> header.length >= 3
                        && (header[0] & 0xFF) == 0xFF
                        && (header[1] & 0xFF) == 0xD8
                        && (header[2] & 0xFF) == 0xFF;
                case "image/png" -> header.length >= 8
                        && (header[0] & 0xFF) == 0x89
                        && header[1] == 0x50
                        && header[2] == 0x4E
                        && header[3] == 0x47
                        && header[4] == 0x0D
                        && header[5] == 0x0A
                        && header[6] == 0x1A
                        && header[7] == 0x0A;
                case "image/webp" -> header.length >= 12
                        && header[0] == 0x52 && header[1] == 0x49
                        && header[2] == 0x46 && header[3] == 0x46
                        && header[8] == 0x57 && header[9] == 0x45
                        && header[10] == 0x42 && header[11] == 0x50;
                default -> false;
            };
            if (!valid) throw new BadRequestException("Nội dung file không phải ảnh hợp lệ");
        } catch (IOException e) {
            throw new IllegalStateException("Không đọc được ảnh chat", e);
        }
    }

    private Path privateImagePath(String key) {
        if (key == null || !key.matches("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|jpeg|png|webp)")) {
            throw new BadRequestException("Tên file không hợp lệ");
        }
        Path path = privateRoot.resolve(key).normalize();
        if (!path.startsWith(privateRoot)) throw new BadRequestException("Tên file không hợp lệ");
        return path;
    }

    public record StoredPrivateImage(String key, String contentType, long size) {}
}
