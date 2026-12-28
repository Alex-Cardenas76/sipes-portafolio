# documentos-comerciales Specification

## Purpose

Proforma (opcional) y Confirmación de pedido (obligatoria), con su aceptación por el cliente.

## Requirements

### Requirement: Confirmation Is Mandatory, Proforma Optional
La Confirmación de pedido SHALL ser el documento obligatorio que acepta el cliente; la proforma es opcional y no se firma (D-49). Ambas son filas de `Proforma` con `tipo` `PROFORMA` o `CONFIRMACION`; solo una confirmación puede estar `FIRMADA`. Estados: `BORRADOR`, `GENERADA`, `ENVIADA`, `FIRMADA`, `RECHAZADA`, `REEMPLAZADA`, `ANULADA`.

#### Scenario: Segunda confirmación firmada
- **WHEN** se intenta firmar una segunda confirmación mientras otra está `FIRMADA`
- **THEN** la base lo rechaza

### Requirement: Amounts Come From Confirmed Costs
La proforma y la confirmación SHALL tomar sus importes de los costos confirmados; crear recibe solo `reemplazaAId`. Un descuento llega como línea `DESCUENTO` negativa. Unos costos con una confirmación aceptada no se reemplazan sin reabrir (D-53).

#### Scenario: Costos sin confirmar
- **WHEN** se crea una confirmación sin costos confirmados
- **THEN** se rechaza (la base exige costos para documentos nuevos)

### Requirement: Acceptance With Date And Channel
La aceptación SHALL registrar nombre y DNI (obligatorios con cualquier medio), `fechaAceptacion` (no futura ni anterior a la emisión, distinta de `confirmadaEn`) y canal `WHATSAPP`, `LLAMADA`, `PRESENCIAL` u `OTRO`; la captura y el teléfono son opcionales (D-50, D-54). La registra Recepción o Administrador; el PDF firmado se sube una sola vez (`POST /api/confirmaciones/:id/pdf-firmado`). Las firmas anteriores al 2026-11-10 conservan teléfono sin DNI.

#### Scenario: Aceptación sin DNI
- **WHEN** se registra una aceptación sin DNI
- **THEN** se rechaza

### Requirement: Document Content
El documento SHALL traer precios, adelanto, saldo, lista nominal por diseño bajo su mockup, corte e imagen del diseño por grupo, indicaciones del cliente y datos de entrega; los datos de empresa, textos y IGV se congelan al emitir. La proforma lleva un número de cotización correlativo global, asignado al emitir y sin reutilizarse; la confirmación no lleva número (D-37, D-49). El PDF lo genera el frontend y se sube al emitir (multipart `pdf`, solo PDF, 10 MB); si falla el archivo, el documento queda en `BORRADOR` (D-39).

#### Scenario: Número ya tomado
- **WHEN** emitir recibe un número de cotización que otra proforma ya tomó
- **THEN** responde 409 con `numeroEsperado` y el contador no se consume

#### Scenario: Archivo que no es PDF
- **WHEN** se emite con un archivo que no es PDF
- **THEN** responde 400 y el documento sigue en `BORRADOR`

### Requirement: Replacement And Reopening
Si se reabre Lista o Diseño, la confirmación SHALL pasar a `REEMPLAZADA`; cambiar un dato de entrega ya firmado también la reemplaza, solo en `EN_REVISION` y `EN_DISENO`; llenar un dato vacío no (D-49). El adelanto ya cubierto se conserva en una reemisión.

#### Scenario: Dato de entrega vacío
- **WHEN** se completa un dato de entrega que estaba vacío
- **THEN** la confirmación no se reemplaza

### Requirement: Despacho Excluded
`DESPACHO` NO SHALL acceder a la gestión de confirmaciones; conserva pagos de recojo listo y entrega (D-59).

#### Scenario: Despacho consulta confirmaciones
- **WHEN** Despacho llama a las rutas de confirmación
- **THEN** la respuesta es 403

## Trazabilidad

D-37 a D-39, D-49, D-50, D-53, D-54, D-59; migraciones `20261105000000_proforma_documento`, `20261107000003_confirmacion_pedido`, `20261108000001_firma_nombre_dni`, `20261111000003_documentos_desde_costos`, `20261111000004_exige_costos_documentos_nuevos`; `Backend/src/modules/1-nucleo-comercial/comercial/`; `PROFORMA_DOCUMENTO_FRONTEND.md`.
