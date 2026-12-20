package co.bruma.application;

import co.bruma.domain.Commerce.*;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;

public final class Ports {
  private Ports() {}

  public interface Transactions {
    <T> T write(Supplier<T> work);
  }

  public interface Events {
    void log(Long actor, String action, String subject, String detail);
  }

  public interface Warehouse {
    Product lockProduct(long id);

    Product randomAvailable();

    void move(Product product, int delta, long actor, Long orderId, String reason);
  }

  public interface Sales extends Views.Purchases {
    void lockBuyer(long id);

    Optional<Previous> previous(long buyer, UUID key);

    long insert(
        long buyer,
        Checkout checkout,
        String canonical,
        Instant now,
        Price price,
        List<Line> lines);

    void setStatus(long id, Status status);

    void setNote(long id, String note);
  }

  public record Previous(long id, String canonical) {}
}
