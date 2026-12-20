package co.bruma.application;

import co.bruma.domain.Commerce.Account;
import java.util.Optional;

public interface AuthDirectory {
  record Credentials(Account account, String hash) {
    @Override
    public String toString() {
      return "Credentials[protected]";
    }
  }

  Optional<Credentials> credentials(String email);

  boolean active(long id, long revision);
}
