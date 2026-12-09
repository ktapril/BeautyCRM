package ru.angeliclik.crm.common;

/** The request is valid, but conflicts with the current state: busy time, duplicate, ... (HTTP 409). */
public class ConflictException extends RuntimeException {
    public ConflictException(String message) {
        super(message);
    }
}
