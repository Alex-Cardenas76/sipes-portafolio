# Proposal

## Why

Seis features se importan entre sí, y el caso más grave no es solo de arquitectura: la capa de lectura de catálogos está duplicada en `pedidos` y `catalogos`, y una de las dos rutas probablemente no existe en el backend. `pedidos/api/pedidos.api.ts:83` llama a `/api/tipos-producto` mientras `catalogos/api/catalogos.api.ts:14` llama a `/api/catalogos/tipos-producto` para el mismo recurso, y ambas declaran tipos distintos para la misma respuesta. Además `getTallasCatalogo`, `getAtributosCatalogo` y `getClientes` son reimplementaciones de adaptadores que ya existen en su feature propietario.

`core-architecture` ya prohíbe los imports entre features hermanas, pero no nombra dónde vive lo que sí es transversal, así que la regla no se puede cumplir sin inventar un hogar caso por caso.

## What Changes

- **Un único dueño de las lecturas de catálogos.** Las lecturas de `/api/catalogos/*` pasan a una capa transversal compartida; se borran las reimplementaciones de `pedidos`, incluida la ruta divergente `/api/tipos-producto`. La feature `catalogos` conserva las escrituras administrativas y su UI.
- **El cliente deja de duplicarse.** `pedidos` deja de exponer su propio `getClientes` y pasa a consumir el adaptador de la feature `clientes`.
- **Tipos compartidos con hogar declarado.** `EstadoPedido` y `GrupoPedido` pasan al hogar compartido de tipos, junto con `ParticipanteConPrendas`, que hoy está declarado dentro de un adaptador de `pedidos` pese a ser una proyección de participantes.
- **Prendas pasan a su dominio.** `actionCrearPrenda` tiene un único consumidor, en `participantes`, y se muda a esa feature.
- **La identidad deja de depender de una feature.** La unión de roles, su configuración y el tipo de usuario de sesión pasan al módulo de autenticación transversal, junto con la acción de logout que consumen los dos layouts compartidos. Esto también invierte una dependencia: hoy `src/lib/auth/session.ts` importa un tipo desde `src/features/auth/types/auth`.
- **`core-architecture` deja de ser aspiracional.** Nombra los hogares compartidos y prohíbe que `src/lib/` importe desde `src/features/`.
- **Corrección de nombre de requisito.** El requisito de `clientes` titulado *Single Route Helper per Client Type* no describe tipos de cliente sino rutas canónicas por recurso de backend; se renombra a *Single Canonical Path per Backend Resource*.
- **Sin cambios de comportamiento.** No se altera ninguna ruta, contrato de API ni salida al usuario. La única diferencia observable posible es que la lectura de tipos de producto pase a usar la ruta que el backend sí expone.

## Capabilities

### New Capabilities

Ninguna. Todo el comportamiento afectado ya está normado; lo que cambia es dónde vive el código que lo cumple.

### Modified Capabilities

- `core-architecture`: *Feature Isolation* pasa a nombrar los hogares compartidos concretos y añade la prohibición de que `src/lib/` importe desde `src/features/`.
- `catalogos`: *Catalog Read Contract* establece que las lecturas tienen un dueño transversal y que la feature conserva las escrituras administrativas y su UI.
- `pedidos`: *Single Catalog Access Path* deja de ser aspiracional al eliminarse la duplicación; *Pedido and Group Read Contract* deja de exponer lecturas de catálogos ni de clientes.
- `participantes`: *Participant Types Location* pasa a exigir el hogar compartido; *No Cross-Feature Internal Coupling* se cierra con la mudanza de la acción de prendas.
- `clientes`: se renombra *Single Route Helper per Client Type* a *Single Canonical Path per Backend Resource*; además, el tipo de estado y el badge de pedido pasan a ser compartidos en lugar de prestarse desde `pedidos`.
- `nesting`: *No Cross-Feature Internal Imports* pasa a exigir la capa transversal de catálogos en lugar de tolerar la importación directa.
- `session-security`: *Single Source of Truth for the Role Type* pasa a exigir que la unión de roles y el usuario de sesión vivan en el módulo de autenticación transversal.
- `auth`: *Session User Projection* y *Logout Contract* pasan a exigir que el tipo de sesión y la acción de logout vivan fuera de la feature.

## Impact

- **Código afectado:** unas 25 sentencias de import en 6 features, 2 layouts compartidos y 8 rutas de `src/app`.
- **Archivos nuevos:** hogar compartido de tipos, capa transversal de catálogos, módulo de autenticación transversal para roles y sesión.
- **Archivos eliminados o vaciados:** `features/pedidos/api/pedidos.api.ts` pierde tres lecturas duplicadas y una ruta divergente; `features/pedidos/actions/prendas.actions.ts` pierde la acción de alta de prenda; `features/auth/types/auth.ts` y `features/usuarios/types/usuario.ts` dejan de ser dueños de tipos compartidos.
- **Contratos con backend:** ninguno se modifica. Se corrige el consumo de `/api/tipos-producto` a `/api/catalogos/tipos-producto`; conviene confirmar contra el backend que esa es la ruta expuesta.
- **Riesgo:** bajo. No hay cambios de comportamiento, solo de ubicación de símbolos. El riesgo real es que la ruta divergente estuviera funcionando y el backend exponga ambas; a confirmar antes de aplicar.