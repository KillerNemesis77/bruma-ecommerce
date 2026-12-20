# Prueba de Arquictura - Giovanni Mateo Cruz Oviedo | Bruma · Café de origen

Prueba tecnica de Arquitectura- Giovanni Mateo Cruz Oviedo, se implemento Tienda de café colombiano y panel de administración en español. El cliente busca productos, arma un carrito o pide una sorpresa. El administrador gestiona el catálogo, las existencias, los usuarios, la promoción y los pedidos desde la misma aplicación.

**Java 21 · Spring Boot 4.1.4 · PostgreSQL 17 · Flyway · React 19 · TypeScript · Node.js 24 · Vite · Nginx**

## Arranque rápido

Desde la raíz del proyecto, con Docker Engine o Docker Desktop, Compose v2 reciente, una terminal POSIX y OpenSSL. En Windows se puede usar WSL 2. La primera compilación descarga imágenes y dependencias.

```sh
sh scripts/iniciar.sh
```

1. Abre [http://localhost:8080](http://localhost:8080).
2. Consulta `ADMIN_EMAIL` y `ADMIN_PASSWORD` en el archivo local `.env` para ingresar como administrador. Se generan contraseñas aleatorias la primera vez. Evita mostrar el archivo en la grabación.
3. Para probar el perfil de cliente, abre una ventana privada y usa **Crea una cuenta**. La contraseña debe tener de 12 a 128 caracteres.
4. En **Promociones** revisa el intervalo activo y el umbral de compras. La demostración inicial agrega nueve productos y una promoción de siete días.

El script conserva cualquier `.env` existente. Si prefieres fijar los valores, copia `.env.example` como `.env` y completa todos los secretos antes de arrancar. Para el administrador usa al menos 16 caracteres. `WEB_PORT` permite cambiar el puerto local. `DEMO_DATA=false` inicia una tienda sin productos con la promoción apagada en una base nueva.

**La inicialización ocurre una sola vez.** Cambiar las credenciales en `.env` después del primer arranque no modifica las almacenadas en PostgreSQL. Conserva el archivo en privado. El volumen `pgdata` persiste al detener la aplicación.

### Cargar ventas para los reportes

Opcional, con Node.js 24 y la tienda en ejecución. Hazlo antes de crear pedidos manuales en una instancia local con los productos iniciales.

```sh
node --env-file=.env scripts/datos-demo.mjs
```

La carga utiliza la API, crea cinco clientes ficticios y quince pedidos, marca cinco como entregados y valida ambos rankings. Los datos modifican el inventario de la instancia de prueba. El script se detiene si ya hay ventas válidas o usuarios de esa muestra. Las cuentas de muestra usan contraseñas aleatorias que se descartan. Crea una cuenta propia para comprar.

### Operación local

```sh
docker compose ps -a
docker compose logs --tail=80 api migrate web
curl -fsS http://localhost:8080/api/health
docker compose down
```

El contenedor `migrate` termina con código 0 al aplicar el esquema. El estado esperado de la API es `{"status":"UP"}`. El comando de apagado conserva el volumen. Para volver a iniciar, ejecuta el script del paso inicial.

## Cobertura funcional

| Requisito | Dónde comprobarlo |
| --- | --- |
| Login, registro y cierre de sesión | Pantalla inicial y botón de salida en el menú |
| Gestión de usuarios | **Usuarios** permite buscar, crear, editar, cambiar rol, desactivar y reactivar |
| CRUD de productos | **Productos** administra nombre, SKU, categoría, descripción, precio y estado |
| Inventarios | **Inventario** permite consultar saldos, ingresar o retirar unidades con motivo y revisar el historial |
| Órdenes | **Tienda** crea pedidos. **Pedidos** permite consultar, editar la nota, anular o confirmar entrega |
| Búsqueda | Nombre, descripción, SKU, categoría, precio mínimo y máximo, y disponibilidad |
| Reportes | **Reportes** lista productos activos y los dos top 5 por unidades y compras |
| Auditoría | **Auditoría** muestra hora, actor, acción, recurso y detalle. **Inventario** conserva movimientos y saldo |
| Descuentos | **Promociones** parametriza las fechas y la frecuencia. El comprobante muestra el resultado del servidor |
| Versionamiento | Ramas cortas, revisión por PR, Conventional Commits, SemVer y migraciones Flyway |
| Calidad y entrega | JUnit, ArchUnit, PostgreSQL, Node Test, Playwright, ESLint, TypeScript, Docker Compose y GitHub Actions |

Las bajas de productos y usuarios son lógicas. Desmarcar **Activo** conserva las referencias y permite reactivarlos. Las órdenes registradas se pueden anular una vez. Los movimientos de inventario se corrigen con un movimiento compensatorio. Estos criterios preservan la trazabilidad.

## Reglas de compra

El intervalo incluye el inicio y excluye el fin. La fecha válida es la de registro asignada por el servidor, independiente de cuándo se abrió el carrito. La interfaz muestra una estimación y el comprobante devuelve los importes definitivos.

| Al registrar | Normal | Aleatorio |
| --- | ---: | ---: |
| Promoción apagada o fuera de tiempo | 0 % | 0 % |
| Dentro del intervalo | 10 % | 50 % |
| Dentro del intervalo y cliente frecuente | 15 % | 55 % |

El enunciado deja abiertos el umbral y la combinación. Aquí, **frecuente** significa al menos tres compras previas registradas o entregadas, sin anular, en todo el historial. El umbral es editable. Con tres, la cuarta compra obtiene el beneficio. El 50 % sustituye al 10 %. La fidelidad suma cinco puntos porcentuales. El pedido aleatorio escoge una unidad de un producto activo con existencias, independientemente del carrito.

Los precios son pesos colombianos enteros. Para un subtotal de $42.000, un pedido normal en promoción cuesta $37.800 y uno normal de cliente frecuente cuesta $35.700. Se redondea el descuento una vez al peso más cercano, con las mitades hacia arriba. La selección aleatoria registra la orden al confirmar. El alcance termina en el registro, la entrega o la anulación. No se realizan cobros reales ni envíos externos.

## Documentación

- [Arquitectura, datos, seguridad y decisiones](docs/arquitectura.md)
- [Contrato HTTP y ejemplos de uso](docs/api.md)
- [Desarrollo local, pruebas, CI/CD y respaldo](docs/operacion.md)
- [Recorrido sugerido para la demostración](docs/demostracion.md)
- [Resultados de las verificaciones](docs/verificacion.md)
- [Flujo de versionamiento](CONTRIBUTING.md)

El esquema completo está en [V1](backend/src/main/resources/db/migration/V1__commerce.sql) y los privilegios del rol de ejecución en [V2](backend/src/main/resources/db/migration/V2__runtime_permissions.sql). La configuración de roles para Compose se encuentra en [database/01-roles.sh](database/01-roles.sh). Son suficientes para reconstruir la base sin distribuir datos privados.
