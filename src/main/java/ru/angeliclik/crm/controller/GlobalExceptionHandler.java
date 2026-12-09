package ru.angeliclik.crm.controller;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;
import ru.angeliclik.crm.common.ConflictException;
import ru.angeliclik.crm.common.NotFoundException;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Every handler answers with {"message": "..."} (validation errors also carry
 * "errors": {field: text}). The frontend shows "message" to the user.
 *
 * Order of specificity matters: Spring picks the closest exception type, so
 * AccessDeniedException / ResponseStatusException (both are RuntimeExceptions)
 * MUST have their own handlers - otherwise the generic RuntimeException handler
 * below turns them into 409.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    /** @Valid on a request body failed. */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        Map<String, String> errors = new LinkedHashMap<>();

        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            errors.putIfAbsent(
                error.getField(),
                error.getDefaultMessage() == null ? "Некорректное значение" : error.getDefaultMessage()
            );
        }

        String message = errors.values().stream().findFirst().orElse("Некорректные данные запроса");

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("message", message);
        body.put("errors", errors);

        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
    }

    /** Malformed JSON, wrong field type, unparsable date ... */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, String>> handleUnreadable(HttpMessageNotReadableException ex) {
        return body(HttpStatus.BAD_REQUEST, "Некорректный формат запроса");
    }

    /** The requested entity does not exist. */
    @ExceptionHandler(NotFoundException.class)
    public ResponseEntity<Map<String, String>> handleNotFound(NotFoundException ex) {
        return body(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    /** Valid request, but it conflicts with the current state (busy time, duplicate ...). */
    @ExceptionHandler(ConflictException.class)
    public ResponseEntity<Map<String, String>> handleConflict(ConflictException ex) {
        return body(HttpStatus.CONFLICT, ex.getMessage());
    }

    /** /api/.../abc instead of a number, date=31-02-2030 instead of an ISO date ... */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<Map<String, String>> handleTypeMismatch(MethodArgumentTypeMismatchException ex) {
        return body(HttpStatus.BAD_REQUEST, "Некорректное значение параметра '" + ex.getName() + "'");
    }

    /** @PreAuthorize said no: the user is logged in, but the role is not allowed. */
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<Map<String, String>> handleAccessDenied(AccessDeniedException ex) {
        return body(HttpStatus.FORBIDDEN, "Недостаточно прав для этого действия");
    }

    /** Keeps the status chosen by the code that threw it (403, 404, 503 ...). */
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> handleResponseStatus(ResponseStatusException ex) {
        String reason = ex.getReason() == null ? "Ошибка запроса" : ex.getReason();
        return ResponseEntity.status(ex.getStatusCode()).body(Map.of("message", reason));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleIllegalArgumentException(
        IllegalArgumentException ex
    ) {
        return body(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<Map<String, String>> handleRuntimeException(RuntimeException ex) {
        // business rule violations are thrown as RuntimeException with a readable
        // message; anything else is logged so that real bugs are not invisible
        log.warn("Request rejected: {}", ex.toString());
        return body(HttpStatus.CONFLICT, ex.getMessage());
    }

    /** ex.getMessage() may be null: Map.of(...) would throw NPE inside the handler. */
    private static ResponseEntity<Map<String, String>> body(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(
            Map.of("message", message == null || message.isBlank() ? "Ошибка запроса" : message)
        );
    }
}
