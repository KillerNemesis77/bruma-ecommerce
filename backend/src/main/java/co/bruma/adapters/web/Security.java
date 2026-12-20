package co.bruma.adapters.web;

import co.bruma.application.AuthDirectory;
import co.bruma.application.Ports.Events;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.*;
import java.util.concurrent.TimeUnit;
import org.springframework.context.annotation.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.filter.OncePerRequestFilter;

@Configuration
class Security {
  @Bean
  PasswordEncoder passwordEncoder() {
    return new Argon2PasswordEncoder(16, 32, 1, 19456, 2);
  }

  @Bean
  UserDetailsService users(AuthDirectory directory) {
    return username ->
        directory
            .credentials(username.strip().toLowerCase(Locale.ROOT))
            .map(
                c ->
                    new Principal(
                        c.account().id(),
                        c.account().email(),
                        c.hash(),
                        c.account().role(),
                        c.account().enabled(),
                        c.account().revision()))
            .orElseThrow(() -> new UsernameNotFoundException("Credenciales incorrectas"));
  }

  @Bean
  SecurityFilterChain chain(HttpSecurity http, AuthDirectory directory, Events events)
      throws Exception {
    return http.authorizeHttpRequests(
            a ->
                a.requestMatchers(
                        "/api/csrf", "/api/health", "/api/register", "/api/login", "/error")
                    .permitAll()
                    .requestMatchers("/api/admin/**")
                    .hasRole("ADMIN")
                    .requestMatchers("/api/**")
                    .authenticated()
                    .anyRequest()
                    .denyAll())
        .requestCache(c -> c.disable())
        .exceptionHandling(
            e ->
                e.authenticationEntryPoint((req, res, ex) -> res.setStatus(401))
                    .accessDeniedHandler((req, res, ex) -> res.setStatus(403)))
        .formLogin(
            f ->
                f.loginProcessingUrl("/api/login")
                    .usernameParameter("email")
                    .successHandler(
                        (req, res, auth) -> {
                          var user = (Principal) auth.getPrincipal();
                          events.log(user.actor().id(), "LOGIN", "session", "");
                          res.setStatus(204);
                        })
                    .failureHandler(
                        (req, res, ex) -> {
                          events.log(null, "LOGIN_FAILED", "session", "");
                          res.setStatus(401);
                        }))
        .logout(
            l ->
                l.logoutUrl("/api/logout")
                    .deleteCookies("BRUMA_SESSION")
                    .logoutSuccessHandler(
                        (req, res, auth) -> {
                          if (auth != null && auth.getPrincipal() instanceof Principal user)
                            events.log(user.actor().id(), "LOGOUT", "session", "");
                          res.setStatus(204);
                        }))
        .addFilterBefore(new Guard(directory), UsernamePasswordAuthenticationFilter.class)
        .build();
  }

  // El proxy de Compose reemplaza X-Forwarded-For y la API no publica puertos.
  private static final class Guard extends OncePerRequestFilter {
    private final AuthDirectory directory;
    private final Map<String, Integer> attempts = new HashMap<>();
    private long window;

    Guard(AuthDirectory directory) {
      this.directory = directory;
    }

    private synchronized boolean allowed(String source) {
      long minute = TimeUnit.NANOSECONDS.toMinutes(System.nanoTime());
      if (minute != window) {
        attempts.clear();
        window = minute;
      }
      if (attempts.size() >= 10000 && !attempts.containsKey(source)) return false;
      return attempts.merge(source, 1, Integer::sum) <= 20;
    }

    @Override
    protected void doFilterInternal(
        HttpServletRequest req, HttpServletResponse res, FilterChain chain)
        throws IOException, ServletException {
      if ("POST".equals(req.getMethod())
          && Set.of("/api/login", "/api/register").contains(req.getServletPath())
          && !allowed(req.getRemoteAddr())) {
        res.setStatus(429);
        return;
      }
      var auth = SecurityContextHolder.getContext().getAuthentication();
      if (auth != null && auth.getPrincipal() instanceof Principal user) {
        boolean valid = directory.active(user.actor().id(), user.revision());
        if (!valid) {
          SecurityContextHolder.clearContext();
          if (req.getSession(false) != null) req.getSession(false).invalidate();
          res.setStatus(401);
          return;
        }
      }
      chain.doFilter(req, res);
    }
  }
}
