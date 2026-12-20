package co.bruma.application;

import co.bruma.application.Ports.*;
import co.bruma.domain.Commerce.*;
import co.bruma.domain.Problem;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;

public final class Orders {
  private final Sales sales;
  private final Warehouse stock;
  private final Events audit;
  private final Transactions tx;
  private final Clock clock;

  public Orders(Sales sales, Warehouse stock, Events audit, Transactions tx, Clock clock) {
    this.sales = sales;
    this.stock = stock;
    this.audit = audit;
    this.tx = tx;
    this.clock = clock;
  }

  public Order place(Actor actor, Checkout request) {
    var quantities = request.quantities();
    String canonical = request.random() ? "random" : quantities.toString();
    return tx.write(
        () -> {
          sales.lockBuyer(actor.id());
          var previous = sales.previous(actor.id(), request.key());
          if (previous.isPresent()) {
            if (!canonical.equals(previous.get().canonical()))
              throw Problem.conflict("La clave ya identifica otro pedido.");
            return sales.order(previous.get().id(), false);
          }
          // Fijar el orden de bloqueo evita ciclos entre carritos con productos compartidos.
          var products =
              request.random()
                  ? List.of(stock.randomAvailable())
                  : quantities.keySet().stream().map(stock::lockProduct).toList();
          var lines = new ArrayList<Line>();
          for (var p : products) {
            if (!p.active()) throw Problem.conflict("Producto inactivo: " + p.sku());
            int units = quantities.getOrDefault(p.id(), 1);
            p.balanceAfter(-units);
            lines.add(new Line(p.id(), p.sku(), p.name(), p.price(), units));
          }
          long subtotal = lines.stream().mapToLong(Line::amount).sum();
          Campaign campaign = sales.campaign(true);
          long previousCount = sales.countPurchases(actor.id());
          var now = clock.instant().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
          var price = campaign.price(subtotal, request.random(), previousCount, now);
          long id = sales.insert(actor.id(), request, canonical, now, price, lines);
          for (var p : products) {
            stock.move(p, -quantities.getOrDefault(p.id(), 1), actor.id(), id, "Venta");
          }
          audit.log(actor.id(), "ORDER_PLACED", "order/" + id, "COP " + price.total());
          return sales.order(id, false);
        });
  }

  public Order transition(Actor actor, long id, Status target) {
    if (target == Status.FULFILLED) actor.requireAdmin();
    if (target != Status.FULFILLED && target != Status.CANCELLED)
      throw Problem.invalid("Estado inválido.");
    return tx.write(
        () -> {
          var order = sales.order(id, true);
          order.checkEditable(actor);
          if (target == Status.CANCELLED) {
            sales.lockBuyer(order.accountId());
            for (var line : order.items()) {
              stock.move(
                  stock.lockProduct(line.productId()),
                  line.quantity(),
                  actor.id(),
                  id,
                  "Anulación");
            }
          }
          sales.setStatus(id, target);
          audit.log(actor.id(), "ORDER_" + target, "order/" + id, "");
          return sales.order(id, false);
        });
  }

  public Order annotate(Actor actor, long id, String note) {
    return tx.write(
        () -> {
          sales.order(id, true).checkEditable(actor);
          sales.setNote(id, note.strip());
          audit.log(actor.id(), "ORDER_EDITED", "order/" + id, "Nota actualizada");
          return sales.order(id, false);
        });
  }
}
