package co.bruma.adapters.web;

import co.bruma.application.*;
import co.bruma.application.Management.Details;
import co.bruma.domain.Commerce.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
class AdminApi {
  private final Management management;
  private final Views queries;
  private final Orders orders;

  AdminApi(Management management, Views queries, Orders orders) {
    this.management = management;
    this.queries = queries;
    this.orders = orders;
  }

  record ProductForm(
      @NotBlank @Pattern(regexp = "[a-zA-Z0-9_-]{1,32}") String sku,
      @NotBlank @Size(max = 100) String name,
      @NotBlank @Size(max = 50) String category,
      @NotNull @Size(max = 300) String description,
      @Min(1) @Max(100000000) long price,
      @NotNull Boolean active,
      @Min(0) @Max(1000000) Integer initial,
      @Min(0) Long revision) {
    Details details() {
      return new Details(sku, name, category, description, price, active);
    }
  }

  @PostMapping("/products")
  @ResponseStatus(HttpStatus.CREATED)
  Product add(@AuthenticationPrincipal Principal user, @Valid @RequestBody ProductForm body) {
    return management.create(
        user.actor(), body.details(), body.initial() == null ? 0 : body.initial());
  }

  @PutMapping("/products/{id}")
  Product edit(
      @AuthenticationPrincipal Principal user,
      @PathVariable long id,
      @Valid @RequestBody ProductForm body) {
    if (body.revision() == null)
      throw co.bruma.domain.Problem.invalid("Se requiere la revisión del producto.");
    if (body.initial() != null && body.initial() != 0)
      throw co.bruma.domain.Problem.invalid("Para cambiar el stock registra un movimiento.");
    return management.edit(user.actor(), id, body.revision(), body.details());
  }

  record Adjustment(
      @Min(-1000000) @Max(1000000) int delta, @NotBlank @Size(max = 140) String reason) {}

  @PostMapping("/products/{id}/movements")
  Product adjust(
      @AuthenticationPrincipal Principal user,
      @PathVariable long id,
      @Valid @RequestBody Adjustment body) {
    return management.adjust(user.actor(), id, body.delta(), body.reason());
  }

  @GetMapping("/movements")
  List<Views.Movement> movements(
      @RequestParam(defaultValue = "0") @Min(0) int page,
      @RequestParam(defaultValue = "0") @Min(0) long product) {
    return queries.movements(page, product);
  }

  @GetMapping("/users")
  List<Account> users(
      @RequestParam(defaultValue = "0") @Min(0) int page,
      @RequestParam(defaultValue = "") @Size(max = 100) String q) {
    return queries.users(page, q);
  }

  record NewUser(
      @NotBlank @Size(max = 80) String name,
      @NotBlank @Email @Size(max = 200) String email,
      @NotBlank @Size(min = 12, max = 128) String password,
      @NotNull Role role) {}

  @PostMapping("/users")
  @ResponseStatus(HttpStatus.CREATED)
  Account create(@AuthenticationPrincipal Principal user, @Valid @RequestBody NewUser body) {
    return management.register(
        user.actor(), body.name(), body.email(), body.password(), body.role());
  }

  record UserForm(
      @NotBlank @Size(max = 80) String name,
      @NotBlank @Email @Size(max = 200) String email,
      @NotNull Role role,
      @NotNull Boolean enabled,
      @NotNull @Min(0) Long revision) {}

  @PutMapping("/users/{id}")
  Account update(
      @AuthenticationPrincipal Principal user,
      @PathVariable long id,
      @Valid @RequestBody UserForm body) {
    return management.update(
        user.actor(),
        new Account(
            id,
            body.email().strip().toLowerCase(Locale.ROOT),
            body.name().strip(),
            body.role(),
            body.enabled(),
            body.revision()));
  }

  @PutMapping("/campaign")
  Campaign campaign(@AuthenticationPrincipal Principal user, @RequestBody Campaign campaign) {
    return management.configure(user.actor(), campaign);
  }

  @PostMapping("/orders/{id}/fulfill")
  Order fulfill(@AuthenticationPrincipal Principal user, @PathVariable long id) {
    return orders.transition(user.actor(), id, Status.FULFILLED);
  }

  @GetMapping("/users/{id}")
  Account account(@PathVariable long id) {
    return queries.account(id);
  }

  @DeleteMapping("/users/{id}")
  Account disable(
      @AuthenticationPrincipal Principal user,
      @PathVariable long id,
      @RequestParam @Min(0) long revision) {
    var current = queries.account(id);
    return management.update(
        user.actor(),
        new Account(id, current.email(), current.name(), current.role(), false, revision));
  }

  @DeleteMapping("/products/{id}")
  Product retire(
      @AuthenticationPrincipal Principal user,
      @PathVariable long id,
      @RequestParam @Min(0) long revision) {
    var current = queries.product(id);
    return management.edit(
        user.actor(),
        id,
        revision,
        new Details(
            current.sku(),
            current.name(),
            current.category(),
            current.description(),
            current.price(),
            false));
  }

  @GetMapping("/reports")
  Views.Report reports() {
    return queries.report();
  }

  @GetMapping("/audit")
  List<Views.Event> events(@RequestParam(defaultValue = "0") @Min(0) int page) {
    return queries.events(page);
  }
}
