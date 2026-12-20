# Diseño y decisiones

## Capas

Se usa un monolito modular. Es posible registrar la venta, descontar inventario y escribir la auditoría en una sola transacción PostgreSQL. El dominio y los casos de uso son Java puro. El arranque de Spring conecta las interfaces con implementaciones concretas.

```mermaid
flowchart TD
  UI["React y TypeScript"] --> EDGE["Nginx"]
  EDGE --> HTTP["Adaptador HTTP y seguridad"]
  HTTP --> USE["Casos de uso"]
  HTTP --> READ["Puertos de consulta"]
  USE --> DOMAIN["Dominio"]
  USE --> OUT["Puertos de escritura"]
  DB["Adaptadores JDBC"] -. implementan .-> OUT
  DB -. implementan .-> READ
  DB --> PG[("PostgreSQL")]
```

| Ubicación bajo `backend/src/main/java/co/bruma` | Responsabilidad |
| --- | --- |
| `domain/Commerce.java` y `Problem.java` | Entidades, valores, límites, estados, autorización del propietario y cálculo de promociones |
| `application/Orders.java` | Registro idempotente, cambios de estado y notas |
| `application/Management.java` | Altas y cambios de cuentas, productos, ajustes y campañas |
| `application/Ports.java`, `Views.java`, `AuthDirectory.java` | Contratos de persistencia, transacciones, auditoría, consultas e identificación |
| `adapters/db` | SQL parametrizado, mapeo, transacciones e inicialización |
| `adapters/web` | Endpoints REST, validación, control de sesión, roles y errores |
| `Bruma.java` | Composición y modo independiente de migración |

`ArchitectureTest` impide dependencias externas en el dominio, dependencias del núcleo hacia Spring y acceso directo a JDBC desde el adaptador HTTP. El frontend separa el cliente HTTP, el modelo y las operaciones del carrito, los componentes comunes y las vistas de tienda y administración.

## Datos

```mermaid
erDiagram
    ACCOUNTS ||--o{ ORDERS : registra
    ORDERS ||--|{ ORDER_ITEMS : contiene
    PRODUCTS ||--o{ ORDER_ITEMS : identifica
    PRODUCTS ||--o{ STOCK_MOVEMENTS : cambia
    ACCOUNTS ||--o{ STOCK_MOVEMENTS : ejecuta
    ORDERS o|--o{ STOCK_MOVEMENTS : origina
    ACCOUNTS o|--o{ AUDIT_LOG : genera
```

`campaign` contiene una configuración global. Cada orden conserva los porcentajes que le correspondieron, el subtotal y el descuento. PostgreSQL genera el total. El detalle guarda copias del nombre, SKU y precio de cada producto. Las ediciones del catálogo y de la campaña no recalculan las compras pasadas.

La existencia actual reside en `products.stock`. Cada movimiento anota el cambio, el saldo, el actor, la causa y la orden si existe. Las restricciones de base de datos limitan los precios, las unidades y los estados válidos. Los triggers impiden actualizar, borrar o truncar el historial de inventario y de auditoría mediante operaciones DML ordinarias.

## Transacción de compra

1. El servidor valida de una a cincuenta líneas únicas, con una a cien unidades por línea. Un pedido aleatorio requiere una lista vacía.
2. Bloquea la cuenta compradora para serializar pedidos del mismo usuario y el cálculo de frecuencia. Una restricción única cubre `account_id` y `request_key`.
3. Una repetición con el mismo contenido normalizado devuelve la orden original. Reutilizar la clave para otro contenido produce `409`. En un pedido aleatorio el reintento conserva la selección inicial.
4. El servidor toma bloqueos de fila de los productos por ID ascendente y verifica disponibilidad. Para el modo aleatorio elige una fila disponible mediante `ORDER BY random() LIMIT 1 FOR UPDATE`. Este método es sencillo para un catálogo pequeño y requiere reevaluarse con un catálogo grande.
5. Lee la campaña con bloqueo compartido, cuenta las órdenes previas válidas y toma el instante UTC del servidor. Usa enteros para el dinero y guarda los importes aplicados.
6. Registra cabecera, líneas, movimientos y evento. Una excepción revierte el conjunto. Se comprueba este caso provocando un fallo de auditoría durante una prueba de integración.

