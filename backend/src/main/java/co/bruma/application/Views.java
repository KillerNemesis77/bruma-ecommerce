package co.bruma.application;

import co.bruma.domain.Commerce.*;
import java.time.Instant;
import java.util.List;

/** Consultas sin efectos secundarios para los adaptadores de entrada. */
public interface Views {
  record Catalog(List<Product> products, List<String> categories, long count) {}

  record Event(long id, Instant time, String actor, String action, String subject, String detail) {}

  record Movement(
      long id,
      Instant time,
      String actor,
      String sku,
      int delta,
      int balance,
      String reason,
      Long orderId) {}

  record Rank(long id, String label, long value) {}

  record Report(List<Product> active, List<Rank> products, List<Rank> customers) {}

  Catalog catalog(
      boolean all, String q, String category, long min, long max, boolean available, int page);

  Account account(long id);

  Product product(long id);

  List<Account> users(int page, String q);

  List<Event> events(int page);

  List<Movement> movements(int page, long product);

  Report report();

  interface Purchases {
    List<Order> listOrders(Actor actor, int page);

    Order order(long id, boolean lock);

    long countPurchases(long buyer);

    Campaign campaign(boolean lock);
  }
}
