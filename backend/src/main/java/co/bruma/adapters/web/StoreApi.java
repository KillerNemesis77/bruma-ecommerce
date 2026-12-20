package co.bruma.adapters.web;

import co.bruma.application.*;
import co.bruma.application.Views.Purchases;
import co.bruma.domain.Commerce.*;
import co.bruma.domain.Problem;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Clock;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
class StoreApi {
  private final Purchases db;
  private final Views queries;
  private final Orders orders;
  private final Management management;
  private final Clock clock;

  StoreApi(Purchases db, Views queries, Orders orders, Management management, Clock clock) {
    this.db = db;
    this.queries = queries;
    this.orders = orders;
    this.management = management;
    this.clock = clock;
  }

  @GetMapping("/health")
  Map<String, String> health() {
    db.campaign(false);
    return Map.of("status", "UP");
  }

  @GetMapping("/csrf")
  Map<String, String> csrf(CsrfToken token) {
    return Map.of("token", token.getToken());
  }

  record Registration(
      @NotBlank @Size(max = 80) String name,
      @Email @NotBlank @Size(max = 200) String email,
      @NotBlank @Size(min = 12, max = 128) String password) {}

  @PostMapping("/register")
  @ResponseStatus(HttpStatus.CREATED)
  Account register(@Valid @RequestBody Registration form) {
    return management.register(null, form.name(), form.email(), form.password(), Role.CUSTOMER);
  }

  @GetMapping("/me")
  Map<String, Object> me(@AuthenticationPrincipal Principal user) {
    long id = user.actor().id();
    var campaign = db.campaign(false);
    long count = db.countPurchases(id);
    return Map.of(
        "user",
        queries.account(id),
        "purchases",
        count,
        "campaign",
        campaign,
        "frequent",
        count >= campaign.threshold(),
        "inWindow",
        campaign.applies(clock.instant()));
  }

  @GetMapping("/products")
  Views.Catalog products(
      @AuthenticationPrincipal Principal user,
      @RequestParam(defaultValue = "") @Size(max = 100) String q,
      @RequestParam(defaultValue = "") @Size(max = 50) String category,
      @RequestParam(defaultValue = "0") @Min(0) long min,
      @RequestParam(defaultValue = "100000000") @Min(0) long max,
      @RequestParam(defaultValue = "false") boolean available,
      @RequestParam(defaultValue = "false") boolean all,
      @RequestParam(defaultValue = "0") @Min(0) int page) {
    if (min > max) throw Problem.invalid("El mínimo supera al máximo.");
    if (all) user.actor().requireAdmin();
    return queries.catalog(all, q, category, min, max, available, page);
  }

  @GetMapping("/products/{id}")
  Product product(@AuthenticationPrincipal Principal user, @PathVariable long id) {
    var product = queries.product(id);
    if (!product.active() && !user.actor().admin()) throw Problem.missing();
    return product;
  }

  @GetMapping("/orders")
  List<Order> list(
      @AuthenticationPrincipal Principal user, @RequestParam(defaultValue = "0") @Min(0) int page) {
    return db.listOrders(user.actor(), page);
  }

  @GetMapping("/orders/{id}")
  Order order(@AuthenticationPrincipal Principal user, @PathVariable long id) {
    var order = db.order(id, false);
    if (order.accountId() != user.actor().id() && !user.actor().admin()) throw Problem.missing();
    return order;
  }

  record Cart(boolean random, @NotNull @Size(max = 50) List<Item> items) {}

  @PostMapping("/orders")
  @ResponseStatus(HttpStatus.CREATED)
  Order place(
      @AuthenticationPrincipal Principal user,
      @RequestHeader("Idempotency-Key") UUID key,
      @Valid @RequestBody Cart cart) {
    return orders.place(user.actor(), new Checkout(key, cart.random(), cart.items()));
  }

  record Note(@NotNull @Size(max = 250) String note) {}

  @PatchMapping("/orders/{id}")
  Order note(
      @AuthenticationPrincipal Principal user,
      @PathVariable long id,
      @Valid @RequestBody Note body) {
    return orders.annotate(user.actor(), id, body.note());
  }

  @DeleteMapping("/orders/{id}")
  Order cancel(@AuthenticationPrincipal Principal user, @PathVariable long id) {
    return orders.transition(user.actor(), id, Status.CANCELLED);
  }
}
