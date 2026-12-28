# SIPES frontend: adaptación al acuerdo de pedido

Fecha: 2026-11-11

El frontend ya implementa todo lo de `guia_final.md` del lado de la interfaz. Compila y pasa lint y `next build`, pero todavía no se ha probado en el navegador contra el backend de pruebas. La fuente del contrato es `docs/api/openapi.json`, regenerado con `npm run api:tipos`.

## Cotización y pagos

Los importes ya no se editan en la proforma ni en la confirmación: salen de una versión de costos del pedido que Recepción revisa y confirma. La pantalla tiene cuatro pestañas: Costos del pedido, Confirmación, Pagos y Proformas (opcional).

**Costos del pedido (nuevo)**

- Se calculan solos al cerrar Lista y Diseño. Si no hay costos, el botón «Calcular costos» los pide al backend.
- Recepción edita el precio de un concepto, siempre con motivo, y agrega adicionales, descuentos, envío u otros.
- El adelanto se define entre 50 % y 100 %.
- Tras una reapertura aparece el aviso «Los datos del pedido cambiaron» y los ajustes anteriores salen como «Pendiente de revisar».
- Cada ajuste pendiente se puede mantener, editar o quitar, y muestra el precio anterior junto al nuevo calculado.
- «Confirmar costos» queda deshabilitado mientras haya ajustes pendientes o advertencias sin marcar como revisadas.
- Debajo se ve el historial de versiones.

**Proforma y confirmación**

- Se generan con un botón y toman los importes de los costos confirmados. El cuerpo enviado es solo `{ reemplazaAId? }`.
- Se borraron los formularios de ítems, el cálculo automático y la edición de borradores.
- El detalle de cada documento muestra qué versión de costos, de Lista y de Diseño usa.

**Aceptación (antes «firma»)**

- Nuevo modal con nombre, DNI de 8 dígitos, canal (WhatsApp, Llamada, Presencial u Otro), fecha de aceptación y captura opcional.
- La fecha no puede ser futura ni anterior a la emisión del documento.
- Se muestran por separado la fecha en que el cliente aceptó y la fecha en que se registró en el sistema.
- Se quitó el flujo de generar y subir un PDF firmado. En toda la interfaz se habla de aceptación.

**Pagos**

- Muestran adelanto requerido, adelanto pendiente y saldo. Si se pagó de más, aparece un aviso de excedente para Administración.
- No se puede registrar un pago sin confirmación aceptada ni cuando el pedido ya está pagado por completo.

## PDF de la confirmación

El PDF se sigue generando en el frontend (`pdf/ConfirmacionPdf.tsx`). Ahora incluye:

- Columna Corte en la lista nominal, por prenda; las excepciones al corte del grupo salen resaltadas con asterisco y leyenda.
- Las cinco cantidades: contratadas, prendas de venta, regalos, muestras y total a preparar.
- Sección «Regalos acordados» con tipo y cantidad.
- Bajo los totales: pagado a la fecha, adelanto pendiente, saldo por pagar y excedente, cuando los hay.
- Bloque «Aceptación del cliente» con nombre, DNI, fecha de aceptación y canal.
- Descuentos como línea negativa (`-S/50`).

Los documentos antiguos que no traen estos campos se siguen generando sin ellos.

## Regalos y entrega del regalo

El regalo ya no es un paquete que se activa con `pideRegalo`. Recepción acuerda regalos individuales en la sección «Regalos acordados» de Datos del pedido (`features/regalos/`).

- Tipos: camiseta, cinta de capitán y banderola, con cantidad y observaciones por tipo.
- Se muestran productos de venta, máximo, acordados, disponibles y camisetas registradas.
- El límite es un regalo por cada 12 productos de venta, y se valida antes de guardar.
- Con la Lista cerrada solo se pueden cambiar la cinta y la banderola; cambiar la camiseta exige reabrir la Lista.
- Se muestran los avisos e incumplimientos que devuelve el backend.
- Los roles sin permiso para gestionar regalos ven un resumen de solo lectura.
- Se quitaron el regalo y las medidas de banderola de los modales de crear y editar pedido.
- Se actualizó la ayuda del tipo de prenda «Regalo» en el modal de prenda.

**Entrega del regalo:** Despacho ve solo los tipos y cantidades acordados y registra cuántas camisetas, cintas y banderolas entregó, sin pasar de lo acordado. Antes eran casillas de sí o no.

## Banderolas con referencia del cliente

Cada banderola acordada se trata por separado y mide siempre 180 × 100 cm. La sección solo aparece si el pedido acordó banderola (`features/banderolas/`).

