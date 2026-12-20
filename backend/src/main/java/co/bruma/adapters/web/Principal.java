package co.bruma.adapters.web;

import co.bruma.domain.Commerce.*;
import java.util.List;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;

public final class Principal extends User {
  private final long id;
  private final Role role;
  private final long revision;

  Principal(long id, String email, String hash, Role role, boolean enabled, long revision) {
    super(
        email,
        hash,
        enabled,
        true,
        true,
        true,
        List.of(new SimpleGrantedAuthority("ROLE_" + role)));
    this.id = id;
    this.role = role;
    this.revision = revision;
  }

  public Actor actor() {
    return new Actor(id, role);
  }

  long revision() {
    return revision;
  }
}
