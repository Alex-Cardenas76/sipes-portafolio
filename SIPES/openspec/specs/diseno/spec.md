# diseno Specification

## Purpose

Diseños (mockups), sus versiones, su aprobación, la paleta de colores y la configuración técnica.

## Requirements

### Requirement: Stable Design And Versions
Un diseño SHALL ser una identidad estable con versiones (`BORRADOR`, `PROPUESTO`, `APROBADO`, `RECHAZADO`). La configuración técnica pertenece al diseño, no al grupo ni a la versión (D-08; el corte salió del diseño, D-46). Un mockup declara los tipos de producto compatibles y un mismo diseño se aplica a todos los componentes de un kit (D-09, D-10).

#### Scenario: Producto incompatible
- **WHEN** una prenda usa un diseño no compatible con su producto
- **THEN** la base lo rechaza

### Requirement: Version Flow
Con la última versión en borrador o revisión, la interfaz y la API SHALL bloquear una carga nueva. En borrador se reemplaza la imagen en la misma versión; en revisión se espera la decisión; tras un rechazo se habilita la siguiente versión. Proponer es de Administrador, Recepcionista y Diseño; aprobar y rechazar, de Administrador y Recepcionista. Con una versión aprobada, reabrir Diseño permite crear una nueva, que debe aprobarse antes de volver a cerrar; la aprobación anterior queda en el historial. El cierre exige aprobar la versión más reciente.

#### Scenario: Versión paralela
- **WHEN** se intenta crear una versión con otra en borrador o revisión
- **THEN** se rechaza

### Requirement: Palette
Cada versión SHALL guardar su paleta histórica (`DisenoVersionColor`, roles `BASE`, `DETALLE`, `CUELLO`, `MANGA`, `SHORT`, `OTRO`). El mockup se aprueba independientemente de completar HEX/CMYK, pero cerrar Diseño exige colores completos (D-09). «Quitar de esta versión» se distingue de «Eliminar de la paleta del pedido».

#### Scenario: Eliminar un color vinculado
- **WHEN** se elimina un color que una versión usa
- **THEN** la respuesta es 409 con el nombre del diseño y la versión (por ejemplo «Temporal editado (V1)»)

#### Scenario: Eliminar un color libre
- **WHEN** se elimina un color sin vínculos
- **THEN** se borra de la paleta del pedido (migración `20261125000000_eliminar_color_pedido`)

### Requirement: Design Deletion
Eliminar un diseño (`DELETE /api/disenos/:id`, Administrador y Recepcionista) SHALL permitirse con el bloque Diseño abierto y confirmación explícita. Si hay prendas vinculadas hay que reasignarlas antes; con el bloque cerrado la API lo bloquea; se conservan los diseños de cierres históricos o con versiones propuestas o revisadas. Solo se borran diseños sin uso con versiones en borrador (migración `20261125000001_eliminar_diseno_borrador`).

#### Scenario: Diseño con prendas
- **WHEN** se elimina un diseño con prendas vinculadas
- **THEN** la operación se rechaza y pide reasignar

### Requirement: Evidence File Type
Las respuestas de Confirmación y Proforma SHALL traer `tipoEvidencia` (`'PDF'`, `'IMAGEN'` o `null`), deducido de la extensión del archivo guardado.

#### Scenario: Sin evidencia
- **WHEN** no hay archivo de aceptación
- **THEN** `tipoEvidencia` es `null`

### Requirement: Close-Design Diagnostic
`GET /api/pedidos/:pedidoId/diagnostico-cierre-diseno` SHALL listar lo que impide cerrar Diseño.

#### Scenario: Atributos obligatorios sin completar
- **WHEN** faltan atributos obligatorios
- **THEN** el diagnóstico los lista

## Trazabilidad

D-08, D-09, D-10, D-46, R-F; migraciones `20261125000000`, `20261125000001`; `Backend/src/modules/3-diseno/`; `comercial/tipo-evidencia.ts` y su `spec.ts`. Pendiente: probar el recorrido completo de versiones y borrado en pantalla (`sprint_marcado.md`, fuera del repositorio, sección «Detalle de diseños y paleta»).
