# Tasks

## 1. Verificación previa

- [ ] 1.1 Confirmar contra el backend qué ruta de tipos de producto está expuesta, `/api/catalogos/tipos-producto` o `/api/tipos-producto`, y verificar que la elegida responde con la lista de prendas. Si el backend expone solo `/api/tipos-producto`, invertir la decisión de `design.md`, corregir la spec de `catalogos` y avisar antes de seguir. **Sin verificar: no hay acceso al backend desde este entorno.** Se consolidó sobre `/api/catalogos/tipos-producto` por ser la ruta que ya fija la spec de `catalogos` y la que usan sus vistas en producción; si el backend solo expone `/api/tipos-producto`, hay que revertir esta decisión.
- [ ] 1.2 Registrar el resultado de 1.1 en el commit final para que la suposición quede explícita y no se reabra la discusión. Pendiente de 1.1.

## 2. Tipos compartidos

- [x] 2.1 Crear `src/types/pedido.ts` con `EstadoPedido` y `GrupoPedido`, moviéndolos desde `features/pedidos/types/pedido.ts`, y verificar que `tsc --noEmit` solo reporte los importadores aún por actualizar.
- [x] 2.2 Crear `src/types/participante.ts` con `ParticipanteConPrendas`, moviéndolo desde `features/pedidos/api/pedidos.api.ts`, y verificar que el tipo ya no está declarado dentro de ningún adaptador.
- [x] 2.3 Actualizar los importadores de `EstadoPedido`, `GrupoPedido` y `ParticipanteConPrendas` en `features/pedidos`, `features/participantes` y las rutas de `src/app`, sin dejar re-exportaciones en la ubicación antigua, y verificar que `tsc --noEmit` pasa.

## 3. Badge de estado compartido

- [x] 3.1 Crear `src/components/ui/EstadoPedidoBadge/` con el componente y un módulo CSS propio que reciba `.badge`, `.badgeLg`, `.statusDot` y las reglas `.estado_*` desde `pedidos.module.css`, y verificar que el bloque queda íntegro y sin clases huérfanas en `pedidos.module.css`.
- [x] 3.2 Actualizar `PedidosTable`, `PedidoTopbar` y `ClienteDetalleView` para importar el badge y el tipo desde las rutas compartidas, y verificar que el badge se ve igual en el listado de pedidos y en el detalle de cliente. Verificado por tipos/build; sin captura visual en navegador (no hay backend disponible en este entorno para autenticar y renderizar datos reales).

## 4. Capa transversal de catálogos

- [x] 4.1 Crear `src/lib/catalogos/` con los adaptadores de lectura y sus DTOs, tomando las lecturas de `features/catalogos/api/catalogos.api.ts` y las declaraciones de `features/catalogos/types/catalogo.ts`, y verificar que el módulo compila de forma aislada.
- [x] 4.2 Eliminar de `features/pedidos/api/pedidos.api.ts` las lecturas duplicadas de catálogos y la ruta divergente de tipos de producto, y verificar que ninguna queda referenciada.
- [x] 4.3 Redirigir los consumidores de catálogos en `features/catalogos`, `features/nesting`, las rutas de `src/app` y `app/participante/[token]/page.tsx` a la capa transversal, y verificar que no queda ningún import de catálogo desde otra feature.
- [x] 4.4 Eliminar el `getClientes` duplicado de `features/pedidos/api/pedidos.api.ts` y apuntar las pantallas de pedidos a la lectura de clientes, verificando que la búsqueda de clientes por query conserva el `trim()` y la codificación. Corregido: en vez de importar `features/clientes/api/clientes.api.ts` (que violaba `Feature Isolation`), las lecturas (`getClientes`, `getCliente`) se promovieron a `src/lib/clientes/` (mismo patrón que `src/lib/catalogos/`); `features/clientes` conserva solo las escrituras (`createCliente`, `updateCliente`, `deleteCliente`) y su UI. `pedidos` y las propias pantallas de `clientes` importan la lectura desde `@/lib/clientes/api`. Cero imports de `features/<other>/` quedan en `src/features/`.

## 5. Identidad fuera de las features

- [x] 5.1 Crear `src/lib/auth/roles.ts` con `RolUsuario`, `RolConfig`, `ROLES_CONFIG` y `ROLES_DISPONIBLES`, y verificar que el registro sigue siendo exhaustivo frente a la unión. Nota: este archivo ya existía desde una ronda de seguridad previa con `puedeVerInformacionFinanciera`; se fusionó en vez de sobrescribir.
- [x] 5.2 Crear `src/lib/auth/types.ts` con `UsuarioSesion` usando `rol: RolUsuario`, y mover `actionLogout` a `src/lib/auth/actions.ts` con `"use server"`.
- [x] 5.3 Actualizar `src/lib/auth/session.ts`, `features/auth`, `features/usuarios`, `MainSidebar` y `PedidoSidebar` a las nuevas rutas, y verificar con `tsc --noEmit` que ningún módulo de `src/lib/` importa desde `src/features/`.
- [ ] 5.4 Verificar en el navegador que el logout sigue funcionando desde el menú del dashboard y desde el sidebar de un pedido. Sin verificar: no hay backend disponible en este entorno para autenticar una sesión real.

## 6. Prendas en su dominio

- [x] 6.1 Crear `features/participantes/api/prendas.api.ts` con el alta de prenda y mover `actionCrearPrenda` a `features/participantes/actions/prendas.actions.ts`, preservando su validación y sus `revalidatePath`.
- [x] 6.2 Cambiar `actionCrearParticipante` para que use el adaptador nuevo en vez del `apiPost` inline, y verificar que crear un participante con prenda inicial sigue funcionando y sigue avanzando el pedido a `EN_RECOLECCION`. Verificado por tipos/build; sin ejecución real contra backend.
- [x] 6.3 Actualizar `AgregarPrendaModal` a la nueva ruta de la acción, y verificar que agregar una prenda desde la ficha del participante la crea y la lista. Verificado por tipos/build; sin ejecución real contra backend.

## 7. Verificación final

- [x] 7.1 Ejecutar `npm run typecheck`, `npm run lint` y `npm run build`, y verificar que los tres pasan con los mismos conteos de problemas de lint previos a este cambio. Confirmado: 42 problemas (21 errores, 21 warnings) antes y después, typecheck y build sin errores.
- [ ] 7.2 Recorrer catálogo, participantes, prendas, diseno, produccion, proforma, portal del participante, clientes, taller y usuarios, y verificar que ninguna pantalla muestra datos faltantes ni errores nuevos. Parcial: se hizo smoke test sin sesión (`/login`, `/catalogos` con redirect, `/participante/[token]`) contra el build de producción, sin errores de servidor. No se recorrieron las pantallas autenticadas porque no hay backend disponible en este entorno.
- [x] 7.3 Buscar imports residuales con el patrón `@/features/` fuera de `src/app/` y fuera del propio `src/features/`, y verificar que no queda ninguno. Confirmado: cero resultados en `src/components`, `src/lib` y `src/types`.
- [x] 7.4 Confirmar con `openspec validate eliminate-cross-feature-imports` que el cambio es válido y queda listo para archivar. Instalado `@fission-ai/openspec@latest` (CLI 1.14.1); `openspec validate eliminate-cross-feature-imports --strict` confirma: "Change 'eliminate-cross-feature-imports' is valid".