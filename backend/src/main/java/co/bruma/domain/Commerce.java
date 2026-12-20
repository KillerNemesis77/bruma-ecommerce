package co.bruma.domain;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;

public final class Commerce {
  private Commerce() {}

  public enum Role {
    ADMIN,
    CUSTOMER
  }

  public enum Status {
    PLACED,
    FULFILLED,
    CANCELLED
  }

  public record Actor(long id, Role role) {
    public boolean admin() {
      return role == Role.ADMIN;
    }

    public void requireAdmin() {
      if (!admin()) throw new Problem(Problem.Kind.DENIED, "Se requiere un administrador.");
    }
  }

  public record Account(
      long id, String email, String name, Role role, boolean enabled, long revision) {}

  public record Product(
      long id,
      String sku,
      String name,
      String category,
      String description,
      long price,
      boolean active,
      int stock,
      long revision) {
    public int balanceAfter(int delta) {
      long next = (long) stock + delta;
      if (next < 0) throw Problem.conflict("Stock insuficiente para " + name + ".");
      if (next > 1_000_000) throw Problem.conflict("Se excede el límite de existencias.");
      if (delta == 0) throw Problem.invalid("El movimiento no puede ser cero.");
      return (int) next;
    }
  }

  public record Campaign(Instant startsAt, Instant endsAt, int threshold, boolean enabled) {
    public Campaign {
      if (startsAt == null
          || endsAt == null
          || !startsAt.isBefore(endsAt)
          || threshold < 1
          || threshold > 1000) throw Problem.invalid("Revisa el rango y el umbral.");
    }

    public boolean applies(Instant at) {
      return enabled && !at.isBefore(startsAt) && at.isBefore(endsAt);
    }

    public Price price(long subtotal, boolean random, long previous, Instant at) {
      boolean active = applies(at);
      int base = active ? (random ? 50 : 10) : 0;
      int extra = active && previous >= threshold ? 5 : 0;
      // Pesos colombianos enteros. El redondeo se aplica una sola vez al pedido.
      long discount = (Math.multiplyExact(subtotal, base + extra) + 50) / 100;
      return new Price(subtotal, base, extra, discount);
    }
  }

  public record Price(long subtotal, int basePercent, int extraPercent, long discount) {
    public long total() {
      return subtotal - discount;
    }
  }

  public record Item(long productId, int quantity) {}

  public record Checkout(UUID key, boolean random, List<Item> items) {
    public Map<Long, Integer> quantities() {
      if (key == null || items == null || items.size() > 50 || random != items.isEmpty())
        throw Problem.invalid(
            "Envía entre 1 y 50 productos o elige un pedido aleatorio sin líneas.");
      var result = new TreeMap<Long, Integer>();
      for (var item : items) {
        if (item == null || item.productId <= 0 || item.quantity < 1 || item.quantity > 100)
          throw Problem.invalid("Cada cantidad debe estar entre 1 y 100.");
        if (result.put(item.productId, item.quantity) != null)
          throw Problem.invalid("Hay productos repetidos.");
      }
      return result;
    }
  }

  public record Line(long productId, String sku, String name, long unitPrice, int quantity) {
    public long amount() {
      return Math.multiplyExact(unitPrice, quantity);
    }
  }

  public record Order(
      long id,
      long accountId,
      String customer,
      Instant registeredAt,
      Status status,
      boolean randomOrder,
      int basePercent,
      int extraPercent,
      long subtotal,
      long discount,
      long total,
      String note,
      List<Line> items) {
    public void checkEditable(Actor actor) {
      if (actor.id != accountId && !actor.admin()) throw Problem.missing();
      if (status != Status.PLACED) throw Problem.conflict("El pedido ya está cerrado.");
    }
  }
}
