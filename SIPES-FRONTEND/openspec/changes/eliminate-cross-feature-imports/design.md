# Design

## Context

`core-architecture` exige que las features no se importen entre sí, pero no nombra dónde vive lo que sí es compartido. Hoy hay seis features importándose entre sí, y la duplicación no es solo estética:

- Las lecturas de catálogos existen en dos features. `features/catalogos/api/catalogos.api.ts:14` llama a `/api/catalogos/tipos-producto`; `features/pedidos/api/pedidos.api.ts:83` llama a `/api/tipos-producto` para el mismo recurso, con tipos distintos (`TipoProductoCatalogo` frente a `TipoProductoCatalogoItem`).
- `getTallasCatalogo` y `getAtributosCatalogo` en `pedidos` reimplementan `getTallas` y `getAtributos` de `catalogos`.
- `getClientes` en `pedidos` reimplementa el de `clientes`, sin el `trim()` del query param.
- `ParticipanteConPrendas` está declarado dentro de un adaptador de `pedidos` (`pedidos.api.ts:10`) pese a ser una proyección de participantes.
- `src/lib/auth/session.ts:2` importa un tipo desde `src/features/auth/types/auth`, es decir, la capa transversal depende de una feature.
- `src/components/layout/MainSidebar.tsx:8` y `PedidoSidebar.tsx:8` importan la acción de logout desde la feature `auth`.

Los estilos del badge no bloquean nada: `.badge`, `.badgeLg`, `.statusDot` y `.estado_*` en `pedidos.module.css` solo los usa `EstadoPedidoBadge.tsx`, así que su bloque CSS se muda con el componente sin colisiones.

## Goals / Non-Goals

**Goals:**
- Cero imports entre features hermanas, y cero imports desde `src/lib/` hacia `src/features/`.
- Un único dueño por endpoint backend, eliminando las lecturas duplicadas y la ruta divergente.
- Un único camino de importación por símbolo, sin re-exportaciones que dejen dos rutas al mismo tipo.
- Dejar `core-architecture` en un estado que ya se pueda aplicar sin inventar un hogar por caso.

**Non-Goals:**
- No se cambia ninguna ruta de la app, ningún contrato de API ni ninguna salida al usuario.
- No se toca la autorización por rol, que quedó fuera por decisión del propietario.
- No se corrigen los errores silenciados con `.catch(() => [])`; son otro cambio.
- No se reorganizan archivos dentro de `pedidos` más allá de lo que exige eliminar los imports.

## Decisions

### Los tipos compartidos van a `src/types/`, sin re-exportar

`EstadoPedido`, `GrupoPedido` y `ParticipanteConPrendas` pasan a `src/types/pedido.ts` y `src/types/participante.ts`. `features/pedidos/types/pedido.ts` deja de exportarlos y sus consumidores internos cambian el import.

**Alternativa descartada:** dejar el tipo en `pedidos` y re-exportarlo desde `src/types/`. Un re-export mantiene dos caminos de importación hacia el mismo símbolo, que es exactamente la ambigüedad que causó el problema. Cuesta unos 10 ajustes de import dentro de `pedidos`; se pagan una vez.

### `EstadoPedidoBadge` pasa a `src/components/ui/`

Sigue la convención de carpetas que ya usan `Button/`, `Card/`, `EmptyState/` y `StatCard/`, con su propio módulo CSS que recibe las reglas `.badge`, `.badgeLg`, `.statusDot` y `.estado_*`.

**Alternativa descartada:** duplicar el badge en `clientes`. Contradice `Feature Isolation` y las reglas de color por estado quedarían divergentes.

### Las lecturas de catálogos pasan a `src/lib/catalogos/`

Un módulo server-only con los adaptadores de lectura y sus DTOs. `features/catalogos` conserva las escrituras administrativas (`POST`/`PATCH`/`DELETE` de tarifas, tipos de producto y valores de atributo), sus Server Actions y su UI, apoyándose en el módulo transversal para leer.

Se elimina de `pedidos` todo lo que duplicaba catálogos, y `pedidos` consume el adaptador de `clientes` para buscar clientes.

**Alternativas descartadas:** que cada feature declare su propio adaptador, que es la duplicación actual; y dejar los adaptadores en `features/catalogos/api/` e importarlos desde otras features, que es la violación que este cambio elimina.

