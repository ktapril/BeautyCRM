package ru.angeliclik.crm.catalog;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.angeliclik.crm.catalog.dto.MasterServiceAddRequest;
import ru.angeliclik.crm.catalog.dto.MasterServiceResponse;
import ru.angeliclik.crm.catalog.dto.MasterServiceValuesRequest;
import ru.angeliclik.crm.catalog.dto.ServiceMasterResponse;
import ru.angeliclik.crm.catalog.dto.ServiceRequest;
import ru.angeliclik.crm.catalog.dto.ServiceResponse;
import ru.angeliclik.crm.common.ConflictException;
import ru.angeliclik.crm.common.NotFoundException;
import ru.angeliclik.crm.model.Master;
import ru.angeliclik.crm.repository.AppointmentRepository;
import ru.angeliclik.crm.repository.MasterRepository;
import ru.angeliclik.crm.salon.SalonContext;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Service catalog and "which master performs which service".
 * A master does NOT automatically perform the whole catalog: only services
 * linked to him can be booked.
 */
@Service
public class CatalogService {

    /** A service as a particular master performs it: effective price and duration. */
    public record OfferedService(BeautyService service, BigDecimal price, int durationMinutes) {}

    private final BeautyServiceRepository serviceRepository;
    private final MasterServiceLinkRepository linkRepository;
    private final MasterRepository masterRepository;
    private final AppointmentRepository appointmentRepository;
    private final SalonContext salonContext;

    public CatalogService(
            BeautyServiceRepository serviceRepository,
            MasterServiceLinkRepository linkRepository,
            MasterRepository masterRepository,
            AppointmentRepository appointmentRepository,
            SalonContext salonContext
    ) {
        this.serviceRepository = serviceRepository;
        this.linkRepository = linkRepository;
        this.masterRepository = masterRepository;
        this.appointmentRepository = appointmentRepository;
        this.salonContext = salonContext;
    }

    // ------------------------------------------------------------- services

    @Transactional(readOnly = true)
    public List<ServiceResponse> list(boolean includeInactive) {
        Long salonId = salonContext.defaultSalonId();

        List<BeautyService> services = includeInactive
                ? serviceRepository.findBySalonIdOrderBySortOrderAscNameAsc(salonId)
                : serviceRepository.findBySalonIdAndActiveTrueOrderBySortOrderAscNameAsc(salonId);

        return services.stream().map(ServiceResponse::of).toList();
    }

    /** Staff may see archived services; everybody else gets 404 for them. */
    @Transactional(readOnly = true)
    public ServiceResponse get(Long id, boolean staff) {
        return ServiceResponse.of(requireService(id, staff));
    }

    @Transactional
    public ServiceResponse create(ServiceRequest request) {
        Long salonId = salonContext.defaultSalonId();
        String name = request.name().trim();

        if (serviceRepository.existsBySalonIdAndNameIgnoreCase(salonId, name)) {
            throw new ConflictException("Услуга с таким названием уже существует");
        }

        BeautyService service = new BeautyService();
        service.setSalonId(salonId);
        apply(service, request, name);
        service.setActive(request.active() == null || request.active());

        return ServiceResponse.of(saveOrConflict(service));
    }

    @Transactional
    public ServiceResponse update(Long id, ServiceRequest request) {
        BeautyService service = requireService(id, true);
        String name = request.name().trim();

        if (serviceRepository.existsBySalonIdAndNameIgnoreCaseAndIdNot(service.getSalonId(), name, id)) {
            throw new ConflictException("Услуга с таким названием уже существует");
        }

        // Past appointments keep their own copy of name/price/duration, so editing is always safe.
        apply(service, request, name);
        if (request.active() != null) {
            service.setActive(request.active());
        }

        return ServiceResponse.of(saveOrConflict(service));
    }

    @Transactional
    public ServiceResponse setActive(Long id, boolean active) {
        BeautyService service = requireService(id, true);
        service.setActive(active);
        return ServiceResponse.of(serviceRepository.save(service));
    }

