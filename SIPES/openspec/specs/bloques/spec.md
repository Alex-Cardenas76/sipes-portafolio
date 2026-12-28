# bloques Specification

## Purpose

Cierre y reapertura de los bloques Lista, Diseño y Comercial, con snapshots inmutables de cada versión.

## Requirements

### Requirement: Three Blocks With Atomic Closure
Cada pedido SHALL tener los bloques `LISTA`, `DISENO` y `COMERCIAL`, con estado `ABIERTO`, `EN_REVISION` o `CERRADO`. Cerrar un bloque SHALL validar sus condiciones y crear su snapshot (`VersionBloque`) de forma atómica mediante una función SQL (R-H). Cerrar (`POST /api/pedidos/:id/bloques/:tipo/cerrar`) y reabrir (`.../reabrir`) corresponde a Administrador y Recepcionista. Reabrir solo admite `LISTA` y `DISENO`: Comercial no admite reapertura ordinaria («Comercial no admite reapertura ordinaria»).

#### Scenario: Cierre incompleto
- **WHEN** se cierra Diseño con una paleta sin HEX/CMYK completos
- **THEN** el cierre se rechaza y no se crea snapshot

### Requirement: Snapshots Are Append-Only
Una `VersionBloque` SHALL ser inmutable; su `hashContenido` se guarda y se verifica en las pruebas, pero no se expone (D-26). La reapertura NO SHALL reescribir la historia: crea una versión nueva.

#### Scenario: Modificar un snapshot
- **WHEN** se intenta actualizar o borrar una `VersionBloque`
- **THEN** el disparador la rechaza

### Requirement: Reopening Rules
Reabrir Diseño o Lista desde `EN_REVISION` SHALL devolver el pedido a `EN_RECOLECCION` (R-A07). Reabrir con el pedido `EN_DISENO` lo devuelve a `EN_RECOLECCION` e invalida la preparación, cuyas partes se conservan como pendientes de verificación (D-58). Desde `EN_PRODUCCION` NO SHALL reabrirse ni modificarse Lista o Diseño, ni siquiera por Administración (R-A09, D-12). La reapertura crea el aviso `BLOQUE_REABIERTO`.

La reapertura exige un motivo (la base rechaza uno vacío y el DTO pide al menos 5 caracteres) y un bloque cerrado. `sipes_reabrir_bloque` rechaza la reapertura desde `COLA_PRODUCCION`, `EN_PRODUCCION`, `LISTO_PARA_ENTREGA`, `ENTREGADO` y `CANCELADO` («No se admiten reaperturas desde …»). El retroceso del estado exige que la reapertura esté autorizada (`sipes.reapertura_autorizada`).

#### Scenario: Reabrir en producción
- **WHEN** Administración intenta reabrir Lista con el pedido `EN_PRODUCCION`
- **THEN** la operación se rechaza

#### Scenario: Reabrir desde cola
- **WHEN** se intenta reabrir Lista o Diseño con el pedido en `COLA_PRODUCCION`
- **THEN** la operación se rechaza (D-58; R-A08 del catálogo quedó obsoleto)

#### Scenario: Reabrir sin motivo
- **WHEN** se reabre un bloque sin motivo
- **THEN** la operación se rechaza

#### Scenario: Reabrir Comercial
- **WHEN** se intenta reabrir el bloque `COMERCIAL`
- **THEN** la operación se rechaza

### Requirement: Design Acknowledgement
Una versión nueva reabierta SHALL poder acusarse por Diseño o Administración (`PATCH .../versiones/:versionId/acusar`); `GET .../versiones-pendientes-acuse` lista las pendientes y `GET .../:tipo/comparar` compara versiones. Las áreas de acuse son `DISENO` y `PRODUCCION`.

#### Scenario: Reapertura previa al trabajo de Diseño
- **WHEN** se reabre antes de que Diseño haya trabajado
- **THEN** no se pide acuse ni se avisa

### Requirement: Automatic Commercial Closure
Comercial SHALL cerrarse automáticamente cuando el saldo es cero y existen los datos de entrega, no antes de Producción (D-11); con Comercial cerrado no se admiten pagos nuevos ni correcciones (D-29) y se puede corregir la entrega con motivo.

#### Scenario: Pago tras cierre
- **WHEN** se registra un pago con Comercial cerrado
- **THEN** la operación se rechaza

### Requirement: Protected Block Data
Mientras un bloque esté cerrado, las tablas de datos que lo componen SHALL rechazar escrituras mediante `sipes_proteger_datos_bloque`: Grupo, Participante, Prenda, ExcepcionPrenda y Personalizacion (Lista); Diseno, ConfiguracionDiseno, DisenoVersion, DisenoTipoProducto, DisenoVersionColor y relacionadas (Diseño). Las escrituras internas y del enlace bloquean la fila `Pedido` para evitar carreras.

#### Scenario: Borrar una prenda con la Lista cerrada
- **WHEN** se intenta borrar una prenda con la Lista cerrada
- **THEN** la base responde «El bloque LISTA está cerrado»

## Trazabilidad

R-A07 a R-A09, R-H; D-11, D-12, D-26, D-29, D-58; migración `20261128000000_grupos_protegidos_por_lista`; `Backend/src/modules/1-nucleo-comercial/bloques/`; `Z_Nuevo/formato_snapshots.md`.
