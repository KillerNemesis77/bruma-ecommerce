package co.bruma.adapters.db;

import co.bruma.application.Management;
import co.bruma.application.Management.Details;
import co.bruma.domain.Commerce.*;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
class Bootstrap implements ApplicationRunner {
  private final JdbcClient sql;
  private final PostgresStore db;
  private final Management management;
  private final PasswordEncoder encoder;
  private final Clock clock;

  @Value("${bruma.admin.email}")
  private String email;

  @Value("${bruma.admin.password}")
  private String password;

  @Value("${bruma.demo}")
  private boolean demo;

  Bootstrap(
      JdbcClient sql,
      PostgresStore db,
      Management management,
      PasswordEncoder encoder,
      Clock clock) {
    this.sql = sql;
    this.db = db;
    this.management = management;
    this.encoder = encoder;
    this.clock = clock;
  }

  @Override
  public void run(ApplicationArguments args) {
    db.write(
        () -> {
          sql.sql("select pg_advisory_xact_lock(714208)").query((r, n) -> true).single();
          if (sql.sql("select exists(select 1 from accounts where role='ADMIN' and enabled)")
              .query(Boolean.class)
              .single()) return null;
          if (!email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")
              || email.length() > 200
              || password.isBlank()
              || password.length() < 16
              || password.length() > 128)
            throw new IllegalStateException(
                "Configura ADMIN_EMAIL y ADMIN_PASSWORD (16 a 128 caracteres).");
          var admin =
              db.createAccount(
                  "Admin Bruma",
                  email.toLowerCase(Locale.ROOT),
                  encoder.encode(password),
                  Role.ADMIN);
          db.log(admin.id(), "ADMIN_BOOTSTRAP", "user/" + admin.id(), "Inicialización");
          if (demo) demoCatalog(new Actor(admin.id(), Role.ADMIN));
          return null;
        });
    password = null;
  }

  private void demoCatalog(Actor actor) {
    add(
        actor,
        "HUI-01",
        "Huila Rosado",
        "En grano",
        "Frutos rojos, miel y jazmín · 340 g",
        42000,
        32);
    add(
        actor,
        "NAR-02",
        "Nariño Volcán",
        "En grano",
        "Cacao, naranja y caramelo · 340 g",
        38500,
        18);
    add(
        actor,
        "QUI-03",
        "Quindío Niebla",
        "Molido",
        "Panela, avellana y vainilla · 340 g",
        36000,
        24);
    add(
        actor,
        "SIE-04",
        "Sierra Nevada",
        "En grano",
        "Chocolate intenso y almendra · 500 g",
        49000,
        12);
    add(actor, "CAU-05", "Cauca Floral", "Molido", "Flor de azahar y durazno · 340 g", 41000, 5);
    add(
        actor,
        "TOL-06",
        "Tolima Miel",
        "Descafeinado",
        "Manzana, dátiles y miel · 250 g",
        32500,
        21);
    add(
        actor,
        "CAL-07",
        "Caldas Reserva",
        "Edición especial",
        "Ciruela y uvas pasas · 250 g",
        59000,
        7);
    add(actor, "SAN-08", "Santander Sol", "Molido", "Cítricos, almendras y caña · 500 g", 46000, 0);
    add(actor, "ANT-09", "Antioquia Alto", "En grano", "Pera, chocolate y mora · 340 g", 39000, 16);
    var start = clock.instant().truncatedTo(ChronoUnit.MINUTES);
    management.configure(actor, new Campaign(start, start.plus(7, ChronoUnit.DAYS), 3, true));
  }

  private void add(
      Actor actor,
      String sku,
      String name,
      String category,
      String description,
      long price,
      int stock) {
    management.create(actor, new Details(sku, name, category, description, price, true), stock);
  }
}