- **Recepción** registra el contenido y sube la imagen de referencia del cliente (PNG, JPG o WEBP, hasta 3 MB). Lo hace desde Preparación, incluso antes de que exista una preparación.
- La referencia se bloquea si la preparación está en revisión (hay que observarla primero) o aprobada.
- Cada banderola muestra su estado: en espera de referencia, referencia lista o parte registrada.
- **Diseño** ve la referencia y registra la parte de la banderola con su vista previa (`PartesBanderola.tsx`).
- Mientras falte la referencia, la banderola figura «en espera» y Diseño sigue con las demás partes.

## Preparación

Preparación trabaja ahora sobre la versión aceptada y no deja enviar a revisión mientras falte algo.

- **Partes heredadas:** tras una reapertura, las partes de la preparación anterior se marcan como heredadas y pendientes de verificar.
  - Cada parte tiene un botón «Verificar».
  - Una casilla «Revisé todas las partes heredadas» envía `confirmaRevisionPartes: true` al mandar a revisión.
- **Cortes:** una tarjeta muestra los cortes de la versión aceptada, con sus prendas y excepciones.
- **Faltantes:** «Enviar a Recepción» queda deshabilitado y lista qué falta:
  - partes de cada tela;
  - vistas previas;
  - referencias o vistas previas de banderolas;
  - la confirmación de las partes heredadas.
- **Lista de referencia:** la pestaña «Participantes y prendas» ya no lee las prendas actuales.
  - Usa `GET /api/preparaciones/:id/referencia` (versión cerrada) y la pide solo al abrir la pestaña.
  - Agrega columnas de género, corte (excepciones resaltadas), tipo de prenda y arquero.
  - Tiene filtros por diseño, talla y tipo de prenda.
  - Avisa cuando la versión todavía no tiene aceptación (`ReferenciaPreparacion.tsx`).

## Lista de prendas, portal y reaperturas

Las pantallas distinguen ahora las cantidades: contratadas, prendas de venta, regalos, muestras y total a preparar.

- **Lista de prendas:** los indicadores superiores muestran «prendas de venta de N contratadas», regalos, muestras y total a preparar. Cada grupo muestra el mismo desglose.
- **Portal del cliente:** «X de Y prendas registradas» cuenta solo las prendas de venta; las de regalo aparecen aparte.
- **Cierre de Lista:** ya mostraba los incumplimientos y avisos del backend, y ahora estos incluyen los de regalos.
- **Reaperturas:** los textos de Lista y Diseño avisan dos cosas. La confirmación deja de estar vigente, y si el pedido estaba En diseño vuelve a En recolección. Los pagos y las partes técnicas se conservan.
- La guía de etapas y los textos de entrega y de los modales de pedido hablan de aceptación, no de firma.

## Permisos por rol

Despacho ya no accede a la gestión comercial ni a las confirmaciones, pero conserva la entrega y el cobro en recojo. Los permisos están en `lib/auth/permisos.ts` y siguen la `MATRIZ_ROLES.md` nueva. El backend vuelve a validar cada ruta.

| Permiso | Roles | Uso |
| --- | --- | --- |
| `confirmacion.ver` | Administración, Recepción | Pantalla Cotización y pagos y detalle de confirmación |
| `confirmacion.aceptar` | Administración, Recepción | Emitir, registrar aceptación, rechazar y anular (antes `confirmacion.firmar`) |
| `regalos.gestionar` | Administración, Recepción | Editar los regalos acordados |
| `banderola.referencia` | Administración, Recepción | Subir contenido y referencia de cada banderola |
| `banderola.ver` | Administración, Recepción, Diseño | Ver las banderolas y su referencia |

Se eliminaron el permiso `confirmacion.editar` y la entrada «Confirmación del pedido» del menú de Despacho.

## Archivos

Rutas relativas a `SIPES-FRONTEND/src`. El código nuevo no lleva comentarios ni emojis.

