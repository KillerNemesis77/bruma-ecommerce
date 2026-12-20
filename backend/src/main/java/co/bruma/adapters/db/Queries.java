package co.bruma.adapters.db;

import co.bruma.application.AuthDirectory;
import co.bruma.application.Views;
import co.bruma.domain.Commerce.*;
import co.bruma.domain.Problem;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class Queries implements Views, AuthDirectory {
  private final JdbcClient sql;

  public Queries(JdbcClient sql) {
    this.sql = sql;
  }

  public Optional<Credentials> credentials(String email) {
    return sql.sql("select * from accounts where email=?")
        .param(email)
        .query(
            (r, n) ->
                new Credentials(PostgresStore.ACCOUNT.mapRow(r, n), r.getString("password_hash")))
        .optional();
  }

  public boolean active(long id, long revision) {
    return sql.sql("select exists(select 1 from accounts where id=? and enabled and revision=?)")
        .params(id, revision)
        .query(Boolean.class)
        .single();
  }

  public Catalog catalog(
      boolean all, String q, String category, long min, long max, boolean available, int page) {
    String filter =
        """
         from products where (:all or active) and (not :available or stock>0)
         and price between :min and :max and (:category='' or category=:category)
         and strpos(lower(name||' '||sku||' '||description||' '||category),lower(:q))>0
        """;
    var params =
        java.util.Map.of(
            "all",
            all,
            "available",
            available,
            "min",
            min,
            "max",
            max,
            "category",
            category,
            "q",
            q.strip());
    var products =
        sql.sql("select * " + filter + " order by id limit 24 offset :offset")
            .params(params)
            .param("offset", page * 24L)
            .query(PostgresStore.PRODUCT)
            .list();
    var categories =
        sql.sql("select distinct category from products where ? or active order by category")
            .param(all)
            .query(String.class)
            .list();
    return new Catalog(
        products,
        categories,
        sql.sql("select count(*) " + filter).params(params).query(Long.class).single());
  }

  public Product product(long id) {
    return sql.sql("select * from products where id=?")
        .param(id)
        .query(PostgresStore.PRODUCT)
        .optional()
        .orElseThrow(Problem::missing);
  }

  public Account account(long id) {
    return sql.sql("select * from accounts where id=?")
        .param(id)
        .query(PostgresStore.ACCOUNT)
        .optional()
        .orElseThrow(Problem::missing);
  }

  public List<Account> users(int page, String q) {
    return sql.sql(
            """
            select * from accounts where strpos(lower(display_name||' '||email),lower(?))>0
            order by id desc limit 25 offset ?
            """)
        .params(q.strip(), page * 25L)
        .query(PostgresStore.ACCOUNT)
        .list();
  }

  public List<Event> events(int page) {
    return sql.sql(
            """
            select e.*, coalesce(a.display_name,'Sistema') actor from audit_log e
            left join accounts a on e.actor_id=a.id order by e.id desc limit 25 offset ?
            """)
        .param(page * 25L)
        .query(
            (r, n) ->
                new Event(
                    r.getLong("id"),
                    r.getTimestamp("created_at").toInstant(),
                    r.getString("actor"),
                    r.getString("action"),
                    r.getString("subject"),
                    r.getString("detail")))
        .list();
  }

  public List<Movement> movements(int page, long product) {
    return sql.sql(
            """
            select m.*, a.display_name, p.sku from stock_movements m join accounts a on m.actor_id=a.id
            join products p on p.id=m.product_id where (?=0 or m.product_id=?) order by m.id desc limit 25 offset ?
            """)
        .params(product, product, page * 25L)
        .query(
            (r, n) ->
                new Movement(
                    r.getLong("id"),
                    r.getTimestamp("created_at").toInstant(),
                    r.getString("display_name"),
                    r.getString("sku"),
                    r.getInt("delta"),
                    r.getInt("balance"),
                    r.getString("reason"),
                    r.getObject("order_id", Long.class)))
        .list();
  }

  public Report report() {
    var active =
        sql.sql("select * from products where active order by name,id")
            .query(PostgresStore.PRODUCT)
            .list();
    var products =
        sql.sql(
                """
                select p.id,p.name,sum(i.quantity) as units from order_items i
                join products p on i.product_id=p.id join orders o on o.id=i.order_id
                where o.status<>'CANCELLED' group by p.id order by units desc,p.id limit 5
                """)
            .query((r, n) -> new Rank(r.getLong(1), r.getString(2), r.getLong(3)))
            .list();
    var customers =
        sql.sql(
                """
                select a.id,a.display_name,count(*) as purchases from orders o join accounts a on a.id=o.account_id
                where o.status<>'CANCELLED' group by a.id order by purchases desc,a.id limit 5
                """)
            .query((r, n) -> new Rank(r.getLong(1), r.getString(2), r.getLong(3)))
            .list();
    return new Report(active, products, customers);
  }
}
