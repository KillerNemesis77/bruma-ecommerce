package co.bruma.adapters.web;

import co.bruma.domain.Problem;
import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.*;

@RestControllerAdvice
class ApiErrors {
  @ExceptionHandler(Problem.class)
  ResponseEntity<?> problem(Problem ex) {
    int status =
        switch (ex.kind) {
          case INVALID -> 400;
          case DENIED -> 403;
          case MISSING -> 404;
          case CONFLICT -> 409;
        };
    return ResponseEntity.status(status).body(Map.of("message", ex.getMessage()));
  }

  @ExceptionHandler(DataIntegrityViolationException.class)
  ResponseEntity<?> conflict() {
    return ResponseEntity.status(409)
        .body(Map.of("message", "Revisa los datos. El correo o SKU podría estar registrado."));
  }

  @ExceptionHandler({
    MethodArgumentNotValidException.class,
    HandlerMethodValidationException.class,
    MethodArgumentTypeMismatchException.class,
    HttpMessageNotReadableException.class
  })
  ResponseEntity<?> invalid() {
    return ResponseEntity.badRequest()
        .body(Map.of("message", "Verifica los campos, sus formatos y límites."));
  }
}
