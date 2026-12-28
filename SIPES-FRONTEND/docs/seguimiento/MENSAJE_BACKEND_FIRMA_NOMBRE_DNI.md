# Firma de la confirmación con nombre y DNI (pedido al backend)

Hoy la confirmación se firma con nombre y teléfono (`POST /api/confirmaciones/:id/firmar`, campos `firmadoPorNombre` y `firmadoPorTelefono`). Negocio pide que **el nombre y el DNI del cliente cuenten como la firma**: al confirmarlos, el documento queda firmado y esos datos salen en el PDF junto a "Conforme del cliente".

## Qué necesitamos

1. **Guardar el DNI.** Agregar `firmadoPorDni` (texto, 8 dígitos) en `Proforma` y recibirlo en `FirmarConfirmacionDto` junto a `nombre`. Obligatorios los dos con `metodo: BOTON`. El teléfono deja de ser obligatorio.
2. **Devolverlo en el documento.** `GET /api/confirmaciones/:id/documento` debe traer, cuando la confirmación está firmada, `firma: { nombre, dni, firmadaEn }` (o `null` si no está firmada).
3. **Devolverlo en la respuesta de la confirmación** (`ConfirmacionPedidoRespuesta`): `firmadoPorDni`.
4. **PDF firmado.** Hoy el PDF se genera en el frontend al emitir, antes de firmar. Hay que decidir cómo queda el PDF con los datos firmados: (a) el frontend vuelve a generarlo y lo sube con `?firmada=true` después de firmar, o (b) el backend lo genera.

## Lo que ya hace el frontend (listo, esperando estos campos)

- El modal de firma pide solo **nombre y DNI** (8 dígitos) y envía `POST /api/confirmaciones/:id/firmar` con `{ "metodo": "BOTON", "nombre": "...", "dni": "..." }`. Ya no envía teléfono ni captura.
- El detalle y el listado de confirmaciones muestran "Nombre · DNI 12345678" leyendo `firmadoPorNombre` y `firmadoPorDni`.
- El PDF muestra en "Conforme del cliente" los campos Nombre y DNI. Los rellena con `documento.firma.nombre` y `documento.firma.dni` cuando existan; en blanco si `firma` es null.

**Importante:** hasta que el backend acepte `dni` y deje de exigir `telefono`, registrar la firma desde el frontend nuevo fallará.

## Orden sugerido

1. Migración: `firmadoPorDni` en `Proforma`.
2. `FirmarConfirmacionDto`: `nombre` y `dni` obligatorios con BOTON; `telefono` opcional.
3. `ConfirmacionPedidoRespuesta.firmadoPorDni` y `DocumentoConfirmacionRespuesta.firma`.
4. Regenerar `openapi.json` y avisar; el frontend quita las extensiones de tipo temporales de `confirmaciones.api.ts`.
