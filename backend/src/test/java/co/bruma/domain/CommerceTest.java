package co.bruma.domain;

import static org.junit.jupiter.api.Assertions.*;

import co.bruma.domain.Commerce.*;
import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class CommerceTest {
  private final Instant start = Instant.parse("2026-12-19T05:00:00Z");
  private final Instant end = start.plusSeconds(3600);
  private final Campaign campaign = new Campaign(start, end, 3, true);

  @ParameterizedTest
  @CsvSource({
    "-1,false,3,0,0",
    "0,false,2,10,0",
    "0,false,3,10,5",
    "1,true,0,50,0",
    "3599,true,4,50,5",
    "3600,true,4,0,0",
    "3600,false,3,0,0"
  })
  void discounts(int offset, boolean random, int prior, int base, int extra) {
    var p = campaign.price(10000, random, prior, start.plusSeconds(offset));
    assertEquals(base, p.basePercent());
    assertEquals(extra, p.extraPercent());
    assertEquals(10000 - (base + extra) * 100, p.total());
  }

  @Test
  void disabledCampaignAndInvalidRange() {
    assertEquals(100, new Campaign(start, end, 1, false).price(100, true, 10, start).total());
    assertThrows(Problem.class, () -> new Campaign(end, start, 1, true));
    assertThrows(Problem.class, () -> new Campaign(start, start, 1, true));
    assertThrows(Problem.class, () -> new Campaign(start, end, 0, true));
  }

  @Test
  void roundsOnceInPesos() {
    assertEquals(2, campaign.price(10, false, 3, start).discount());
    assertEquals(51, campaign.price(101, true, 2, start).discount());
    assertEquals(55000000000L, campaign.price(100000000000L, true, 3, start).discount());
  }

  @Test
  void rejectsInvalidCarts() {
    var id = UUID.randomUUID();
    var one = new Item(1, 1);
    for (var cart :
        List.of(
            new Checkout(id, true, List.of(one)),
            new Checkout(id, false, List.of()),
            new Checkout(id, false, List.of(one, one)),
            new Checkout(id, false, List.of(new Item(2, 101))),
            new Checkout(id, false, List.of(new Item(1, 0))),
            new Checkout(id, false, Collections.nCopies(51, one))))
      assertThrows(Problem.class, cart::quantities);
  }

  @Test
  void locksInStableOrder() {
    var cart = new Checkout(UUID.randomUUID(), false, List.of(new Item(3, 1), new Item(2, 1)));
    assertEquals(List.of(2L, 3L), List.copyOf(cart.quantities().keySet()));
  }

  @Test
  void stockIsBounded() {
    var p = new Product(1, "A", "A", "A", "", 500, true, 3, 0);
    assertEquals(0, p.balanceAfter(-3));
    for (int delta : new int[] {-4, 0, 1000000, Integer.MAX_VALUE})
      assertThrows(Problem.class, () -> p.balanceAfter(delta));
  }

  @Test
  void protectsCustomerOrders() {
    var buyer = new Actor(1, Role.CUSTOMER);
    assertThrows(Problem.class, buyer::requireAdmin);
    var order = new Order(1, 2, "x", start, Status.PLACED, false, 0, 0, 1, 0, 1, "", List.of());
    assertEquals(
        Problem.Kind.MISSING, assertThrows(Problem.class, () -> order.checkEditable(buyer)).kind);
    assertDoesNotThrow(() -> order.checkEditable(new Actor(3, Role.ADMIN)));
  }
}
