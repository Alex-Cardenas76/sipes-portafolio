# grupos-lista Specification

## Purpose

Grupos, participantes, prendas, excepciones y personalizaciones que forman la Lista del pedido, con el corte, el producto y la carga masiva.

## Requirements

### Requirement: Garment Is The Counting Unit
La prenda SHALL ser la unidad de conteo; un participante puede tener varias (R-D07, R-E04). El tipo de prenda es `VENTA`, `OBSEQUIO` o `MUESTRA`; la cantidad contratada del grupo cuenta solo prendas de venta (D-48, D-57) y se distinguen cinco cifras: contratadas, ventas, regalos, muestras y total a preparar. Cinta y banderola no son prendas.

#### Scenario: Camiseta de regalo
- **WHEN** se agrega una camiseta de regalo a un grupo
- **THEN** no cuenta contra la cantidad contratada y no exige justificación

### Requirement: Gender Values
`Genero` SHALL conservar `HOMBRE`, `MUJER`, `NINO`, `NINA` y `SIN_ESPECIFICAR`; elegir niño o niña no obliga a una excepción `CORTE=INFANTIL` (D-15, R-E13).

#### Scenario: Prenda de niña
- **WHEN** se registra una prenda con `NINA` sin excepción de corte
- **THEN** se acepta

### Requirement: Group Product Rules
Un grupo fijo SHALL heredar su producto a todas sus prendas. Un grupo con varios productos SHALL declarar `productosPermitidosIds` (al menos dos productos activos, incluido el base); sus prendas eligen un producto permitido con diseño compatible y la base rechaza otro («El producto no está permitido en el grupo»). Cambiar el producto de una prenda en un grupo mixto limpia las tallas y el diseño no enviados y protege las personalizaciones y excepciones incompatibles. La carga masiva admite la columna `producto` por fila (código o nombre).

#### Scenario: Producto fuera de los permitidos
- **WHEN** se crea una prenda con un producto no permitido por el grupo
- **THEN** el disparador lo rechaza

### Requirement: Cut Per Group Or Per Garment
El corte SHALL ser una modalidad del grupo: con corte común, `Grupo.corteValorId` apunta a un valor activo del atributo `CORTE` y las excepciones de corte se manejan sobre ese valor; con «Por prenda», `Grupo.corteValorId` es nulo y cada prenda tiene `Prenda.corteValorId` (D-46, migración `20261125000003_corte_por_prenda`). El valor efectivo de una prenda es: excepción, luego grupo, luego diseño.

#### Scenario: Pasar de corte común a «Por prenda»
- **WHEN** un grupo cambia a «Por prenda»
- **THEN** cada prenda conserva su corte efectivo (el de su excepción si la tenía) y se borran las excepciones de corte

#### Scenario: Prenda sin corte al cerrar
- **WHEN** se cierra la Lista con una prenda sin corte efectivo en un grupo «Por prenda»
- **THEN** el cierre se rechaza

#### Scenario: Corte propio con corte común
- **WHEN** una prenda de un grupo con corte común intenta un corte propio
- **THEN** la base lo rechaza

### Requirement: Mass Upload
La carga masiva (`POST /api/grupos/:grupoId/prendas/carga-masiva`) SHALL aceptar la columna «Tipo de corte» solo para grupos «Por prenda»; con corte común hereda el del grupo.

#### Scenario: Corte inválido en la fila
- **WHEN** una fila trae un corte que no es del catálogo
- **THEN** la fila se rechaza con el motivo

### Requirement: Exceptions And Personalizations
Una excepción redundante (igual al valor base) SHALL rechazarse (R-G03). Las personalizaciones usan ubicaciones compatibles con el producto. Los atributos obligatorios se exigen al cerrar Diseño (R-F20).

#### Scenario: Excepción igual al valor base
- **WHEN** se crea una excepción con el valor que ya es el base
- **THEN** se rechaza

### Requirement: Ordered Deletion With Dependencies
Borrar una prenda o un participante SHALL eliminar antes, en una sola transacción, sus excepciones y personalizaciones; si algo falla no se pierde nada. Con la Lista cerrada la base rechaza el borrado con «El bloque LISTA está cerrado». El conteo del grupo se calcula al leerlo (`GET /api/grupos/:id`).

#### Scenario: Participante con excepción y personalización
- **WHEN** Recepción borra con Lista abierta un participante con excepción y personalización
- **THEN** no quedan filas huérfanas y el conteo del grupo se actualiza

### Requirement: Close-List Diagnostic
`GET /api/pedidos/:pedidoId/diagnostico-cierre-lista` SHALL informar qué falta para cerrar y los `avisos` (por ejemplo `REGALO_PENDIENTE`, que no bloquea); `GET .../resumen-produccion` entrega el resumen de producción con el bloque de regalo.

#### Scenario: Lista incompleta
- **WHEN** se pide el diagnóstico con prendas sin los datos requeridos
- **THEN** responde la lista de incumplimientos

## Trazabilidad

R-D, R-E, R-G; D-15, D-46, D-48, D-57; migraciones `20261107000000_corte_por_grupo`, `20261125000003_corte_por_prenda`, `20261128000000_grupos_protegidos_por_lista`, `20261201000000_grupos_varios_productos`; `Backend/src/modules/2-operacion-prendas/`; pruebas `pruebas-diseno-lista.ts`, `prendas.spec.ts`, `contenido-snapshots.spec.ts`. Pendiente: probar el recorrido «Por prenda» desde la interfaz y el PDF con cortes mezclados.
