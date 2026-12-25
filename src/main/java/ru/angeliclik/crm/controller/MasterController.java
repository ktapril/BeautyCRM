package ru.angeliclik.crm.controller;

import ru.angeliclik.crm.model.Master;
import ru.angeliclik.crm.service.FileStorageService;
import ru.angeliclik.crm.service.MasterService;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
@RequestMapping("/api/masters")
@CrossOrigin
public class MasterController {

    private final MasterService service;
    private final FileStorageService fileStorageService;

    public MasterController(MasterService service, FileStorageService fileStorageService) {
        this.service = service;
        this.fileStorageService = fileStorageService;
    }

    @GetMapping
    public List<Master> getAll() {
        return service.getAll();
    }

    @PostMapping
    public Master create(@RequestBody Master master) {
        return service.create(master);
    }

    @PutMapping("/{id}")
    public Master update(@PathVariable Long id, @RequestBody Master master) {
        return service.update(id, master);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }

    @PostMapping(value = "/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Master uploadPhoto(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        String savedUrl = null;
        try {
            // 1. Сохраняем файл на диск
            savedUrl = fileStorageService.saveMasterPhoto(file);
            
            // 2. Обновляем БД (внутри @Transactional)
            return service.updatePhoto(id, savedUrl);
            
        } catch (Exception e) {
            // 3. Если обновление БД завершилось ошибкой, удаляем файл-сироту
            if (savedUrl != null) {
                fileStorageService.deleteFileByUrl(savedUrl);
            }
            
            // Пробрасываем исходное исключение (например, IllegalArgumentException или RuntimeException из сервиса)
            if (e instanceof RuntimeException) {
                throw (RuntimeException) e;
            }
            throw new RuntimeException("Ошибка при загрузке фотографии: " + e.getMessage(), e);
        }
    }

    @DeleteMapping("/{id}/photo")
    public Master deletePhoto(@PathVariable Long id) {
        // Физическое удаление файла отложено, обнуляется только ссылка в БД
        return service.deletePhoto(id);
    }
}