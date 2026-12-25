package ru.angeliclik.crm.auth;

import ru.angeliclik.crm.auth.dto.RegisterRequest;
import ru.angeliclik.crm.auth.dto.LoginRequest;
import ru.angeliclik.crm.auth.dto.AuthResponse;
import ru.angeliclik.crm.model.Client;
import ru.angeliclik.crm.repository.ClientRepository;
import ru.angeliclik.crm.salon.SalonContext;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final EmailVerificationTokenRepository tokenRepository;
    private final ClientRepository clientRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;
    private final JwtService jwtService;
    private final SalonContext salonContext;

    public AuthService(
        UserRepository userRepository,
        EmailVerificationTokenRepository tokenRepository,
        ClientRepository clientRepository,
        PasswordEncoder passwordEncoder,
        EmailService emailService,
        JwtService jwtService,
        SalonContext salonContext
    ) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.clientRepository = clientRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
        this.jwtService = jwtService;
        this.salonContext = salonContext;
    }

    @Transactional
    public void register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new IllegalArgumentException("Этот email уже зарегистрирован");
        }

        User user = new User();
        user.setFullName(request.fullName().trim());
        user.setEmail(email);
        user.setPhone(request.phone().trim());
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setRole(Role.CLIENT);
        user.setEmailVerified(false);
        userRepository.save(user);

        String token = UUID.randomUUID().toString();
        tokenRepository.save(new EmailVerificationToken(
            token, user, LocalDateTime.now().plusHours(24)
        ));

        emailService.sendVerificationEmail(email, token);
    }

    /**
     * Подтверждение email. Работает в двух сценариях:
     *
     * 1. Смена email (pendingEmail != null):
     *    - Новый адрес уже был проверен на уникальность при запросе смены;
     *      здесь делаем повторную проверку на случай гонки.
     *    - Переносим pendingEmail -> email, синхронизируем Client.email.
     *    - emailVerified не трогаем (он уже true, вход по старому адресу
     *      работал и будет работать по новому сразу после обновления).
     *    - Выходим через return — логика первичной регистрации НЕ выполняется.
     *
     * 2. Первичное подтверждение регистрации (pendingEmail == null):
     *    - Ставим emailVerified = true.
     *    - Привязываем карточку клиента по email или создаём новую.
     *    - Этот блок выполняется ТОЛЬКО один раз за жизнь аккаунта.
     */
    @Transactional
    public void verifyEmail(String token) {
        EmailVerificationToken verificationToken = tokenRepository
            .findByToken(token)
            .orElseThrow(() -> new IllegalArgumentException("Недействительная ссылка подтверждения"));

        if (verificationToken.getExpiresAt().isBefore(LocalDateTime.now())) {
            tokenRepository.delete(verificationToken);
            throw new IllegalArgumentException("Срок действия ссылки истёк. Запросите новую.");
        }

        User user = verificationToken.getUser();

        // --- Сценарий 1: подтверждение смены email ---
        if (user.getPendingEmail() != null) {
            String newEmail = user.getPendingEmail();

            // Защита от гонки: если к моменту подтверждения адрес уже занят
            // другим пользователем (не текущим), откатываем pending и отказываем.
            if (userRepository.existsByEmailIgnoreCase(newEmail)
                    && !newEmail.equalsIgnoreCase(user.getEmail())) {
                user.setPendingEmail(null);
                userRepository.save(user);
                tokenRepository.delete(verificationToken);
                throw new IllegalArgumentException(
                        "Этот email уже используется другим аккаунтом. "
                        + "Повторите запрос смены адреса.");
            }

            user.setEmail(newEmail);
            user.setPendingEmail(null);
            // emailVerified не меняем — он уже true

            // Синхронизация с карточкой клиента (если роль CLIENT и карточка есть).
            if (user.getRole() == Role.CLIENT && user.getClient() != null) {
                user.getClient().setEmail(newEmail);
            }

            userRepository.save(user);
            tokenRepository.delete(verificationToken);
            return;
        }

        // --- Сценарий 2: первичное подтверждение регистрации ---
        user.setEmailVerified(true);

        if (user.getRole() == Role.CLIENT && user.getClient() == null) {
            List<Client> matchingClients =
                clientRepository.findByEmailIgnoreCaseAndDeletedFalse(user.getEmail());
            if (matchingClients.size() == 1) {
                Client client = matchingClients.get(0);
                if (!userRepository.existsByClientId(client.getId())) {
                    user.setClient(client);
                }
            } else if (matchingClients.isEmpty()) {
                Client client = new Client();
                client.setFullName(user.getFullName());
                client.setEmail(user.getEmail());
                client.setPhone(user.getPhone());
                client.setSalonId(salonContext.defaultSalonId());
                clientRepository.save(client);
                user.setClient(client);
            }
        }

        userRepository.save(user);
        tokenRepository.delete(verificationToken);
    }

    /**
     * Вход в систему. Возвращает токен и данные сессии, включая avatarUrl.
     *
     * Правила заполнения avatarUrl:
     *   - OWNER / ADMIN  -> user.getPhotoUrl()           (собственное фото пользователя)
     *   - MASTER         -> user.getMaster().getPhotoUrl() (фото карточки мастера)
     *   - CLIENT         -> user.getClient().getPhotoUrl() (фото карточки клиента)
     *
     * Метод выполняется в @Transactional, поэтому ленивая загрузка
     * user.getMaster() / user.getClient() работает без LazyInitializationException.
     */
    @Transactional
    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmailIgnoreCase(request.email().trim())
            .orElseThrow(() -> new IllegalArgumentException("Неверный email или пароль"));

        if (!passwordEncoder.matches(request.password(), user.getPassword())) {
            throw new IllegalArgumentException("Неверный email или пароль");
        }
        if (!user.isEmailVerified()) {
            throw new IllegalArgumentException("Сначала подтвердите email");
        }
        if (!user.isEnabled()) {
            throw new IllegalArgumentException("Доступ к аккаунту заблокирован");
        }

        String token = jwtService.generateToken(user);

        // Определяем URL аватара на основе роли
        String avatarUrl = null;
        if (user.getRole() == Role.OWNER || user.getRole() == Role.ADMIN) {
            avatarUrl = user.getPhotoUrl();
        } else if (user.getRole() == Role.MASTER && user.getMaster() != null) {
            avatarUrl = user.getMaster().getPhotoUrl();
        } else if (user.getRole() == Role.CLIENT && user.getClient() != null) {
            avatarUrl = user.getClient().getPhotoUrl();
        }

        Long masterId = user.getRole() == Role.MASTER && user.getMaster() != null
            ? user.getMaster().getId()
            : null;

        return new AuthResponse(
            token,
            user.getId(),
            user.getFullName(),
            user.getEmail(),
            user.getRole().name(),
            masterId,
            avatarUrl
        );
    }
}