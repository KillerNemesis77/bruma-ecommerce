# Desarrollo y operación

## Con Docker Compose

La ruta recomendada se describe en el [README](../README.md). `sh scripts/iniciar.sh` genera la configuración si falta, valida Compose, compila los servicios y espera a que el proxy pueda comprobar la API. La primera construcción requiere acceso a Maven Central, npm y los registros de contenedores.

| Servicio | Función |
| --- | --- |
| `db` | PostgreSQL 17 con volumen persistente y roles iniciales |
| `migrate` | Ejecuta Flyway con `bruma_migrator` y termina antes de iniciar la API |
| `api` | Reutiliza la imagen de backend con el rol `bruma_app` y Flyway deshabilitado |
| `web` | Nginx sirve el frontend y envía `/api/` a Spring. Es el único puerto publicado, en loopback |

Si el puerto está ocupado, modifica `WEB_PORT` en `.env` y vuelve a iniciar. Si falla la migración, consulta `docker compose logs migrate db`. Antes de cambiar datos o migraciones, comprueba que estás en la instancia correcta y genera un respaldo.

## Desarrollo sin contenedores

Para esta modalidad necesitas JDK 21, Maven 3.9, PostgreSQL 17, Node.js 24 y npm. Se asume que tienes un usuario PostgreSQL con permisos para crear las bases. Si ya tienes un rol equivalente, usa sus valores.

```bash
createuser --pwprompt bruma
createdb -O bruma bruma
createdb -O bruma bruma_test
```

En la primera terminal, desde la raíz, usa el rol propietario para la base de desarrollo. Flyway corre al iniciar Spring. Usa una clave de administrador nueva de 16 a 128 caracteres.

```bash
export DB_USER=bruma
export DB_URL=jdbc:postgresql://127.0.0.1:5432/bruma
export DB_TEST_URL=jdbc:postgresql://127.0.0.1:5432/bruma_test
export ADMIN_EMAIL=admin@bruma.test
export DEMO_DATA=true
read -rsp "Clave PostgreSQL: " DB_PASSWORD
read -rsp "Clave inicial de administración: " ADMIN_PASSWORD
export DB_PASSWORD ADMIN_PASSWORD
cd backend
mvn -B clean verify
java -jar target/bruma-api-1.0.0.jar
```

El backend escucha en 8080. En una segunda terminal, desde la raíz, inicia Vite con el proxy local hacia esa API.

```sh
cd frontend
npm ci
npm run dev
```

Accede a [http://127.0.0.1:5173](http://127.0.0.1:5173). Usa una modalidad de arranque a la vez si ambas ocupan el puerto 8080.

## Pruebas

### Backend

`mvn -B clean verify` en `backend` ejecuta las pruebas de dominio y de arquitectura sin requerir PostgreSQL. Las cinco pruebas de integración requieren `DB_TEST_URL` con el formato `jdbc:postgresql://host:puerto/nombre_test`, `DB_USER` y `DB_PASSWORD`. Si falta la URL o no termina en `_test`, JUnit marca estas cinco pruebas como omitidas. Usa una base exclusiva y desechable. El conjunto de integración escribe datos, modifica la campaña y comprueba la inmutabilidad del historial.

Consulta `backend/target/surefire-reports`. La tarea de CI comprueba que el conjunto PostgreSQL se haya ejecutado sin omisiones.

### Frontend

```sh
cd frontend
npm ci
npm run lint
npm test
npm run build
npm audit --audit-level=high
```

### Recorridos de extremo a extremo

Usa una instancia local desechable con el catálogo de muestra inicial y la promoción activa. Las pruebas crean cuentas, ajustan existencias, registran y anulan pedidos, y modifican temporalmente la campaña. En una terminal desde la raíz con la configuración local generada por el script de Compose, ejecuta lo siguiente. Carga solo archivos de entorno de confianza.

```bash
set -a
. ./.env
set +a
export BASE_URL="http://127.0.0.1:$WEB_PORT"
cd frontend
npm ci
npx playwright install chromium
npm run e2e
```

Para Vite, usa `BASE_URL=http://127.0.0.1:5173` con `ADMIN_EMAIL` y `ADMIN_PASSWORD` de la instancia local. Si ya hay un Chromium compatible, `PW_EXECUTABLE_PATH` permite indicar su ruta. El limitador de autenticación también está activo en las pruebas. Espera un minuto si realizas varias ejecuciones consecutivas desde la misma IP y recibes 429.

## Integración y entrega continuas

El [flujo de GitHub Actions](../.github/workflows/quality.yml) ejecuta las tareas de backend y frontend en paralelo, con una instancia PostgreSQL temporal. Después construye las imágenes, levanta Compose, ejecuta Playwright y valida los rankings. Cada entorno de CI se elimina al finalizar su ejecución.

Al subir una etiqueta `vX.Y.Z`, el flujo conserva las dos imágenes ya verificadas y las publica en GitHub Container Registry como `ghcr.io/propietario/repositorio-api:vX.Y.Z` y `ghcr.io/propietario/repositorio-web:vX.Y.Z`. Requiere GitHub Actions habilitado y permiso de escritura sobre los paquetes. La entrega termina en el registro de imágenes. El despliegue en un servidor externo queda fuera del alcance de la prueba.

## Respaldo y restauración de ensayo

Para realizar un volcado local con datos sensibles, protege el destino y mantenlo fuera del repositorio.

```bash
umask 077
docker compose exec -T db pg_dump -U postgres -d bruma -Fc > ../bruma-backup.dump
docker compose exec -T db pg_restore --list < ../bruma-backup.dump
```

Para ensayar una restauración, usa una base nueva en la misma instancia de laboratorio, con los roles de la aplicación ya disponibles. El ejemplo evita sobrescribir la base de trabajo.

```bash
docker compose exec -T db createdb -U postgres bruma_restore
docker compose exec -T db pg_restore -U postgres --exit-on-error -d bruma_restore < ../bruma-backup.dump
docker compose exec -T db psql -U postgres -d bruma_restore -c 'SELECT count(*) FROM orders'
```

Compara también saldos, detalle y auditoría con la fuente. Guarda los respaldos cifrados y separados de las credenciales. No incluyas el volcado en la entrega pública.
