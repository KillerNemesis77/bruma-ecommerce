package co.bruma;

import static org.junit.jupiter.api.Assertions.*;

import co.bruma.adapters.db.*;
import co.bruma.application.*;
import co.bruma.domain.Commerce.*;
import co.bruma.domain.Problem;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.simple.JdbcClient;

@EnabledIfEnvironmentVariable(
    named = "DB_TEST_URL",
    matches = "jdbc:postgresql://.*/[a-zA-Z0-9_]+_test")
@SpringBootTest(
    properties = {
      "spring.datasource.url=${DB_TEST_URL}", "spring.flyway.url=${DB_TEST_URL}",
      "bruma.demo=false", "bruma.admin.email=integration@example.test",
      "bruma.admin.password=${random.uuid}"
    })
class PostgresTest {
  @Autowired PostgresStore db;
  @Autowired Orders orders;
  @Autowired Management management;
  @Autowired Queries queries;
  @Autowired JdbcClient sql;
  private Actor admin;
  private Actor buyer;
  private Product product;

  @BeforeEach
  void setup() {
    var id = sql.sql("select min(id) from accounts where role='ADMIN'").query(Long.class).single();
    admin = new Actor(id, Role.ADMIN);
    buyer = customer();
    var now = Instant.now();
    management.configure(admin, new Campaign(now.minusSeconds(120), now.plusSeconds(300), 1, true));
    product =
        management.create(
            admin,
            new Management.Details(
                UUID.randomUUID().toString().substring(0, 18), "Prueba", "Test", "", 1000, true),
            1);
  }

  private Actor customer() {
    return new Actor(
        db.createAccount("Cliente", UUID.randomUUID() + "@example.test", "unused", Role.CUSTOMER)
            .id(),
        Role.CUSTOMER);
  }

  private Checkout cart(int qty) {
    return new Checkout(UUID.randomUUID(), false, List.of(new Item(product.id(), qty)));
  }

  @Test
  void retryIsIdempotentAndCancelRestoresOnce() {
    var cart = cart(1);
    var order = orders.place(buyer, cart);
    assertEquals(900, order.total());
    assertEquals(order.id(), orders.place(buyer, cart).id());
    assertThrows(
        Problem.class, () -> orders.place(buyer, new Checkout(cart.key(), true, List.of())));
    assertThrows(Problem.class, () -> orders.transition(customer(), order.id(), Status.CANCELLED));
    assertThrows(Problem.class, () -> orders.transition(buyer, order.id(), Status.FULFILLED));
    assertEquals("Portería", orders.annotate(buyer, order.id(), "Portería").note());
    orders.transition(buyer, order.id(), Status.CANCELLED);
    assertThrows(Problem.class, () -> orders.transition(admin, order.id(), Status.CANCELLED));
    assertEquals(1, db.lockProduct(product.id()).stock());
    assertEquals(0, db.countPurchases(buyer.id()));
    assertEquals(3, queries.movements(0, product.id()).size());
    assertTrue(queries.report().products().stream().noneMatch(p -> p.id() == product.id()));
  }

  @Test
  void twoBuyersCompeteForOneUnit() throws Exception {
    var other = customer();
    var start = new CyclicBarrier(2);
    try (var pool = Executors.newFixedThreadPool(2)) {
      var tasks =
          List.of(buyer, other).stream()
              .map(
                  actor ->
                      pool.submit(
                          () -> {
                            start.await(5, TimeUnit.SECONDS);
                            try {
                              orders.place(actor, cart(1));
                              return 1;
                            } catch (Problem ex) {
                              assertEquals(Problem.Kind.CONFLICT, ex.kind);
                              return 0;
                            }
                          }))
              .toList();
      assertEquals(
          1, tasks.get(0).get(10, TimeUnit.SECONDS) + tasks.get(1).get(10, TimeUnit.SECONDS));
    }
    assertEquals(0, db.lockProduct(product.id()).stock());
  }

  @Test
  void auditFailureRollsBackStockAndOrder() {
    var service =
        new Orders(
            db,
            db,
            (actor, action, subject, detail) -> {
              throw new IllegalStateException();
            },
            db,
            java.time.Clock.systemUTC());
    assertThrows(IllegalStateException.class, () -> service.place(buyer, cart(1)));
    assertEquals(1, db.lockProduct(product.id()).stock());
    assertEquals(0, db.countPurchases(buyer.id()));
    assertEquals(1, queries.movements(0, product.id()).size());
    assertThrows(
        DataAccessException.class, () -> sql.sql("delete from audit_log where false").update());
  }

  @Test
  void randomUsesServerStockAndLoyalty() {
    management.adjust(admin, product.id(), 1, "Entrada");
    var first = orders.place(buyer, cart(1));
    orders.transition(admin, first.id(), Status.FULFILLED);
    assertThrows(Problem.class, () -> orders.transition(buyer, first.id(), Status.CANCELLED));
    var second = orders.place(buyer, new Checkout(UUID.randomUUID(), true, List.of()));
    assertEquals(50, second.basePercent());
    assertEquals(5, second.extraPercent());
    assertEquals(1, second.items().size());
    assertEquals(2, db.listOrders(buyer, 0).size());
  }

  @Test
  void adminOnlyAndOptimisticLocking() {
    assertThrows(Problem.class, () -> management.adjust(buyer, product.id(), 5, "No"));
    var newDetails = new Management.Details(product.sku(), "Editado", "Test", "", 1400, false);
    management.edit(admin, product.id(), 0, newDetails);
    assertThrows(Problem.class, () -> management.edit(admin, product.id(), 0, newDetails));
    assertThrows(Problem.class, () -> orders.place(buyer, cart(1)));
    assertEquals(0, queries.catalog(false, product.sku(), "", 0, 2000, false, 0).count());
    assertEquals(1, queries.catalog(true, product.sku(), "", 1000, 1500, true, 0).count());
  }
}
