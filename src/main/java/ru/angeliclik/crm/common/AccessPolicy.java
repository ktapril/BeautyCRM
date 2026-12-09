package ru.angeliclik.crm.common;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import ru.angeliclik.crm.auth.User;
import ru.angeliclik.crm.auth.UserRepository;

/**
 * Row-level access rules that cannot be expressed by a role alone
 * ("a master may see only HIS OWN schedule"). Role-level rules stay in
 * @PreAuthorize on the controllers; the database - not the token - decides
 * which master card belongs to the logged-in user.
 */
@Component
public class AccessPolicy {

    private final UserRepository userRepository;

    public AccessPolicy(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public boolean isStaff(Authentication authentication) {
        return hasRole(authentication, "ROLE_OWNER") || hasRole(authentication, "ROLE_ADMIN");
    }

    /** OWNER / ADMIN, or a MASTER looking at his own card. */
    @Transactional(readOnly = true)
    public void requireStaffOrOwnMaster(Authentication authentication, Long masterId) {
        if (isStaff(authentication) || isOwnMaster(authentication, masterId)) {
            return;
        }
        throw new AccessDeniedException("Нет доступа к данным этого мастера");
    }

    /** Same as above, but a CLIENT may read too (needed to choose a master and a time online). */
    @Transactional(readOnly = true)
    public void requireStaffOwnMasterOrClient(Authentication authentication, Long masterId) {
        if (hasRole(authentication, "ROLE_CLIENT")) {
            return;
        }
        requireStaffOrOwnMaster(authentication, masterId);
    }

    private boolean isOwnMaster(Authentication authentication, Long masterId) {
        if (!hasRole(authentication, "ROLE_MASTER")) {
            return false;
        }

        User user = userRepository.findByEmailIgnoreCase(authentication.getName()).orElse(null);

        return user != null
                && user.getMaster() != null
                && user.getMaster().getId().equals(masterId);
    }

    private static boolean hasRole(Authentication authentication, String authority) {
        return authentication != null
                && authentication.getAuthorities().stream()
                        .anyMatch(granted -> authority.equals(granted.getAuthority()));
    }
}
