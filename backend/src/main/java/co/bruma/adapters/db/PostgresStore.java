package co.bruma.adapters.db;

import co.bruma.application.Management.*;
import co.bruma.application.Ports.*;
import co.bruma.domain.Commerce.*;
import co.bruma.domain.Problem;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.support.TransactionTemplate;

@Repository
public class PostgresStore implements Sales, Warehouse, Registry, Transactions, Events {
  private final JdbcClient sql;
  private final TransactionTemplate tx;
  static final RowMapper<Product> PRODUCT =
      (r, n) ->
          new Product(
              r.getLong("id"),
              r.getString("sku"),
              r.getString("name"),
              r.getString("category"),
              r.getString("description"),
              r.getLong("price"),
              r.getBoolean("active"),
              r.getInt("stock"),
              r.getLong("revision"));
  static final RowMapper<Account> ACCOUNT =
      (r, n) ->
          new Account(
              r.getLong("id"),
              r.getString("email"),
              r.getString("display_name"),
              Role.valueOf(r.getString("role")),
              r.getBoolean("enabled"),
              r.getLong("revision"));

  public PostgresStore(JdbcClient sql, TransactionTemplate tx) {
    this.sql = sql;
    this.tx = tx;
  }

  public <T> T write(Supplier<T> work) {
    return tx.execute(status -> work.get());
  }

  public void log(Long actor, String action, String subject, String detail) {
    sql.sql("insert into audit_log(actor_id,action,subject,detail) values (?,?,?,?)")
        .params(actor, action, subject, detail)
        .update();
  }

  public Account createAccount(String name, String email, String hash, Role role) {
    return sql.sql(
            "insert into accounts(display_name,email,password_hash,role) values (?,?,?,?) returning"
                + " *")
        .params(name, email, hash, role.name())
        .query(ACCOUNT)
        .single();
  }

  public Account updateAccount(Account a) {
    return sql.sql(
            """
            update accounts set display_name=?,email=?,role=?,enabled=?,revision=revision+1
            where id=? and revision=? returning *
            """)
        .params(a.name(), a.email(), a.role().name(), a.enabled(), a.id(), a.revision())
        .query(ACCOUNT)
        .optional()
        .orElseThrow(PostgresStore::stale);
  }

  private static Problem stale() {
    return Problem.conflict("El registro cambió. Actualiza la vista antes de guardar.");
  }

  public Product insertProduct(Details d) {
    return sql.sql(
            "insert into products(sku,name,category,description,price,active) values (?,?,?,?,?,?)"
                + " returning *")
        .params(d.sku(), d.name(), d.category(), d.description(), d.price(), d.active())
        .query(PRODUCT)
        .single();
  }

  public Product updateProduct(long id, long revision, Details d) {
    return sql.sql(
            """
            update products set sku=?,name=?,category=?,description=?,price=?,active=?,revision=revision+1
            where id=? and revision=? returning *
            """)
        .params(
            d.sku(), d.name(), d.category(), d.description(), d.price(), d.active(), id, revision)
        .query(PRODUCT)
        .optional()
        .orElseThrow(PostgresStore::stale);
  }

  public Product lockProduct(long id) {
    return sql.sql("select * from products where id=? for update")
        .param(id)
        .query(PRODUCT)
        .optional()
        .orElseThrow(Problem::missing);
  }

  public Product randomAvailable() {
    return sql.sql(
            "select * from products where active and stock>0 order by random() limit 1 for update")
        .query(PRODUCT)
        .optional()
        .orElseThrow(() -> Problem.conflict("No hay productos disponibles."));
  }

  public void move(Product p, int delta, long actor, Long orderId, String reason) {
    int balance = p.balanceAfter(delta);
    sql.sql("update products set stock=? where id=?").params(balance, p.id()).update();
    sql.sql(
            """
            insert into stock_movements(product_id,actor_id,order_id,delta,balance,reason) values (?,?,?,?,?,?)
            """)
        .params(p.id(), actor, orderId, delta, balance, reason)
        .update();
  }

  public void lockBuyer(long id) {
    sql.sql("select id from accounts where id=? for no key update")
        .param(id)
        .query(Long.class)
        .single();
  }

