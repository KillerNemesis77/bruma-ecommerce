# Verificación de la versión 1.0.0

Ejecución de referencia en Linux, 19 de diciembre de 2026. JDK 21, Maven 3.9.11, PostgreSQL 17.12, Node.js 24, Chromium y Nginx. Se utilizaron bases independientes para desarrollo, integración y validación de la entrega.

| Conjunto | Resultado | Alcance |
| --- | ---: | --- |
| JUnit · CommerceTest | 13 de 13 | Límites de tiempo, descuentos, redondeo, carrito, saldo y permisos |
| JUnit · PostgresTest | 5 de 5 | Concurrencia por la última unidad, reintentos, anulación, rollback, precios, revisiones y acceso |
| ArchUnit · ArchitectureTest | 3 de 3 | Dependencias del dominio, casos de uso y adaptador HTTP |
| Node Test · cart.test.ts | 4 de 4 | Cantidades, subtotales, existencias y fecha local |
| Playwright · commerce.spec.ts | 3 de 3 | Cliente móvil, administrador y contrato HTTP con CSRF, acceso, revocación, campañas y bajas |
| **Total** | **28 de 28** | **Sin fallos ni omisiones en la ejecución completa** |

También se verificaron las siguientes operaciones.

- Compilación del JAR con `mvn clean verify` y del frontend con `npm ci`, `npm run lint`, `npm test` y `npm run build`.
- `npm audit --audit-level=high` informó cero vulnerabilidades en esa consulta. El resultado depende de la fecha y del catálogo de avisos de npm.
- Creación de roles y migraciones V1 y V2 en PostgreSQL. Se probó el modo `migrate` por separado y el arranque de la API con el usuario restringido `bruma_app`.
- Pruebas sobre el frontend compilado servido por Nginx con la API y PostgreSQL reales. En el entorno local se adaptaron el nombre del host, los puertos y las rutas de archivos de Nginx.
- Carga de cinco compradores y quince ventas. Se comprobaron las dos clasificaciones con valores 5, 4, 3, 2 y 1.
- Validación del manifiesto con `docker compose config --quiet` y del flujo de GitHub Actions con `actionlint`.

El entorno de referencia carecía de un motor Docker. La construcción y ejecución conjunta de los contenedores y la publicación remota en GHCR quedan pendientes de una ejecución en un host con Docker y GitHub Actions. Las comprobaciones locales son reproducibles siguiendo [operacion.md](operacion.md).
