# preparacion Specification

## Purpose

Preparación técnica de producción: partes por tela, enlaces a archivos, banderolas de regalo, revisión y aprobación.

## Requirements

### Requirement: Preparation Lifecycle
Una preparación SHALL tener estado `BORRADOR`, `PARA_REVISION`, `OBSERVADA`, `APROBADA` o `INVALIDADA`. La crea Diseño sobre los cierres vigentes (`POST /api/pedidos/:pedidoId/preparaciones`); Diseño la envía a revisión (`POST .../enviar-revision`); Recepción la observa o aprueba (`.../observar`, `.../aprobar`). A lo sumo una preparación `APROBADA` por pedido; aprobar y pasar a `COLA_PRODUCCION` son acciones distintas.

#### Scenario: Segunda aprobada
- **WHEN** se aprueba una preparación habiendo otra aprobada
- **THEN** se rechaza

### Requirement: Technical Parts
Las partes SHALL agregarse, corregirse y quitarse por Diseño (`POST/PUT/DELETE .../partes`); la tela de una parte debe ser del pedido y `RIB` no lleva tela; enviar a revisión exige que ninguna parte de tela use una tela que ya no está en el pedido. Las medidas de mangas (2 piezas por par) las define Diseño.

#### Scenario: Tela fuera del pedido
- **WHEN** una parte usa una tela que el pedido ya no tiene
- **THEN** no se puede enviar a revisión

### Requirement: Required Links
Cada preparación SHALL guardar «Proyecto CorelDRAW (.cdr)» y «ZIP con TIFF de alta calidad (opcional)» como enlaces HTTPS (`PUT /api/preparaciones/:id/enlaces`, solo Diseño y Administrador). Enviar a revisión exige el enlace al CDR, además de ancho, alto e imágenes obligatorias; el ZIP vacío no bloquea revisión, aprobación ni cola. Se editan en borrador y cuando Recepción observa; quedan bloqueados desde el envío a revisión y tras aprobar no se puede agregar el ZIP. Recepción no edita los enlaces. Los enlaces se leen con los cinco roles.

#### Scenario: Enviar sin CDR
- **WHEN** se envía a revisión sin enlace al CDR
- **THEN** responde 400

#### Scenario: Enlace no HTTPS
- **WHEN** se guarda un enlace que no es HTTPS
- **THEN** responde 400

#### Scenario: Edición en revisión
- **WHEN** se edita un enlace con la preparación en revisión
- **THEN** responde 409

### Requirement: Reopening Invalidates Preparation
Reabrir Lista o Diseño SHALL invalidar la preparación; la nueva empieza con los enlaces vacíos y la anterior conserva los suyos sin modificarse. Las partes anteriores pasan como heredadas pendientes de verificación; el diseñador las verifica o corrige, o confirma todas con `confirmaRevisionPartes: true` al enviar a revisión (D-58, D-60). `GET /api/preparaciones/:id/referencia` entrega la lista nominal de la versión aceptada, de solo lectura.

#### Scenario: Preparación nueva tras reabrir
- **WHEN** se crea una preparación tras una reapertura
- **THEN** no copia los enlaces de la anterior

### Requirement: Gift Banners With Customer Reference
Cada banderola de regalo acordada SHALL tener una referencia que sube Recepción en cualquier momento hasta aprobar la preparación (`PUT /api/pedidos/:pedidoId/banderolas/:numero`); la parte de la banderola mide 180 x 100 cm, sin tela y con vista previa. Enviar a revisión o aprobar exige, por banderola, la referencia y la parte. La sección aparece solo si hay banderolas, «en espera de referencia» hasta que se sube. Con la preparación en revisión hay que observarla antes de cambiar la referencia; cambiarla deja la parte pendiente de verificación.

#### Scenario: Banderola sin referencia
- **WHEN** se aprueba una preparación con una banderola sin referencia
- **THEN** el backend y la base lo rechazan indicando qué falta

### Requirement: Availability Notices
Diseño SHALL poder ver las preparaciones disponibles y tomar una (`GET .../preparaciones-disponibles`, `POST .../:pedidoId/tomar`); se crean avisos al quedar lista, al enviarla a revisión, al observarla y al aprobarla.

#### Scenario: Preparación lista
- **WHEN** se cierra la Lista de un pedido con Diseño cerrado
- **THEN** se crea el aviso `PREPARACION_LISTA_DISENO`

## Trazabilidad

D-58, D-60, D-63; migraciones `20261031000000_preparacion_partes`, `20261111000007_reapertura_desde_diseno`, `20261111000009_banderolas_regalo`, `20261125000002_enlaces_preparacion`; `Backend/src/modules/4-taller-produccion/preparacion/`, `banderolas/`; pruebas `pruebas-preparacion-partes.ts`, `preparacion.banderola.spec.ts`, `preparacion.reapertura.spec.ts`. Pendiente: probar los permisos de acceso a los enlaces en Drive con los usuarios que harán la prueba.