  public Optional<Previous> previous(long buyer, UUID key) {
    return sql.sql("select id,request_body from orders where account_id=? and request_key=?")
        .params(buyer, key)
        .query((r, n) -> new Previous(r.getLong(1), r.getString(2)))
        .optional();
  }

  public long countPurchases(long buyer) {
    return sql.sql("select count(*) from orders where account_id=? and status<>'CANCELLED'")
        .param(buyer)
        .query(Long.class)
        .single();
  }

  public Campaign campaign(boolean lock) {
    return sql.sql("select * from campaign where id=1" + (lock ? " for share" : ""))
        .query(
            (r, n) ->
                new Campaign(
                    r.getTimestamp("starts_at").toInstant(),
                    r.getTimestamp("ends_at").toInstant(),
                    r.getInt("threshold"),
                    r.getBoolean("enabled")))
        .single();
  }

  public void saveCampaign(Campaign c) {
    sql.sql("update campaign set starts_at=?,ends_at=?,threshold=?,enabled=? where id=1")
        .params(
            Timestamp.from(c.startsAt()), Timestamp.from(c.endsAt()), c.threshold(), c.enabled())
        .update();
  }

  public long insert(
      long buyer, Checkout checkout, String canonical, Instant now, Price price, List<Line> lines) {
    long id =
        sql.sql(
                """
                insert into orders(account_id,request_key,request_body,registered_at,status,random_order,
                  base_percent,extra_percent,subtotal,discount) values (?,?,?,?,'PLACED',?,?,?,?,?) returning id
                """)
            .params(
                buyer,
                checkout.key(),
                canonical,
                Timestamp.from(now),
                checkout.random(),
                price.basePercent(),
                price.extraPercent(),
                price.subtotal(),
                price.discount())
            .query(Long.class)
            .single();
    for (var line : lines) {
      sql.sql(
              "insert into order_items(order_id,product_id,name,sku,unit_price,quantity) values"
                  + " (?,?,?,?,?,?)")
          .params(id, line.productId(), line.name(), line.sku(), line.unitPrice(), line.quantity())
          .update();
    }
    return id;
  }

  public Order order(long id, boolean lock) {
    return orders("where o.id=:id" + (lock ? " for update of o" : ""), Map.of("id", id)).stream()
        .findFirst()
        .orElseThrow(Problem::missing);
  }

  public List<Order> listOrders(Actor actor, int page) {
    return orders(
        "where (:admin or o.account_id=:buyer) order by o.id desc limit 25 offset :offset",
        Map.of("admin", actor.admin(), "buyer", actor.id(), "offset", page * 25L));
  }

  private record Entry(long id, Line line) {}

  private List<Order> orders(String clause, Map<String, ?> params) {
    var rows =
        sql.sql(
                "select o.*, a.display_name from orders o join accounts a on a.id=o.account_id "
                    + clause)
            .params(params)
            .query(
                (r, n) ->
                    new Order(
                        r.getLong("id"),
                        r.getLong("account_id"),
                        r.getString("display_name"),
                        r.getTimestamp("registered_at").toInstant(),
                        Status.valueOf(r.getString("status")),
                        r.getBoolean("random_order"),
                        r.getInt("base_percent"),
                        r.getInt("extra_percent"),
                        r.getLong("subtotal"),
                        r.getLong("discount"),
                        r.getLong("total"),
                        r.getString("note"),
                        new ArrayList<>()))
            .list();
    if (!rows.isEmpty()) {
      var byId = rows.stream().collect(Collectors.toMap(Order::id, Order::items));
      sql.sql("select * from order_items where order_id in (:ids) order by product_id")
          .param("ids", byId.keySet())
          .query(
              (r, n) ->
                  new Entry(
                      r.getLong("order_id"),
                      new Line(
                          r.getLong("product_id"),
                          r.getString("sku"),
                          r.getString("name"),
                          r.getLong("unit_price"),
                          r.getInt("quantity"))))
          .list()
          .forEach(entry -> byId.get(entry.id()).add(entry.line()));
    }
    return rows;
  }

  public void setStatus(long id, Status status) {
    sql.sql("update orders set status=? where id=?").params(status.name(), id).update();
  }

  public void setNote(long id, String note) {
    sql.sql("update orders set note=? where id=?").params(note, id).update();
  }
}