| Cambio | Archivo o carpeta | Qué contiene |
| --- | --- | --- |
| Nuevo | `features/comercial/api/costos.api.ts`, `actions/costos.actions.ts` | Rutas y acciones de costos |
| Nuevo | `features/comercial/components/CostosPedido.tsx`, `CostosItemsTabla.tsx`, `EditorItemCostos.tsx`, `FormularioAjusteCostos.tsx`, `AdelantoCostos.tsx`, `CostosHistorial.tsx` | Pestaña Costos del pedido |
| Nuevo | `features/comercial/components/GenerarDocumento.tsx`, `ProformasComercial.tsx`, `AceptarConfirmacionModal.tsx` | Generar documentos y registrar la aceptación |
| Nuevo | `features/comercial/utils/costos.ts`, `utils/aceptacion.ts` | Etiquetas y funciones auxiliares |
| Nuevo | `features/regalos/` | Regalos acordados |
| Nuevo | `features/banderolas/` | Banderolas con referencia |
| Nuevo | `features/preparacion/components/PartesBanderola.tsx`, `ReferenciaPreparacion.tsx`, `utils/referencia.ts` | Banderolas en Preparación y lista de referencia |
| Cambiado | `features/comercial/` (vistas, acciones, API, PDF, pagos) | Flujo de costos, documentos y aceptación |
| Cambiado | `features/preparacion/components/PreparacionPartes.tsx` y su página | Partes heredadas, cortes, faltantes y referencia |
| Cambiado | `features/entrega/components/RegaloEntrega.tsx`, `EntregaView.tsx` | Entrega del regalo por cantidades |
| Cambiado | `features/pedidos/` (modales, identificación, acciones, etapas) | Sin `pideRegalo`; textos de aceptación |
| Cambiado | `features/lista-prendas/`, `features/portal-cliente/components/PortalParticipantes.tsx` | Cantidades y textos de reapertura |
| Cambiado | `lib/auth/permisos.ts`, `lib/navigation/menus.ts`, páginas de `app/(dashboard)/pedidos/[id]/` | Permisos y carga de datos |
| Cambiado | `docs/api/openapi.json`, `docs/api/MATRIZ_ROLES.md`, `types/api-generado.d.ts` | Contrato regenerado |
| Borrado | `NuevaProformaForm.tsx`, `EditarProformaForm.tsx`, `ProformaAutomaticaForm.tsx`, `CrearConfirmacion.tsx`, `FirmarConfirmacionModal.tsx`, `utils/firma.ts` | Edición de ítems y firma |
| Borrado | `features/pedidos/components/CamposReglasPedido.tsx` | Regalo-paquete en el pedido |

## Limpieza de código sin uso

Después de los cambios se quitó el código que había quedado sin uso. Nada de esto se importaba en otro lugar.

| Qué se quitó | Dónde | Por qué quedó sin uso |
| --- | --- | --- |
| `actionObtenerDocumentoConfirmacion` | `features/comercial/actions/confirmaciones.actions.ts` | Solo la usaba el flujo de PDF firmado, que se eliminó |
| `subirPdfFirmado` | `features/comercial/api/confirmaciones.api.ts` | Ya no se sube un PDF firmado |
| `puedeVerInformacionFinanciera` | `lib/auth/roles.ts` | Las páginas comerciales usan ahora `puede(...)` con los permisos |
| `getTarifasVigentes` | `lib/catalogos/api.ts` | Solo lo usaban los formularios de proforma borrados |
| Clases `itemEditor`, `removeButton`, `modalProforma`, `lineaProforma`, `lineaCabecera`, `estimadoProforma`, `formularioCompleto` | `features/comercial/components/comercial.module.css` | Eran de los formularios borrados |

También se quitaron sobrantes que ya estaban sin uso antes de estos cambios: la clase `.aviso` de `features/banderolas/components/banderolas.module.css`, las clases `accionesCabecera` y `opcionesFirma` de `comercial.module.css` y el tipo `ConfiguracionDisenoPortal` de `features/portal-cliente/api/portal.api.ts`.

Se dejaron a propósito las claves de `lib/auth/permisos.ts` que todavía no usa ninguna pantalla, porque copian la guía de roles del backend.

## Verificación y pendientes

`tsc` y `eslint` dan 0 errores, y `next build` termina sin errores, también después de la limpieza. Todavía no se ha probado nada en el navegador contra el backend de pruebas.

Antes de subir al repositorio hay que hacer `git pull`: la rama `persona-4/clientes` va 3 commits detrás del remoto. Esos commits solo tocan `.gitignore` y `supabase/.temp`, así que no chocan con estos cambios.

- [ ] Probar el recorrido completo con un usuario de prueba: cierre de Lista y Diseño, costos, confirmación, aceptación, pagos, regalos, banderolas, preparación y entrega.
- [ ] Probar cada rol, en especial que Despacho no vea confirmaciones y sí pueda cobrar en recojo.
- [ ] Probar una reapertura desde En diseño: costos con «Pendiente de revisar», nueva aceptación y partes heredadas.

Los costos confirmados se muestran en solo lectura; para cambiarlos hay que pasar por una reapertura. El resumen técnico está en `docs/seguimiento/RESUMEN_ADAPTACION_ACUERDO_PEDIDO.md`.
