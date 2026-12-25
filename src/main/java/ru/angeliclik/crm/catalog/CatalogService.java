package ru.angeliclik.crm.catalog;

import ru.angeliclik.crm.catalog.dto.MasterServiceAddRequest;
import ru.angeliclik.crm.catalog.dto.MasterServiceResponse;
import ru.angeliclik.crm.catalog.dto.MasterServiceValuesRequest;
import ru.angeliclik.crm.catalog.dto.ServiceMasterResponse;
import ru.angeliclik.crm.catalog.dto.ServiceRequest;
import ru.angeliclik.crm.catalog.dto.ServiceResponse;
import ru.angeliclik.crm.common.ConflictException;
import ru.angeliclik.crm.common.NotFoundException;
import ru.angeliclik.crm.model.Master;
import ru.angeliclik.crm.repository.MasterRepository;
import ru.angeliclik.crm.salon.SalonContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class CatalogService {

    private final BeautyServiceRepository beautyServiceRepository;
    private final MasterRepository masterRepository;
    private final MasterServiceLinkRepository linkRepository;
    private final SalonContext salonContext;

    public CatalogService(
            BeautyServiceRepository beautyServiceRepository,
            MasterRepository masterRepository,
            MasterServiceLinkRepository linkRepository,
            SalonContext salonContext
    ) {
        this.beautyServiceRepository = beautyServiceRepository;
        this.masterRepository = masterRepository;
        this.linkRepository = linkRepository;
        this.salonContext = salonContext;
    }

    // ---------------------------------------------------------- услуги

    /**
     * Список услуг. OWNER/ADMIN видят архивные, остальные — только активные.
     */
    @Transactional(readOnly = true)
    public List<ServiceResponse> list(boolean includeInactive) {
        Long salonId = salonContext.defaultSalonId();
        List<BeautyService> services = includeInactive
                ? beautyServiceRepository.findBySalonIdOrderBySortOrderAscNameAsc(salonId)
                : beautyServiceRepository.findBySalonIdAndActiveTrueOrderBySortOrderAscNameAsc(salonId);
        return services.stream()
                .map(ServiceResponse::of)
                .collect(Collectors.toList());
    }

    /**
     * Одна услуга по ID. Если includeInactive = false — только активная.
     */
    @Transactional(readOnly = true)
    public ServiceResponse get(Long id, boolean includeInactive) {
        BeautyService service = includeInactive
                ? beautyServiceRepository.findById(id)
                        .orElseThrow(() -> new NotFoundException("Услуга не найдена"))
                : beautyServiceRepository.findByIdAndActiveTrue(id)
                        .orElseThrow(() -> new NotFoundException("Услуга не найдена или неактивна"));
        return ServiceResponse.of(service);
    }

    /**
     * Создать новую услугу.
     */
    @Transactional
    public ServiceResponse create(ServiceRequest request) {
        Long salonId = salonContext.defaultSalonId();

        if (beautyServiceRepository.existsBySalonIdAndNameIgnoreCase(salonId, request.name())) {
            throw new ConflictException("Услуга с таким названием уже существует");
        }

        BeautyService service = new BeautyService();
        service.setSalonId(salonId);
        service.setName(request.name().trim());
        service.setDescription(request.description());
        service.setPrice(request.price());
        service.setDurationMinutes(request.durationMinutes());
        service.setActive(request.active() != null ? request.active() : true);

        beautyServiceRepository.save(service);
        return ServiceResponse.of(service);
    }

    /**
     * Обновить существующую услугу.
     */
    @Transactional
    public ServiceResponse update(Long id, ServiceRequest request) {
        Long salonId = salonContext.defaultSalonId();

        BeautyService service = beautyServiceRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Услуга не найдена"));

        if (beautyServiceRepository.existsBySalonIdAndNameIgnoreCaseAndIdNot(salonId, request.name(), id)) {
            throw new ConflictException("Услуга с таким названием уже существует");
        }

        service.setName(request.name().trim());
        service.setDescription(request.description());
        service.setPrice(request.price());
        service.setDurationMinutes(request.durationMinutes());
        if (request.active() != null) {
            service.setActive(request.active());
        }

        beautyServiceRepository.save(service);
        return ServiceResponse.of(service);
    }

    /**
     * Сменить активность услуги (архивировать / восстановить).
     */
    @Transactional
    public ServiceResponse setActive(Long id, Boolean active) {
        BeautyService service = beautyServiceRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Услуга не найдена"));
        service.setActive(active != null ? active : service.isActive());
        beautyServiceRepository.save(service);
        return ServiceResponse.of(service);
    }

    /**
     * Удалить услугу физически. Используется только для ещё не забронированных услуг.
     */
    @Transactional
    public void delete(Long id) {
        BeautyService service = beautyServiceRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Услуга не найдена"));
        beautyServiceRepository.delete(service);
    }

    // ---------------------------------------------------------- мастера услуги

    /**
     * Мастера, оказывающие указанную услугу.
     * Возвращает ServiceMasterResponse с полем photoUrl.
     */
    @Transactional(readOnly = true)
    public List<ServiceMasterResponse> serviceMasters(Long serviceId, boolean includeInactive) {
        BeautyService service = beautyServiceRepository.findById(serviceId)
                .orElseThrow(() -> new NotFoundException("Услуга не найдена"));

        if (!includeInactive && !service.isActive()) {
            throw new NotFoundException("Услуга неактивна");
        }

        List<MasterServiceLink> links = linkRepository.findByServiceId(serviceId);
        List<Long> masterIds = links.stream()
                .map(MasterServiceLink::getMasterId)
                .collect(Collectors.toList());

        List<Master> masters = masterRepository.findAllById(masterIds);
        Map<Long, Master> masterMap = masters.stream()
                .collect(Collectors.toMap(Master::getId, Function.identity()));

        return links.stream()
                .filter(link -> masterMap.containsKey(link.getMasterId()))
                .map(link -> {
                    Master master = masterMap.get(link.getMasterId());
                    BigDecimal price = effectivePrice(link, service);
                    int duration = effectiveDuration(link, service);
                    return new ServiceMasterResponse(
                            master.getId(),
                            master.getFullName(),
                            master.getSpecialization(),
                            master.getPhotoUrl(),
                            link.getCustomPrice(),
                            link.getCustomDurationMinutes(),
                            price,
                            duration
                    );
                })
                .sorted((a, b) -> a.fullName().compareToIgnoreCase(b.fullName()))
                .collect(Collectors.toList());
    }

    // ---------------------------------------------------------- услуги мастера

    /**
     * Список услуг мастера.
     * includeInactive = false — только активные услуги каталога.
     */
    @Transactional(readOnly = true)
    public List<MasterServiceResponse> masterServices(Long masterId, boolean includeInactive) {
        masterRepository.findById(masterId)
                .orElseThrow(() -> new NotFoundException("Мастер не найден"));

        List<MasterServiceLink> links = linkRepository.findByMasterId(masterId);
        List<Long> serviceIds = links.stream()
                .map(MasterServiceLink::getServiceId)
                .collect(Collectors.toList());

        List<BeautyService> services = beautyServiceRepository.findAllById(serviceIds);
        Map<Long, BeautyService> serviceMap = services.stream()
                .collect(Collectors.toMap(BeautyService::getId, Function.identity()));

        return links.stream()
                .filter(link -> {
                    BeautyService service = serviceMap.get(link.getServiceId());
                    return service != null && (includeInactive || service.isActive());
                })
                .map(link -> {
                    BeautyService service = serviceMap.get(link.getServiceId());
                    BigDecimal price = effectivePrice(link, service);
                    int duration = effectiveDuration(link, service);
                    return new MasterServiceResponse(
                            service.getId(),
                            service.getName(),
                            service.getDescription(),
                            service.isActive(),
                            service.getPrice(),
                            service.getDurationMinutes(),
                            link.getCustomPrice(),
                            link.getCustomDurationMinutes(),
                            price,
                            duration
                    );
                })
                .collect(Collectors.toList());
    }

    /**
     * Привязать услугу к мастеру.
     */
    @Transactional
    public MasterServiceResponse addMasterService(Long masterId, MasterServiceAddRequest request) {
        masterRepository.findById(masterId)
                .orElseThrow(() -> new NotFoundException("Мастер не найден"));
        BeautyService service = beautyServiceRepository.findById(request.serviceId())
                .orElseThrow(() -> new NotFoundException("Услуга не найдена"));

        if (linkRepository.existsByMasterIdAndServiceId(masterId, request.serviceId())) {
            throw new ConflictException("Услуга уже привязана к мастеру");
        }

        MasterServiceLink link = new MasterServiceLink();
        link.setMasterId(masterId);
        link.setServiceId(request.serviceId());
        link.setCustomPrice(request.customPrice());
        link.setCustomDurationMinutes(request.customDurationMinutes());
        linkRepository.save(link);

        BigDecimal price = effectivePrice(link, service);
        int duration = effectiveDuration(link, service);

        return new MasterServiceResponse(
                service.getId(),
                service.getName(),
                service.getDescription(),
                service.isActive(),
                service.getPrice(),
                service.getDurationMinutes(),
                link.getCustomPrice(),
                link.getCustomDurationMinutes(),
                price,
                duration
        );
    }

    /**
     * Обновить личные цену/длительность мастера для услуги.
     */
    @Transactional
    public MasterServiceResponse updateMasterService(
            Long masterId, Long serviceId, MasterServiceValuesRequest request
    ) {
        MasterServiceLink link = linkRepository.findByMasterIdAndServiceId(masterId, serviceId)
                .orElseThrow(() -> new NotFoundException("Связь мастер-услуга не найдена"));

        link.setCustomPrice(request.customPrice());
        link.setCustomDurationMinutes(request.customDurationMinutes());
        linkRepository.save(link);

        BeautyService service = beautyServiceRepository.findById(serviceId)
                .orElseThrow(() -> new NotFoundException("Услуга не найдена"));

        BigDecimal price = effectivePrice(link, service);
        int duration = effectiveDuration(link, service);

        return new MasterServiceResponse(
                service.getId(),
                service.getName(),
                service.getDescription(),
                service.isActive(),
                service.getPrice(),
                service.getDurationMinutes(),
                link.getCustomPrice(),
                link.getCustomDurationMinutes(),
                price,
                duration
        );
    }

    /**
     * Отвязать услугу от мастера.
     */
    @Transactional
    public void removeMasterService(Long masterId, Long serviceId) {
        MasterServiceLink link = linkRepository.findByMasterIdAndServiceId(masterId, serviceId)
                .orElseThrow(() -> new NotFoundException("Связь мастер-услуга не найдена"));
        linkRepository.delete(link);
    }

    // ---------------------------------------------------------- для записей

    /**
     * Получить услугу для создания/обновления записи.
     * Проверяет, что услуга активна и мастер её оказывает.
     */
    public OfferedService requireOfferedService(Master master, Long serviceId) {
        BeautyService service = beautyServiceRepository.findByIdAndActiveTrue(serviceId)
                .orElseThrow(() -> new NotFoundException("Услуга не найдена или неактивна"));

        MasterServiceLink link = linkRepository.findByMasterIdAndServiceId(master.getId(), serviceId)
                .orElseThrow(() -> new ConflictException("Мастер не оказывает эту услугу"));

        BigDecimal price = effectivePrice(link, service);
        int duration = effectiveDuration(link, service);

        return new OfferedService(service, price, duration);
    }

    // ---------------------------------------------------------- helpers

    private BigDecimal effectivePrice(MasterServiceLink link, BeautyService service) {
        return link.getCustomPrice() != null ? link.getCustomPrice() : service.getPrice();
    }

    private int effectiveDuration(MasterServiceLink link, BeautyService service) {
        return link.getCustomDurationMinutes() != null
                ? link.getCustomDurationMinutes()
                : service.getDurationMinutes();
    }

    public record OfferedService(BeautyService service, BigDecimal price, int durationMinutes) {}
}