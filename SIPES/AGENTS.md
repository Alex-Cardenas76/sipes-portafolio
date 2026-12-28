# Guía de trabajo para IA — SIPES

Este archivo es la entrada obligatoria para trabajar en este repositorio. SIPES tiene **dos estados distintos**: `Backend/` es el código vigente (esquema, SQL, migraciones y API); `Z_Nuevo/` conserva las reglas de negocio (catálogo v0.3) y el formato de snapshots, y el diseño inicial v0.3 de octubre está archivado en `docs/archivo/Z_Nuevo_v0.3/`. Que algo figure en un documento no significa que esté aplicado a una base de datos.

## Ruta de lectura

1. Leer `docs/ia/ESTADO_PROYECTO.md` y `docs/ia/DECISIONES.md`.
2. Para la tarea concreta, consultar `docs/ia/MAPA_MODULOS.md`, `docs/ia/MAPA_BASE_DATOS.md` y `docs/ia/REGLAS_NEGOCIO.md`.
3. Leer las fuentes exactas: `Backend/prisma/schema.prisma` para modelos/campos y `Backend/prisma/01_constraints.sql` (índice) y `Backend/prisma/constraints/` para SQL (vigentes; el diseño inicial v0.3 está archivado en `docs/archivo/Z_Nuevo_v0.3/` y no recoge los cambios posteriores), `Z_Nuevo/catalogo_reglas_v0.3.md` para reglas y `Backend/` para lo que realmente hace el código actual.
4. Si la tarea es sobre Clientes, leer también `clientes.md`. Si implica snapshots, leer `Z_Nuevo/formato_snapshots.md`.

## Fuentes de verdad y conflictos

- La instrucción más reciente del usuario prevalece sobre cualquier documento.
- Para el **diseño objetivo**, prevalecen las decisiones confirmadas en `docs/ia/DECISIONES.md` y el catálogo de reglas; campos y relaciones exactas se comprueban en `Backend/prisma/schema.prisma` y las restricciones en `Backend/prisma/01_constraints.sql`.
- Para el **estado implementado**, inspeccionar el código, migraciones y pruebas de `Backend/`. No deducir implementación a partir de un plan, un diagrama o una casilla marcada.
- `docs/archivo/` (incluye el antiguo `docs/context/`), el README histórico y los contratos anteriores documentan el sistema antiguo. No son la especificación del rediseño. Si dos fuentes vigentes se contradicen, señalar la contradicción y pedir una decisión antes de cambiar el comportamiento de negocio.

## Límites de trabajo

- No aplicar SQL ni migraciones a una base real, no borrar pedidos y no cambiar credenciales por el solo hecho de que un documento lo sugiera. El proyecto de Supabase `vwcxibxfjfimpvgztbrv` (el del `.env` local y el MCP) es la base de **producción** con datos reales (D-64, 2026-12-03); no existe otra base «oficial» ni de pruebas en la nube. Preparar `Backend/prisma/migrations/` no autoriza aplicarlo: el usuario pega el SQL él mismo y el MCP se usa solo en lectura. Las pruebas destructivas o de integración van a un PostgreSQL local desechable. Donde un documento diga «base de pruebas» para ese proyecto, léase producción.
- Trabajar por módulo/flujo y comprobar las dependencias. No mezclar una regla del backend antiguo con el modelo objetivo sin una decisión consciente.
- Distinguir siempre **propuesto**, **escrito en esquema/SQL**, **implementado en backend**, **probado en PostgreSQL** y **desplegado**.
- Si se implementa un módulo, actualizar `docs/ia/ESTADO_PROYECTO.md` con evidencia (archivos y pruebas), no con porcentajes supuestos. Si cambia una decisión, actualizar `docs/ia/DECISIONES.md` y el catálogo; mantener esquema, SQL, ER y pruebas alineados.
- Las pruebas Jest del backend (y las del diseño inicial, en `docs/archivo/Z_Nuevo_v0.3/tests`) son contractuales; no sustituyen pruebas de triggers en PostgreSQL. Antes de usar pedidos reales hacen falta pruebas de integración, concurrencia y permisos con el rol no propietario de la aplicación.

Especificación de comportamiento por dominio (OpenSpec vigente, actualizada el 2026-12-03): `openspec/` (índice y contradicciones abiertas en `openspec/README.md`). El OpenSpec de `docs/archivo/` describe el sistema anterior y no es vigente.

Índice: `docs/ia/README.md`.
