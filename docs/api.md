# Contrato HTTP

La raíz es `/api`. El navegador utiliza el mismo origen y conserva la cookie de sesión. Los cuerpos y respuestas usan JSON, salvo el formulario de login y las respuestas sin contenido. Los importes están en COP enteros. Las fechas se intercambian en ISO 8601 con zona horaria.

## Autenticación

Para cada operación de escritura, obtiene `GET /api/csrf` con la misma sesión y envía su propiedad `token` en la cabecera `X-CSRF-TOKEN`. Repite este paso tras autenticarte o cerrar sesión. El archivo [api.ts](../frontend/src/api.ts) implementa este contrato.

| Método y ruta | Alcance y datos |
| --- | --- |
| `GET /health` | Público. Comprueba lectura de la campaña en PostgreSQL |
| `GET /csrf` | Público. Crea o reutiliza la sesión y devuelve el token |
| `POST /register` | Público con CSRF. `name`, `email` y `password`. Crea un cliente y responde 201 |
| `POST /login` | Formulario `application/x-www-form-urlencoded` con `email` y `password`. Responde 204 y actualiza la cookie |
| `POST /logout` | Cierra sesión y responde 204 |
| `GET /me` | Perfil, compras previas, indicación de frecuencia y campaña vigente o configurada |

### Ejemplo desde la terminal

Usa Bash, curl, jq y las credenciales de una cuenta creada. Ejecuta los comandos en la misma terminal. El inicio de sesión lee la contraseña sin escribirla en la línea de comandos.

```bash
base=http://localhost:8080/api
jar=$(mktemp)
trap 'rm -f "$jar"' EXIT
token() {
  curl -fsS -b "$jar" -c "$jar" "$base/csrf" | jq -r .token
}
read -rp "Correo de la cuenta: " email
read -rsp "Contraseña: " password
printf '\n'
csrf=$(token)
printf '%s' "$password" | curl -fsS -b "$jar" -c "$jar" \
  -H "X-CSRF-TOKEN: $csrf" --data-urlencode "email=$email" \
  --data-urlencode password@- "$base/login"
unset password
curl -fsS -b "$jar" "$base/products?q=HUI-01&available=true" | jq
```

## Tienda y pedidos

| Método y ruta | Operación |
| --- | --- |
| `GET /products` | Catálogo de 24 productos por página con `products`, `categories` y `count`. Combina `q`, `category`, `min`, `max`, `available` y `page`. Solo administradores pueden pedir `all=true` |
| `GET /products/{id}` | Un producto. Los clientes solo ven activos |
| `GET /orders?page=0` | 25 órdenes de la cuenta, o de todas las cuentas para el administrador |
| `GET /orders/{id}` | Cabecera y líneas históricas |
| `POST /orders` | Crea una orden. Requiere una cabecera `Idempotency-Key` con UUID. Devuelve la orden con 201 |
| `PATCH /orders/{id}` | Cuerpo `{"note":"Recoger en tienda"}` de hasta 250 caracteres |
| `DELETE /orders/{id}` | Anula una orden abierta y devuelve sus unidades al stock |

Para crear un pedido normal, utiliza un producto disponible de la consulta anterior.

```json
{
  "random": false,
  "items": [
    { "productId": 1, "quantity": 2 },
    { "productId": 2, "quantity": 1 }
  ]
}
```

Un pedido aleatorio usa `{"random":true,"items":[]}`. El cliente no elige producto, precio, usuario, hora ni porcentaje. Este ejemplo **registra una compra de prueba**.

```bash
key=$(openssl rand -hex 16 | sed -E 's/(.{8})(.{4})(.{4})(.{4})(.{12})/\1-\2-\3-\4-\5/')
csrf=$(token)
curl -fsS -b "$jar" -c "$jar" -H "X-CSRF-TOKEN: $csrf" \
  -H "Idempotency-Key: $key" -H 'Content-Type: application/json' \
  -d '{"random":true,"items":[]}' "$base/orders" | jq
```

Repite la solicitud con la misma clave para comprobar la idempotencia. Usa una clave distinta para una nueva intención de compra.

## Administración

Todas las rutas siguientes requieren `ADMIN`. Los índices de página inician en cero. Las lecturas de usuarios, movimientos y auditoría devuelven hasta 25 filas.

| Método y ruta | Datos o comportamiento |
| --- | --- |
| `POST /admin/products` | `sku`, `name`, `category`, `description`, `price` y `active`. `initial` opcional para el inventario inicial |
| `PUT /admin/products/{id}` | Campos del producto más `revision` actual. El stock se cambia por movimientos |
| `DELETE /admin/products/{id}?revision=0` | Baja lógica. Sustituye el cero por la versión consultada |
| `POST /admin/products/{id}/movements` | `{"delta":-2,"reason":"Corrección de conteo"}`. Cambio firmado y distinto de cero |
| `GET /admin/movements?product=0&page=0` | Historial global o filtrado por ID |
| `GET /admin/users?q=&page=0` y `GET /admin/users/{id}` | Lista o detalle de cuentas |
| `POST /admin/users` | `name`, `email`, `password` y `role`. Roles disponibles `ADMIN` y `CUSTOMER` |
| `PUT /admin/users/{id}` | `name`, `email`, `role`, `enabled` y `revision` |
| `DELETE /admin/users/{id}?revision=0` | Desactiva y revoca la sesión en la siguiente petición |
| `POST /admin/orders/{id}/fulfill` | Confirma la entrega de una orden abierta |
| `PUT /admin/campaign` | Configura inicio, fin, umbral y estado. Lee los valores en `/me` |
| `GET /admin/reports` | Listas `active`, `products` y `customers` |
| `GET /admin/audit?page=0` | Eventos desde el más reciente |

Ejemplo de ventana de promoción. Ajusta las fechas al período que quieras probar.

```json
{
  "startsAt": "2026-12-19T08:00:00-05:00",
  "endsAt": "2026-12-20T18:00:00-05:00",
  "threshold": 3,
  "enabled": true
}
```

## Errores

| Estado | Interpretación |
| --- | --- |
| 400 | Formato inválido, campos inesperados o regla de validación |
| 401 | Credenciales incorrectas, sesión ausente, caducada o revocada |
| 403 | Rol insuficiente o token CSRF inválido |
| 404 | Recurso inexistente o ajeno |
| 409 | Conflicto de revisión, stock, duplicidad, idempotencia o estado terminal |
| 429 | Se alcanzó el límite de autenticación o registro |

Los errores de negocio incluyen `message`. El filtro de seguridad puede responder únicamente con el código HTTP. Los escenarios ejecutables están en [commerce.spec.ts](../frontend/e2e/commerce.spec.ts).
