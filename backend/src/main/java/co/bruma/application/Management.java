package co.bruma.application;

import co.bruma.application.Ports.*;
import co.bruma.domain.Commerce.*;
import co.bruma.domain.Problem;
import java.util.Locale;
import java.util.function.Function;

public final class Management {
  public interface Registry {
    Account createAccount(String name, String email, String hash, Role role);

    Account updateAccount(Account account);

    Product insertProduct(Details details);

    Product updateProduct(long id, long revision, Details details);

    void saveCampaign(Campaign campaign);
  }

  public record Details(
      String sku, String name, String category, String description, long price, boolean active) {
    public Details {
      sku = sku.strip().toUpperCase(Locale.ROOT);
      name = name.strip();
      description = description.strip();
      category = category.strip();
    }
  }

  private final Registry db;
  private final Transactions tx;
  private final Warehouse stock;
  private final Events events;
  private final Function<String, String> hash;

  public Management(
      Registry db, Transactions tx, Warehouse stock, Events events, Function<String, String> hash) {
    this.db = db;
    this.tx = tx;
    this.stock = stock;
    this.events = events;
    this.hash = hash;
  }

  public Account register(Actor actor, String name, String email, String password, Role role) {
    if (actor != null) actor.requireAdmin();
    if (actor == null && role != Role.CUSTOMER)
      throw new Problem(Problem.Kind.DENIED, "Rol no permitido.");
    if (password.isBlank() || password.length() < 12 || password.length() > 128)
      throw Problem.invalid("La contraseña requiere entre 12 y 128 caracteres.");
    String digest = hash.apply(password);
    return tx.write(
        () -> {
          var result =
              db.createAccount(name.strip(), email.strip().toLowerCase(Locale.ROOT), digest, role);
          events.log(
              actor == null ? result.id() : actor.id(),
              "USER_CREATED",
              "user/" + result.id(),
              role.name());
          return result;
        });
  }

  public Account update(Actor actor, Account account) {
    actor.requireAdmin();
    if (actor.id() == account.id() && (!account.enabled() || account.role() != Role.ADMIN))
      throw Problem.conflict("No puedes retirar tus propios permisos de administrador.");
    return tx.write(
        () -> {
          var updated = db.updateAccount(account);
          events.log(
              actor.id(),
              "USER_UPDATED",
              "user/" + updated.id(),
              updated.role() + " · " + (updated.enabled() ? "activo" : "inactivo"));
          return updated;
        });
  }

  public Product create(Actor actor, Details details, int initial) {
    actor.requireAdmin();
    if (initial < 0) throw Problem.invalid("El saldo inicial debe ser positivo o cero.");
    return tx.write(
        () -> {
          var product = db.insertProduct(details);
          if (initial > 0) stock.move(product, initial, actor.id(), null, "Saldo inicial");
          events.log(actor.id(), "PRODUCT_CREATED", "product/" + product.id(), details.sku());
          return stock.lockProduct(product.id());
        });
  }

  public Product edit(Actor actor, long id, long revision, Details details) {
    actor.requireAdmin();
    return tx.write(
        () -> {
          var product = db.updateProduct(id, revision, details);
          events.log(
              actor.id(),
              "PRODUCT_UPDATED",
              "product/" + id,
              product.sku()
                  + " · COP "
                  + product.price()
                  + " · "
                  + (product.active() ? "activo" : "inactivo"));
          return product;
        });
  }

  public Product adjust(Actor actor, long id, int delta, String reason) {
    actor.requireAdmin();
    return tx.write(
        () -> {
          stock.move(stock.lockProduct(id), delta, actor.id(), null, reason.strip());
          events.log(actor.id(), "STOCK_ADJUSTED", "product/" + id, delta + " · " + reason.strip());
          return stock.lockProduct(id);
        });
  }

  public Campaign configure(Actor actor, Campaign campaign) {
    actor.requireAdmin();
    return tx.write(
        () -> {
          db.saveCampaign(campaign);
          events.log(actor.id(), "CAMPAIGN_UPDATED", "campaign/1", campaign.toString());
          return campaign;
        });
  }
}
