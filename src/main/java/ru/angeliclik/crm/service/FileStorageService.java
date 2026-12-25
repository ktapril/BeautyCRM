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

    /**
     * Удаляет файл по его URL (используется для отката при ошибке сохранения в БД).
     */
    public void deleteFileByUrl(String photoUrl) {
        if (photoUrl == null || !photoUrl.startsWith("/uploads/")) {
            return;
        }
        
        // Запрещаем удаление самой базовой папки, если URL указывает на неё
        if (photoUrl.equals("/uploads/")) {
            return;
        }

        try {
            // Извлекаем относительный путь: "/uploads/masters/uuid.jpg" -> "masters/uuid.jpg"
            String relativePath = photoUrl.substring("/uploads/".length());
            Path target = baseUploadDir.resolve(relativePath).normalize();
            
            // Дополнительная проверка безопасности перед удалением
            if (target.startsWith(baseUploadDir) && !target.equals(baseUploadDir)) {
                Files.deleteIfExists(target);
            }
        } catch (IOException e) {
            // Ошибка удаления файла-сироты не должна прерывать основной поток обработки ошибки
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

        // 1. Чтение и валидация изображения через try-with-resources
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
        
        // Защита от Directory Traversal
        if (!target.startsWith(baseUploadDir)) {
            throw new IllegalArgumentException("Недопустимый путь к файлу");
        }

        // 2. Копирование файла через try-with-resources с откатом при ошибке
        try (InputStream inputStream = file.getInputStream()) {
            Files.copy(inputStream, target, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            // Если копирование завершилось ошибкой, удаляем частично созданный файл
            try {
                Files.deleteIfExists(target);
            } catch (IOException cleanupException) {
                // Игнорируем ошибку очистки, пробрасываем оригинальную ошибку
            }
            throw e;
        }

        return "/uploads/" + subfolder + "/" + filename;
    }
}