La orden inicia en `PLACED`. Un administrador puede pasarla a `FULFILLED`. El propietario o un administrador pueden pasarla a `CANCELLED`. Ambos estados son terminales. La anulación adquiere el bloqueo de la orden antes de reponer existencias. Las correcciones de productos, cantidades o precios se hacen anulando y creando una nueva orden. El campo editable de una orden abierta es la nota.

Los reportes de ventas agrupan por ID de producto y suman unidades. El ranking de compradores agrupa por ID de cuenta y cuenta órdenes. Ambos excluyen anulaciones y desempatan por ID ascendente. El ranking de clientes muestra los cinco compradores con más órdenes, aunque aún no hayan alcanzado el umbral individual de fidelidad. El reporte de activos incluye productos agotados mientras sigan activos.

## Controles de seguridad

| Riesgo | Control aplicado |
| --- | --- |
| Exposición de contraseñas | Argon2id mediante Spring Security, 19.456 KiB de memoria, dos iteraciones, paralelismo uno y sal aleatoria de 16 bytes. El DTO de cuenta excluye el hash |
| Sesiones reutilizadas | Spring Security rota el identificador al autenticar. Cookie de sesión HttpOnly y SameSite Strict, 30 minutos de inactividad, invalidación al salir y comprobación de la revisión de la cuenta en cada solicitud autenticada |
| Suplantación o escalada | El alta pública solo admite clientes. La API protege `/admin/**`, los casos de uso comprueban roles y los pedidos ajenos responden con 404. Un administrador no puede desactivarse ni quitarse su propio permiso |
| Peticiones cruzadas | Mismo origen, token CSRF de sesión también para login, alta y logout, cabecera `X-CSRF-TOKEN` |
| Automatización de credenciales | Límite compartido de 20 solicitudes de login y registro por IP y minuto fijo en cada instancia. Respuesta genérica al fallo de autenticación |
| Inyección y manipulación | SQL parametrizado, validación de cuerpos, rechazo de campos inesperados, importes calculados en servidor y revisión optimista de cuentas y productos |
| Contenido activo | React escapa textos. Nginx sirve fuentes locales, aplica CSP, bloquea marcos y limita cuerpos a 32 KiB |
| Exceso de privilegios | En Compose solo el proxy publica un puerto en loopback. El migrador posee el esquema, la API recibe un rol de ejecución separado y el proxy y la API se ejecutan sin root |
| Exposición de secretos | El asistente de configuración genera secretos locales con permisos privados. Git ignora archivos de entorno. El historial guarda acciones, sin contraseñas ni valores de cookies |

### Límites y operación fuera de una prueba local

La configuración de demostración usa HTTP en loopback. Para un entorno expuesto, instala un terminador TLS, establece `SECURE_COOKIE=true`, revisa la cadena de proxies de confianza, rota los secretos y desactiva los datos de muestra antes de inicializar. Configura copias cifradas, restauraciones probadas, monitoreo y alertas.

Las sesiones y el limitador residen en memoria. Un reinicio cierra las sesiones. Para varias réplicas se requiere un almacén común de sesión y de límites. El historial local no protege contra un propietario de la base con privilegios DDL. Para una auditoría de cumplimiento se recomienda exportar eventos a almacenamiento independiente con retención controlada. La validación incluida cubre escenarios funcionales y controles concretos, sin constituir una auditoría externa de seguridad.

Para ampliar, consulta [CSRF en Spring Security](https://docs.spring.io/spring-security/reference/servlet/exploits/csrf.html) y [almacenamiento de contraseñas de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