**Por qué `src/lib/` y no `src/types/`:** los DTOs de catálogo-travel con su adaptador. Separarlos obligaría a los tipos a vivir en un sitio y el HTTP en otro, y los tipos son server-only porque se importan desde adaptadores que leen cookies. `features/pedidos` sigue pudiendo consumirlos porque `Feature Isolation` permite usar `src/lib/`.

### La ruta canónica es `/api/catalogos/tipos-producto`

Se consolida sobre la ruta con prefijo, que es la que fija la spec de `catalogos` y la que usan las vistas de catálogos. La tarea 1 del plan verifica contra el backend que esa es la ruta expuesta, antes de borrar la otra. Si el backend resultara exponer solo `/api/tipos-producto`, se invierte la decisión y se ajusta la spec de `catalogos` en lugar de esta.

### Roles, sesión y logout pasan a `src/lib/auth/`

- `src/lib/auth/roles.ts`: `RolUsuario`, `RolConfig`, `ROLES_CONFIG` y `ROLES_DISPONIBLES`.
- `src/lib/auth/types.ts`: `UsuarioSesion`, con `rol: RolUsuario` en vez de `string`.
- `src/lib/auth/actions.ts`: `actionLogout` con `"use server"`, consumida por los dos sidebars compartidos.

`features/usuarios/types/usuario.ts` y `features/auth/types/auth.ts` dejan de ser dueños de esos símbolos.

**Por qué `src/lib/auth/` y no `src/types/`:** `UsuarioSesion` es la proyección de la sesión y `actionLogout` es una operación de sesión, no de la feature de autenticación. Además, mover `UsuarioSesion` a `src/lib/auth/` elimina la inversión actual: hoy `src/lib/auth/session.ts` depende de `src/features/auth/types/auth`.

### Las prendas pasan a la feature `participantes`

`actionCrearPrenda` tiene un único consumidor, `participantes/components/AgregarPrendaModal.tsx`, así que se muda a `features/participantes/actions/prendas.actions.ts`. Además se crea `features/participantes/api/prendas.api.ts` para que el `apiPost("/api/prendas")` inline que hoy vive dentro de `actionCrearParticipante` pase por un adaptador, como exige `core-architecture`.

**Alternativa descartada:** dejar la acción en `pedidos` y que `participantes` la importe, que es la violación actual.

### Las rutas consumes la capa transversal

`src/app/participante/[token]/page.tsx:2` importa `getTallasCatalogo` desde `pedidos`. Al consumirse el módulo transversal, pasa a leerlo de ahí.

## Risks / Trade-offs

- **La ruta divergente podría ser la válida.** Si el backend expone `/api/tipos-producto` y no la ruta con prefijo, consolidar sobre la segunda rompe las pantallas que hoy funcionan. → La tarea 1 verifica contra el backend antes de borrar nada, y la decisión se invierte si hace falta.
- **Diff grande y mecánico.** Unos 25 imports en 6 features, 2 layouts y 8 rutas. → Un solo commit, sin cambios de comportamiento, reversible con `git revert`.
- **`src/types/` y `src/lib/catalogos/` se parecen.** Un tipo puramente de dominio va a `src/types/`; un tipo que solo existe para servir un adaptador de lectura va junto al adaptador. → La regla queda escrita en `core-architecture` para que la decisión no se re-tome archivo por archivo.
- **El badge cambia de archivo CSS.** Si algún estilo dependía del orden de las reglas en `pedidos.module.css`, el resultado visual puede variar. → `EstadoPedidoBadge.tsx` era el único consumidor de esas clases, así que el bloque se traslada íntegro.

## Migration Plan

1. Verificar la ruta de tipos de producto contra el backend. Si difiere de la suposición, invertir la decisión antes de seguir.
2. Crear los módulos compartidos nuevos y los tipos nuevos.
3. Mover símbolo por símbolo, empezando por los que no tienen dependencia cruzada y terminando por los tipos compartidos, que son los que rompen más imports.
4. Actualizar los importadores en el mismo commit de cada movimiento.
5. `npm run typecheck`, `npm run lint` y `npm run build`.
6. Recorrido manual de las pantallas tocadas: catálogo, participantes, prendas, diseno, produccion, proforma, portal del participante, clientes, taller y usuarios.

**Rollback:** un único commit, `git revert` lo deshace completo. No hay migración de datos ni cambios de contrato.

## Open Questions

Ninguna. La ruta de tipos de producto se resuelve como tarea 1 del plan, con la inversión de decisión ya especificada, y no altera las specs.