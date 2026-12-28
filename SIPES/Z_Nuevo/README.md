# SIPES: reglas del modelo v0.3

Esta carpeta conserva las reglas de negocio y el formato de snapshots del modelo v0.3. El esquema, el SQL y las migraciones vigentes están en `../Backend/prisma/`, y el backend (`../Backend/src/`) los implementa.

## Contenido

- `catalogo_reglas_v0.3.md`: reglas de negocio consolidadas y numeradas (`R-xx`).
- `formato_snapshots.md`: contrato canónico de los snapshots de Diseño, Lista y Comercial.

## Diseño inicial archivado

El diseño inicial de octubre de 2026 (esquema de 40 modelos, `01_constraints.sql`, 16 migraciones, diagrama `E_R.md`, planes de migración, propuesta de alineación y las 44 pruebas contractuales) está congelado en `../docs/archivo/Z_Nuevo_v0.3/`. No recoge los cambios posteriores y no es una fuente vigente.

## Decisiones de clientes

El modelo incorpora las decisiones de `../clientes.md`.

## Límites

No hay migración de datos desde el modelo anterior: los pedidos antiguos no se migran (D-02). Los catálogos y las tarifas de Sublitex se cargan por la API con `npm run catalogos:cargar` (ver `../docs/ia/PENDIENTES_CATALOGO_Y_PRECIOS.md`).