    /**
     * Physical delete only for a service that was never booked. A booked service
     * must be disabled instead, otherwise visit history would lose its link.
     */
    @Transactional
    public void delete(Long id) {
        BeautyService service = requireService(id, true);

        if (appointmentRepository.existsByServiceId(id)) {
            throw new ConflictException(
                    "Услуга используется в записях и не может быть удалена. Отключите её (active = false).");
        }

        try {
            serviceRepository.delete(service);
            serviceRepository.flush();
        } catch (DataIntegrityViolationException exception) {
            throw new ConflictException("Услугу нельзя удалить: на неё есть ссылки в других данных");
        }
    }

    // ------------------------------------------------- master <-> service

    @Transactional(readOnly = true)
    public List<MasterServiceResponse> masterServices(Long masterId, boolean activeOnly) {
        requireMaster(masterId);

        List<MasterServiceLink> links = linkRepository.findByMasterId(masterId);
        Map<Long, BeautyService> services = servicesById(links);

        return links.stream()
                .filter(link -> services.containsKey(link.getServiceId()))
                .filter(link -> !activeOnly || services.get(link.getServiceId()).isActive())
                .map(link -> toMasterServiceResponse(link, services.get(link.getServiceId())))
                .sorted((a, b) -> a.name().compareToIgnoreCase(b.name()))
                .toList();
    }

    @Transactional
    public MasterServiceResponse addMasterService(Long masterId, MasterServiceAddRequest request) {
        Master master = requireMaster(masterId);
        BeautyService service = requireService(request.serviceId(), true);

        if (!Objects.equals(service.getSalonId(), master.getSalonId())) {
            throw new ConflictException("Услуга и мастер относятся к разным салонам");
        }

        if (linkRepository.existsByMasterIdAndServiceId(masterId, service.getId())) {
            throw new ConflictException("Мастер уже оказывает эту услугу");
        }

        MasterServiceLink link = new MasterServiceLink();
        link.setMasterId(masterId);
        link.setServiceId(service.getId());
        link.setCustomPrice(request.customPrice());
        link.setCustomDurationMinutes(request.customDurationMinutes());

        try {
            link = linkRepository.saveAndFlush(link);
        } catch (DataIntegrityViolationException exception) {
            // two simultaneous requests: the unique key (master_id, service_id) says "already exists"
            throw new ConflictException("Мастер уже оказывает эту услугу");
        }

        return toMasterServiceResponse(link, service);
    }

    @Transactional
    public MasterServiceResponse updateMasterService(
            Long masterId, Long serviceId, MasterServiceValuesRequest request) {
        requireMaster(masterId);
        MasterServiceLink link = requireLink(masterId, serviceId);
        BeautyService service = requireService(serviceId, true);

        link.setCustomPrice(request.customPrice());
        link.setCustomDurationMinutes(request.customDurationMinutes());

        return toMasterServiceResponse(linkRepository.save(link), service);
    }

    /** Existing appointments are not affected: they keep their own copy of the service data. */
    @Transactional
    public void removeMasterService(Long masterId, Long serviceId) {
        requireMaster(masterId);
        linkRepository.delete(requireLink(masterId, serviceId));
    }

    @Transactional(readOnly = true)
    public List<ServiceMasterResponse> serviceMasters(Long serviceId, boolean staff) {
        BeautyService service = requireService(serviceId, staff);

        List<MasterServiceLink> links = linkRepository.findByServiceId(serviceId);
        List<Long> masterIds = links.stream().map(MasterServiceLink::getMasterId).toList();

        Map<Long, Master> masters = new HashMap<>();
        for (Master master : masterRepository.findAllById(masterIds)) {
            if (!master.isDeleted()) {
                masters.put(master.getId(), master);
            }
        }

        return links.stream()
                .filter(link -> masters.containsKey(link.getMasterId()))
                .map(link -> {
                    Master master = masters.get(link.getMasterId());
                    BigDecimal price = effectivePrice(link, service);
                    int duration = effectiveDuration(link, service);
                    return new ServiceMasterResponse(
                            master.getId(), master.getFullName(), master.getSpecialization(),
                            link.getCustomPrice(), link.getCustomDurationMinutes(), price, duration);
                })
                .sorted((a, b) -> a.fullName().compareToIgnoreCase(b.fullName()))
                .toList();
    }

