package backend.EventKit_main.service;

import backend.EventKit_main.exception.BadRequestException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Set;
import java.util.UUID;

@Service
public class FileStorageService {
    private static final Set<String> ALLOWED_EXT = Set.of("jpg", "jpeg", "png", "webp", "gif");
    private final Path root;

    public FileStorageService(@Value("${app.upload-dir:uploads}") String uploadDir) throws IOException {
        this.root = Paths.get(uploadDir).toAbsolutePath().normalize();
        Files.createDirectories(root);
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
}
