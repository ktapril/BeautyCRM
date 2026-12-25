package ru.angeliclik.crm.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;

    @Value("${app.mail.from}")
    private String from;

    @Value("${app.frontend-url}")
    private String frontendUrl;

    /** Development: do not send, just write the verification link to the log. */
    @Value("${app.mail.log-only:false}")
    private boolean logOnly;

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    /**
     * Первичное подтверждение регистрации.
     */
    public void sendVerificationEmail(String email, String token) {
        String link = frontendUrl + "/verify-email?token=" + token;

        if (logOnly) {
            log.warn("[MAIL_LOG_ONLY] verification link for {}: {}", email, link);
            return;
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(email);
        message.setSubject("Подтверждение регистрации | Ангельский лик");
        message.setText(
                "Здравствуйте!\n\n"
                + "Для подтверждения регистрации перейдите по ссылке:\n"
                + link + "\n\n"
                + "Ссылка действительна 24 часа.\n"
                + "Если вы не регистрировались, просто проигнорируйте это письмо."
        );

        try {
            mailSender.send(message);
        } catch (MailException exception) {
            log.error("Could not send verification e-mail to {}: {}", email, exception.getMessage());
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Не удалось отправить письмо с подтверждением. Попробуйте позже."
            );
        }
    }

    /**
     * Подтверждение смены email.
     *
     * Ссылка ведёт на тот же endpoint /verify-email — ветвление происходит
     * внутри AuthService.verifyEmail() по наличию pendingEmail у пользователя.
     *
     * Письмо отправляется на НОВЫЙ адрес, чтобы убедиться, что он доступен
     * клиенту и принадлежит ему.
     */
    public void sendEmailChangeEmail(String newEmail, String token) {
        String link = frontendUrl + "/verify-email?token=" + token;

        if (logOnly) {
            log.warn("[MAIL_LOG_ONLY] email-change link for {}: {}", newEmail, link);
            return;
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(newEmail);
        message.setSubject("Подтверждение смены email | Ангельский лик");
        message.setText(
                "Здравствуйте!\n\n"
                + "Вы запросили смену адреса электронной почты.\n"
                + "Перейдите по ссылке, чтобы подтвердить новый адрес:\n"
                + link + "\n\n"
                + "Ссылка действительна 24 часа.\n"
                + "Если вы не запрашивали смену адреса, проигнорируйте это письмо — "
                + "ваш текущий адрес не изменится."
        );

        try {
            mailSender.send(message);
        } catch (MailException exception) {
            log.error("Could not send email-change e-mail to {}: {}", newEmail, exception.getMessage());
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Не удалось отправить письмо с подтверждением. Попробуйте позже."
            );
        }
    }
}