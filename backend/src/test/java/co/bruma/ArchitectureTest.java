package co.bruma;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;

class ArchitectureTest {
  private static final JavaClasses CODE =
      new ClassFileImporter()
          .withImportOption(new ImportOption.DoNotIncludeTests())
          .importPackages("co.bruma");

  @Test
  void domainIsPureJava() {
    classes()
        .that()
        .resideInAPackage("..domain..")
        .should()
        .onlyDependOnClassesThat()
        .resideInAnyPackage("java..", "..domain..")
        .check(CODE);
  }

  @Test
  void useCasesDependInward() {
    classes()
        .that()
        .resideInAPackage("..application..")
        .should()
        .onlyDependOnClassesThat()
        .resideInAnyPackage("java..", "co.bruma.domain..", "co.bruma.application..")
        .check(CODE);
  }

  @Test
  void webDoesNotKnowPersistenceAdapters() {
    noClasses()
        .that()
        .resideInAPackage("..adapters.web..")
        .should()
        .dependOnClassesThat()
        .resideInAnyPackage("..adapters.db..", "org.springframework.jdbc..", "java.sql..")
        .check(CODE);
  }
}
