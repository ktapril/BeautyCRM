package ru.angeliclik.crm.service;

import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

@Service
public class FileStorageService {

    private final Path baseUploadDir = Paths.get("uploads").toAbsolutePath().normalize();

    public String saveClientPhoto(MultipartFile file) throws IOException {
        return savePhoto(file, "clients");
    }

    public String saveMasterPhoto(MultipartFile file) throws IOException {
        return savePhoto(file, "masters");
    }

    public String saveUserPhoto(MultipartFile file) throws IOException {
        return savePhoto(file, "users");
    }

    public void deleteUserPhotoByUrl(String photoUrl) {
        deleteFileByUrl(photoUrl);
    }

    public void deleteFileByUrl(String photoUrl) {
        if (photoUrl == null || !photoUrl.startsWith("/uploads/")) {
            return;
        }
        if (photoUrl.equals("/uploads/")) {
            return;
        }
        try {
            String relativePath = photoUrl.substring("/uploads/".length());
            Path target = baseUploadDir.resolve(relativePath).normalize();
            if (target.startsWith(baseUploadDir) && !target.equals(baseUploadDir)) {
                Files.deleteIfExists(target);
            }
        } catch (IOException e) {
            // Игнорируем ошибку очистки
        }
    }

    private String savePhoto(MultipartFile file, String subfolder) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Файл не выбран");
        }
        if (file.getSize() > 5 * 1024 * 1024) {
            throw new IllegalArgumentException("Размер фотографии не должен превышать 5 МБ");
        }
        String contentType = file.getContentType();
        if (!"image/jpeg".equals(contentType) && !"image/png".equals(contentType)) {
            throw new IllegalArgumentException("Разрешены только JPG и PNG");
        }

        try (InputStream inputStream = file.getInputStream()) {
            BufferedImage image = ImageIO.read(inputStream);
            if (image == null || image.getWidth() > 6000 || image.getHeight() > 6000) {
                throw new IllegalArgumentException("Некорректное изображение или слишком большое разрешение");
            }
        }

        String extension = "image/png".equals(contentType) ? ".png" : ".jpg";
        String filename = UUID.randomUUID() + extension;

        Path targetDir = baseUploadDir.resolve(subfolder).normalize();
        Files.createDirectories(targetDir);
        
        Path target = targetDir.resolve(filename).normalize();
        if (!target.startsWith(baseUploadDir)) {
            throw new IllegalArgumentException("Недопустимый путь к файлу");
        }

        try (InputStream inputStream = file.getInputStream()) {
            Files.copy(inputStream, target, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            try {
                Files.deleteIfExists(target);
            } catch (IOException cleanupException) {
                // Игнорируем
            }
            throw e;
        }

        return "/uploads/" + subfolder + "/" + filename;
    }
}