package co.bruma.domain;

public final class Problem extends RuntimeException {
  public enum Kind {
    INVALID,
    MISSING,
    CONFLICT,
    DENIED
  }

  public final Kind kind;

  public Problem(Kind kind, String message) {
    super(message);
    this.kind = kind;
  }

  public static Problem missing() {
    return new Problem(Kind.MISSING, "Registro no encontrado.");
  }

  public static Problem conflict(String message) {
    return new Problem(Kind.CONFLICT, message);
  }

  public static Problem invalid(String message) {
    return new Problem(Kind.INVALID, message);
  }
}
