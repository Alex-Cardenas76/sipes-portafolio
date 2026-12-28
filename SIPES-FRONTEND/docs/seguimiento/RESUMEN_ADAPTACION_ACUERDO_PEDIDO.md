# Adaptación del frontend al acuerdo de pedido y la guía final (2026-11-11)

Referencias: `acuerdo de pedido.md`, `guia_final.md`, `MENSAJE_FRONTEND_ACUERDO_PEDIDO.md` y el contrato `docs/api/openapi.json` (regenerado con `npm run api:tipos`).

## Hecho

| Tema | Dónde |
|---|---|
| Costos del pedido (cálculo, ajustes, adelanto, pendiente de revisar, confirmar, historial) | `features/comercial/components/CostosPedido.tsx` y afines, `api/costos.api.ts`, `actions/costos.actions.ts` |
| Proforma y confirmación sin ítems editables (`{ reemplazaAId? }`) | `GenerarDocumento.tsx`, `ConfirmacionesComercial.tsx`, `ProformasComercial.tsx` |
| Aceptación con nombre, DNI, canal, fecha y captura opcional | `AceptarConfirmacionModal.tsx`, `AccionesConfirmacion.tsx`, `utils/aceptacion.ts` |
| Pagos con adelanto requerido, pendiente y excedente | `PagosComercial.tsx`, `ComercialView.tsx` |
| PDF de confirmación: corte por prenda, cantidades, regalos, pagado, aceptación | `pdf/ConfirmacionPdf.tsx`, `pdf/formato.ts` |
| Regalos individuales | `features/regalos/` (página Datos del pedido) |
| Entrega del regalo por cantidades | `features/entrega/components/RegaloEntrega.tsx` |
| Banderolas con referencia del cliente | `features/banderolas/`, `features/preparacion/components/PartesBanderola.tsx` |
| Partes heredadas, confirmación general, cortes y faltantes antes de enviar | `features/preparacion/components/PreparacionPartes.tsx` |
| Cantidades contratadas, ventas, regalos, muestras y total a preparar | `features/lista-prendas/components/ListaPrendasView.tsx` |
| Permisos: Despacho sin confirmaciones | `lib/auth/permisos.ts`, `lib/navigation/menus.ts` |

## Pendiente

- Portal del cliente: adaptado (cuenta solo prendas de venta frente a las contratadas y muestra aparte las de regalo).
- Tabla de participantes y prendas de Preparación: ya usa `GET /api/preparaciones/:id/referencia` (versión cerrada), con corte, tipo de prenda, género y filtros (`ReferenciaPreparacion.tsx`).
- `next build` correcto (2026-11-11). Falta la prueba de punta a punta en navegador.
