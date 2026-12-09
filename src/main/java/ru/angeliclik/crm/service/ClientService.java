package ru.angeliclik.crm.service;

import ru.angeliclik.crm.model.Client;
import ru.angeliclik.crm.repository.ClientRepository;
import ru.angeliclik.crm.salon.SalonContext;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
public class ClientService {

    private final ClientRepository repository;
    private final SalonContext salonContext;

    public ClientService(ClientRepository repository, SalonContext salonContext) {
        this.repository = repository;
        this.salonContext = salonContext;
    }

    public List<Client> getAll() {
        return repository.findByDeletedFalse();
    }

    public Client create(Client client) {
        // fields owned by the server must not come from the request body
        client.setDeleted(false);
        client.setPhotoUrl(null);
        client.setSalonId(salonContext.defaultSalonId());
        return repository.save(client);
    }

    public Client update(Long id, Client updated) {
        Client client = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Клиент не найден"));

        client.setFullName(updated.getFullName());
        client.setPhone(updated.getPhone());
        client.setEmail(updated.getEmail());
        client.setNotes(updated.getNotes());

        return repository.save(client);
    }

    public Client updatePhoto(Long id, String photoUrl) {
        Client client = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Клиент не найден"));

        client.setPhotoUrl(photoUrl);
        return repository.save(client);
    }

    public void delete(Long id) {
        Client client = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Клиент не найден"));

        client.setDeleted(true);
        repository.save(client);
    }
}