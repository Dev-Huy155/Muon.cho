package backend.EventKit_main.service;

import backend.EventKit_main.exception.BadRequestException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import java.io.IOException;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class FileStorageServiceTest {
    @TempDir
    Path tempDirectory;

    @Test
    void storesVerifiedImagesOutsidePublicUploads() throws IOException {
        Path publicUploadDirectory = tempDirectory.resolve("uploads");
        FileStorageService storage = new FileStorageService(publicUploadDirectory.toString());
        byte[] pngHeader = {
                (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x00
        };
        MockMultipartFile file = new MockMultipartFile(
                "file", "image.png", "image/png", pngHeader);

        FileStorageService.StoredPrivateImage stored = storage.storePrivateImage(file);
        Path storedPath = storage.loadPrivateImage(stored.key()).getFile().toPath();

        assertTrue(storage.loadPrivateImage(stored.key()).exists());
        assertFalse(storedPath.startsWith(publicUploadDirectory));
        assertTrue(storedPath.startsWith(tempDirectory.resolve("uploads-private")));
    }

    @Test
    void rejectsSpoofedImageContent() throws IOException {
        FileStorageService storage = new FileStorageService(tempDirectory.resolve("uploads").toString());
        MockMultipartFile file = new MockMultipartFile(
                "file", "image.png", "image/png", "not a png".getBytes());

        assertThrows(BadRequestException.class, () -> storage.storePrivateImage(file));
    }

    @Test
    void rejectsUnsupportedContentType() throws IOException {
        FileStorageService storage = new FileStorageService(tempDirectory.resolve("uploads").toString());
        MockMultipartFile file = new MockMultipartFile(
                "file", "image.gif", "image/gif", new byte[] { 1, 2, 3 });

        assertThrows(BadRequestException.class, () -> storage.storePrivateImage(file));
    }

    @Test
    void rejectsImagesAboveTheSizeLimit() throws IOException {
        FileStorageService storage = new FileStorageService(tempDirectory.resolve("uploads").toString());
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "image.png",
                "image/png",
                new byte[5 * 1024 * 1024 + 1]);

        assertThrows(BadRequestException.class, () -> storage.storePrivateImage(file));
    }
}