    // ------------------------------------------------------ used by booking

    /**
     * The single place that decides "can this master be booked for this service?".
     * Used by booking and by the free-slots calculation, so they cannot disagree.
     *
     * @throws NotFoundException the service does not exist
     * @throws ConflictException the service is disabled, belongs to another salon,
     *                           or the master does not perform it
     */
    @Transactional(readOnly = true)
    public OfferedService requireOfferedService(Master master, Long serviceId) {
        BeautyService service = serviceRepository.findById(serviceId)
                .orElseThrow(() -> new NotFoundException("Услуга не найдена"));

        if (!service.isActive()) {
            throw new ConflictException("Услуга отключена");
        }

        if (!Objects.equals(service.getSalonId(), master.getSalonId())) {
            throw new ConflictException("Услуга относится к другому салону");
        }

        MasterServiceLink link = linkRepository.findByMasterIdAndServiceId(master.getId(), service.getId())
                .orElseThrow(() -> new ConflictException("Мастер не оказывает эту услугу"));

        return new OfferedService(service, effectivePrice(link, service), effectiveDuration(link, service));
    }

    // -------------------------------------------------------------- helpers

    private static void apply(BeautyService service, ServiceRequest request, String name) {
        service.setName(name);
        service.setDescription(request.description() == null || request.description().isBlank()
                ? null
                : request.description().trim());
        service.setPrice(request.price());
        service.setDurationMinutes(request.durationMinutes());
    }

    private BeautyService saveOrConflict(BeautyService service) {
        try {
            return serviceRepository.saveAndFlush(service);
        } catch (DataIntegrityViolationException exception) {
            // two simultaneous requests with the same name: unique key uk_services_salon_name
            throw new ConflictException("Услуга с таким названием уже существует");
        }
    }

    private BeautyService requireService(Long id, boolean includeInactive) {
        BeautyService service = serviceRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Услуга не найдена"));

        if (!includeInactive && !service.isActive()) {
            throw new NotFoundException("Услуга не найдена");
        }
        return service;
    }

    private Master requireMaster(Long masterId) {
        return masterRepository.findByIdAndDeletedFalse(masterId)
                .orElseThrow(() -> new NotFoundException("Мастер не найден"));
    }

    private MasterServiceLink requireLink(Long masterId, Long serviceId) {
        return linkRepository.findByMasterIdAndServiceId(masterId, serviceId)
                .orElseThrow(() -> new NotFoundException("Мастер не оказывает эту услугу"));
    }

    private Map<Long, BeautyService> servicesById(List<MasterServiceLink> links) {
        Map<Long, BeautyService> result = new HashMap<>();
        for (BeautyService service : serviceRepository.findAllById(
                links.stream().map(MasterServiceLink::getServiceId).toList())) {
            result.put(service.getId(), service);
        }
        return result;
    }

    private static BigDecimal effectivePrice(MasterServiceLink link, BeautyService service) {
        return link.getCustomPrice() != null ? link.getCustomPrice() : service.getPrice();
    }

    private static int effectiveDuration(MasterServiceLink link, BeautyService service) {
        return link.getCustomDurationMinutes() != null
                ? link.getCustomDurationMinutes()
                : service.getDurationMinutes();
    }

    private static MasterServiceResponse toMasterServiceResponse(MasterServiceLink link, BeautyService service) {
        return new MasterServiceResponse(
                service.getId(),
                service.getName(),
                service.getDescription(),
                service.isActive(),
                service.getPrice(),
                service.getDurationMinutes(),
                link.getCustomPrice(),
                link.getCustomDurationMinutes(),
                effectivePrice(link, service),
                effectiveDuration(link, service)
        );
    }
}
