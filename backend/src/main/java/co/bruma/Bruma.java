package co.bruma;

import co.bruma.adapters.db.PostgresStore;
import co.bruma.application.*;
import java.time.Clock;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.security.crypto.password.PasswordEncoder;

@SpringBootApplication
public class Bruma {
  public static void main(String[] args) {
    if (args.length == 1 && "migrate".equals(args[0])) {
      org.flywaydb.core.Flyway.configure()
          .dataSource(
              System.getenv("DB_URL"), System.getenv("DB_USER"), System.getenv("DB_PASSWORD"))
          .load()
          .migrate();
      return;
    }
    SpringApplication.run(Bruma.class, args);
  }

  @Bean
  Clock clock() {
    return Clock.systemUTC();
  }

  @Bean
  Orders orders(PostgresStore db, Clock clock) {
    return new Orders(db, db, db, db, clock);
  }

  @Bean
  Management management(PostgresStore db, PasswordEncoder encoder) {
    return new Management(db, db, db, db, encoder::encode);
  }
}
