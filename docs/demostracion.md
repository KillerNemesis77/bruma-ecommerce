# Recorrido de demostración

Duración sugerida de cinco a siete minutos. Usa una instancia nueva, datos ficticios y dos ventanas independientes. Antes de grabar, inicia la tienda, ejecuta la carga opcional de ventas y entra en administración. Mantén las credenciales y cookies fuera de pantalla.

| Tiempo | Acción | Evidencia |
| --- | --- | --- |
| 0:00–0:40 | Muestra el catálogo en la ventana del administrador y registra un cliente en una ventana privada | El registro público crea una cuenta sin menú de administración |
| 0:40–1:25 | En Productos agrega un café con SKU `DEMO-01`, precio $40.000 y stock 10. Edita la descripción. En Inventario añade 2 unidades con motivo | Saldo 12 y dos movimientos trazables |
| 1:25–2:05 | En Promociones configura un rango que incluya la hora actual y el umbral en 1. Abre de nuevo Tienda en la ventana de cliente. Filtra por SKU, categoría, disponibilidad y precio | El producto aparece en búsquedas combinadas |
| 2:05–2:50 | Compra una unidad de `DEMO-01` con la cuenta nueva. Abre Mis pedidos y agrega una nota | Subtotal $40.000, descuento $4.000 y total $36.000. Saldo 11 |
| 2:50–3:30 | Registra otro pedido normal y confirma un pedido aleatorio | El segundo normal recibe 15 % y cuesta $34.000. El aleatorio recibe 55 % sobre el producto seleccionado |
| 3:30–4:15 | Cambia la promoción a un intervalo pasado, actualiza la tienda del cliente y realiza otra compra | El pedido muestra 0 % aunque el usuario ya sea frecuente |
| 4:15–5:00 | Anula el último pedido. En administración verifica la reposición y confirma la entrega de otro | El movimiento de anulación compensa las unidades una sola vez. El pedido entregado queda cerrado |
| 5:00–5:50 | Retira el producto desmarcando Activo. Abre Reportes y Auditoría | El producto desaparece del listado de activos. Se mantienen ventas históricas y dos rankings con cinco filas |
| 5:50–6:30 | En Usuarios desactiva al cliente, recarga su ventana y comprueba el cierre de sesión. Reactívalo al finalizar | Se revoca el acceso y queda evidencia de ambos cambios |
| 6:30–7:00 | Muestra el dominio, una prueba de concurrencia, los resultados locales y el flujo de CI | La presentación relaciona decisiones de arquitectura con verificaciones concretas |

Después de la demostración restablece el umbral a tres compras y el intervalo deseado. Para revisar la configuración actual en otra sesión, actualiza la página antes de empezar el siguiente pedido. El perfil de la tienda también se actualiza cada treinta segundos.
