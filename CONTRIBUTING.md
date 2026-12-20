# Flujo de cambios

El proyecto sigue un flujo de ramas cortas sobre `main`. Cada cambio parte de una versión actualizada de la rama principal.

1. Crea una rama breve, por ejemplo `feat/filtro-de-precios`, `fix/stock-concurrente` o `test/regla-frecuencia`.
2. Agrupa los cambios en commits pequeños con tipo y propósito. Ejemplo de Conventional Commits, `fix: impedir una segunda reposición de inventario`.
3. Añade pruebas junto al comportamiento. Para cambios de datos agrega una migración `V3__descripcion.sql` o la siguiente disponible. Conserva intactas las versiones ya aplicadas.
4. Abre una solicitud de cambios. Incluye objetivo, evidencia de prueba, impacto de migración y forma de recuperación. Verifica las tareas `backend`, `frontend` y `containers`.
5. Integra en `main` tras la revisión. Configura la protección de la rama en el alojamiento para exigir estos resultados.
6. Usa etiquetas anotadas `vMAYOR.MENOR.PARCHE` según SemVer. Subir una etiqueta con ese formato activa la entrega a GHCR si la cuenta tiene los permisos necesarios.

## Primer envío

Desde una copia con historial Git, sustituye la URL por la de tu repositorio vacío.

```sh
git remote add origin https://github.com/USUARIO/REPOSITORIO.git
git push -u origin main

