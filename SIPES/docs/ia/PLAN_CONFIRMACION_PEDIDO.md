# Plan: Confirmación de pedido como documento firmado

Estado: **IMPLEMENTADO en disco el 2026-11-07 (entregas 1 y 2) y probado en PostgreSQL local; falta aplicar la migración en la base de pruebas, desplegar y la prueba conjunta con el frontend.** Ver la sección 0 para lo que cambió respecto del plan. El orden del flujo y los límites por etapa se verificaron contra `estado-pedido.transitions.ts` y `sipes_reabrir_bloque` (ver 4.1). Nada de esto está implementado ni aplicado en ninguna base. Fuentes: mensajes de Alexander (flujo del negocio), el modelo `CONFIRMACIÓN PEDIDO - SAN JOSÉ` (ejemplo real de octubre de 2026) y las respuestas del usuario. Este documento no autoriza aplicar migraciones: cada aplicación en una base necesita la orden explícita del usuario (la base de pruebas es `vwcxibxfjfimpvgztbrv`; la oficial no se toca hasta el despliegue).

> **Actualización 2026-11-10 (D-50):** la firma por botón ya no usa el teléfono: el nombre y el DNI de 8 dígitos del cliente cuentan como la firma (el teléfono es opcional; las firmas anteriores conservan el suyo). Las referencias a «nombre y teléfono» de este documento quedan superadas por D-50. El PDF firmado lo genera el frontend y se sube con `POST /api/confirmaciones/:id/pdf-firmado`.

---

## 0. Implementación: qué se hizo y en qué difiere del plan

Hecho el 2026-11-07. Migración `Backend/prisma/migrations/20261107000003_confirmacion_pedido/` (probada con datos reales en una base desechable: pasan a `CONFIRMACION` los documentos firmados, con firma alguna vez o con pagos; los demás quedan `PROFORMA`; los candados de protección quedan reactivados). Código en `Backend/src/modules/1-nucleo-comercial/comercial/` (`confirmacion.controller.ts`, `confirmacion.service.ts`, `documento-confirmacion.ts`, `documento-confirmacion.service.ts`, `reemision-confirmacion.ts` y la generalización de `proforma.service.ts`) y `entrega/entrega.service.ts`.

Diferencias respecto del plan:

- **Funciones SQL:** solo cambiaron cuatro (`sipes_validar_ciclo_proforma`, `sipes_validar_transicion_pedido`, `sipes_validar_preparacion_produccion` y `sipes_validar_pago`). Las demás no necesitaron cambio por tipo, porque un documento `FIRMADA` solo puede ser una confirmación (CHECK `proforma_solo_confirmacion_se_firma`). Los candados leen `adelantoExigido` en lugar de `montoAdelantoRequerido`.
- **Proforma:** `POST /api/proformas/:id/enviar` se mantiene (la proforma opcional pasa de `GENERADA` a `ENVIADA`); `POST /api/proformas/:id/firmar` responde 409 y quedó marcada como obsoleta.
- **Snapshot de Comercial:** no se añadió `tipoDocumento`; conserva la clave `proforma` sin cambios.
- **Versiones:** el número de versión es único por pedido y compartido entre confirmaciones y proformas.
- **Rechazar:** una confirmación se rechaza desde `GENERADA` o `ENVIADA`; una proforma, desde `ENVIADA`.
- **Resumen comercial:** `GET /api/pedidos/:pedidoId/comercial` trae `confirmacionActiva` (contra la que se registran los pagos) y `proformaActiva` (opcional).
- **Entrega 2 incluida:** arquero de manga corta, banderola de regalo por ancho y los campos `indicacionesCliente` y `banderolaRegaloAnchoCm` del pedido.
- **Diagnóstico de reemisión por entrega:** compara `modalidad`, `persona`, `telefono`, `lugar` (dirección), `provincia` y `distrito` contra el documento congelado.

## 1. Objetivo en una frase

Cambiar el documento que firma el cliente: pasa de ser la **proforma** a ser la **Confirmación de pedido**, y la proforma queda **opcional y sin bloquear nada**. Los candados de pago y avance (adelanto del 50 %, saldo antes de entregar) se mantienen, pero se apoyan en la confirmación firmada.

## 2. Decisiones cerradas

| # | Decisión | Origen |
| --- | --- | --- |
| 1 | La proforma temprana (estimación) la hacen a mano; el sistema no la implementa | Alexander |
| 2 | Tras cerrar Lista y Diseño se generan la **proforma (opcional, solo si el cliente la pide)** y la **Confirmación de pedido (obligatoria)** | Alexander |
| 3 | El documento que firma el cliente es la **confirmación**, no la proforma | Alexander |
| 4 | La firma tiene dos caminos: **subir una captura** o un botón **confirmar**. Los hace Recepción | Alexander y usuario |
| 5 | La firma por botón registra el **nombre y el teléfono del cliente** que aceptó (la vendedora se lo manda, el cliente dice que sí y la vendedora confirma) | Usuario |
| 6 | Solo después de confirmar se paga el **adelanto del 50 %**; si no se paga, no se hace nada del pedido | Alexander y usuario |
| 7 | Modelo de datos: **opción A**, la misma tabla `Proforma` con un campo `tipo` (`PROFORMA` o `CONFIRMACION`) | Usuario |
| 8 | De las 10 proformas de la base de pruebas pasan a `CONFIRMACION` **las 5 firmadas y la reemplazada que tiene un pago (6)**. Las 3 anuladas y la rechazada no se tocan ni se borran | Usuario |
| 9 | Emiten la confirmación **Recepción, Administrador y Despacho** (también editan su borrador); firman o confirman **solo Recepción y Administrador** | Usuario |
| 10 | Una confirmación generada puede **firmarse directamente**, sin pasar por "enviada" | Usuario |
| 11 | Si se reabre Lista o Diseño, la confirmación se **invalida y se emite otra**; lo ya pagado cuenta y **el adelanto ya cubierto se conserva**. La reapertura solo se admite hasta la etapa de diseño (ver 4.1.2) | Usuario |
| 12 | La confirmación **no lleva número propio**: se identifica por el nombre del proyecto y el código del pedido | Ejemplo San José y usuario |
| 13 | El inicial es el **50 %** del total y el saldo el resto; el PDF los muestra | Ejemplo San José |
| 14 | El motor de precios es el mismo de la proforma, con **precios editables por pedido** antes de emitir | Usuario y ejemplo San José |
| 15 | Los **datos de entrega pueden ir vacíos o llenos** al emitir; no se exigen | Usuario |
| 16 | Las **indicaciones del cliente** son un campo nuevo del pedido, editable hasta la firma | Usuario |
| 17 | **Cambio de datos de entrega después de firmar**: llenar un dato que estaba vacío no reemite; cambiar uno que ya estaba lleno **obliga a emitir otra confirmación**, solo mientras el pedido esté hasta la etapa de diseño (`EN_DISENO`, inclusive). Desde la cola de producción el cambio se registra con motivo y no se reemite (ver 6.8) | Usuario |
| 18 | **Arquero de manga corta**: se resuelve por excepción. El recargo de arquero se aplica salvo que la manga efectiva sea `CORTA` | Usuario |
| 19 | **Banderola con otro ancho**: campo opcional en el pedido, máximo 10 m y sin mínimo. Si la banderola de regalo es más larga que 180 cm o más ancha que 100 cm, se paga **completa por su largo** (S/0.20 por cm) | Usuario |
| 20 | **Cinta y banderola sin regalo**: sin tope por ahora | Usuario |
| 21 | La página 4 en blanco del ejemplo fue un error de quienes lo armaron: no lleva nada | Usuario |
| 22 | **Orden del flujo: se mantiene el actual.** Lista y Diseño se cierran **antes** de generar la confirmación, porque la confirmación sale de los cierres congelados. Cerrar no es definitivo: se puede reabrir con un motivo hasta la etapa de diseño | Usuario (sobre la verificación del código) |
| 23 | **Un solo límite de etapa** para reabrir Lista o Diseño y para reemitir por cambio de entrega: hasta `EN_DISENO` inclusive. Desde `COLA_PRODUCCION` ninguna de las dos es posible | Verificado en el código |

## 3. Qué lleva la Confirmación de pedido

Tomado del ejemplo San José. El backend entrega los datos estructurados (igual que `GET /api/proformas/:id/documento`) y el frontend dibuja el PDF.

| Sección del PDF | Contenido | Fuente en el sistema |
| --- | --- | --- |
| Título | `CONFIRMACIÓN PEDIDO - <proyecto>` | `Pedido.nombreProyecto` y `Pedido.codigo` |
| Fecha de entrega | `06 / 10 / 2026` | `Pedido.fechaCompromiso` |
| Cantidad | Texto resumen agrupado, por ejemplo "23 conjuntos completos + 1 conjunto de arquero manga corta + 1 conjunto de arquero + 11 camisetas + 3 camisetas de regalo" | Se genera desde la Lista congelada |
| Precio unitario | Un precio por tipo de producto (conjunto, arquero, camiseta) | Ítems de la confirmación |
| Precio adicional y Envío | Líneas manuales, en blanco si no hay | Ítems manuales |
| Detalles del pedido | Tela, diseño ("según modelo aprobado por WhatsApp"), cuello | Configuración del diseño y tela del pedido |
| Entrega y envío | Lugar, provincia, distrito, persona que recibe, teléfono; **pueden ir vacíos** | `DatosEntrega` si existe |
| Extra: indicaciones del cliente | Texto largo | **Campo nuevo** `Pedido.indicacionesCliente` |
| Extra: observaciones | Texto | `Pedido.observaciones` |
| Resumen de pago | Una línea por tipo de producto, adicionales, **Total, Inicial (50 %) y Saldo** | Cálculo de la confirmación |
| Lista nominal | Una tabla por diseño: talla, nombre, número, prenda, dama o caballero | Lista congelada |
| Firma | Captura del documento firmado, o nombre y teléfono del cliente que aceptó por botón | Ver 6.4 |

Detalles de la lista nominal:
- **Dama o Caballero** sale de `Prenda.genero`: mujer y niña a Dama; hombre y niño a Caballero.
- **Número "-"**: cuando una prenda no lleva número se escribe `-`. Funciona con numeración libre; con numeración única se repetiría y chocaría. Se acepta tal cual.
- **Etiquetas como "(Profesor)" o "(Asesora)"** en la columna Prenda salen de `Prenda.observaciones`, mostradas entre paréntesis. No hay campo nuevo.
- **Arquero**: la columna Prenda dice "CONJUNTO ARQUERO" y, si su manga efectiva es corta, "(Manga corta)".

## 4. Reglas de negocio finales

### 4.1 Flujo completo y etapas del pedido

**Orden decidido: primero se cierran Lista y Diseño, después se genera la confirmación.** La recepcionista o la vendedora firma la confirmación en el sistema cuando el cliente le dice que está de acuerdo.

1. **Cotización a mano** (fuera del sistema).
2. **Armar el pedido** (`BORRADOR`, `EN_CONFIGURACION` y `EN_RECOLECCION`). Recepción crea el pedido, los grupos, los participantes y las prendas. A la vez, Diseño prepara los mockups y el cliente los aprueba por WhatsApp.
3. **Cierre** de Lista y Diseño por Recepción o Administrador, con los mínimos del pedido. El pedido pasa a `EN_REVISION` y los datos quedan congelados.
4. **Generar la confirmación** (obligatoria) desde los cierres vigentes y, si el cliente la pide, la **proforma** (opcional, sin firma).
5. La vendedora **manda la confirmación al cliente**. Cuando el cliente dice que sí, **Recepción o Administrador la firma en el sistema** (botón con nombre y teléfono del cliente, o captura).
6. El cliente paga el **adelanto del 50 %**. Con la confirmación firmada y el adelanto cubierto, el pedido pasa a `EN_DISENO`.
7. **`EN_DISENO`**: Diseño sube los TIF (partes de tela y rib) y Recepción aprueba la preparación. El pedido pasa **automáticamente** a `COLA_PRODUCCION`.
8. **`COLA_PRODUCCION`**: Producción acepta la confección (`EN_PRODUCCION`) y confirma cuando está lista (`LISTO_PARA_ENTREGA`).
9. **Entrega**: Recepción completa los datos de entrega, se cobra el saldo, Despacho entrega (local o Shalom) y el pedido queda `ENTREGADO`. Si el pedido pide regalo, antes se registra qué salió.

#### 4.1.1 Etapas y qué se puede hacer en cada una

Verificado contra `estado-pedido.transitions.ts` y las funciones de la base.

| Etapa | Qué ocurre | Exige para entrar | Reabrir Lista o Diseño | Reemitir por cambio de entrega | Cancelar |
| --- | --- | --- | --- | --- | --- |
| `BORRADOR` y `EN_CONFIGURACION` | Se prepara el pedido | Ninguna | No aplica (no hay cierres) | No aplica | Sí |
| `EN_RECOLECCION` | Se llenan la Lista y los diseños | Ninguna | No aplica | No aplica | Sí |
| `EN_REVISION` | Lista y Diseño cerrados; se genera y se firma la confirmación | Lista y Diseño cerrados | **Sí**; el pedido vuelve a `EN_RECOLECCION` | **Sí** | Sí |
| `EN_DISENO` | Adelanto pagado; preparación de TIF | Confirmación firmada vigente y adelanto exigido | **Sí**; el pedido se queda en `EN_DISENO` | **Sí** | No |
| `COLA_PRODUCCION` | Preparación aprobada, a la espera de Producción | Preparación aprobada vigente, confirmación firmada y adelanto | **No** | **No** (se registra con motivo) | No |
| `EN_PRODUCCION` | Producción confecciona | Producción inició | No | No (con motivo) | No |
| `LISTO_PARA_ENTREGA` | Se cobra el saldo y se entrega; Despacho puede registrar pagos de recojo en local | Producción finalizó | No | No (con motivo) | No |
| `ENTREGADO` y `CANCELADO` | Terminales | Comercial cerrado (100 % pagado), y regalo registrado si lo pide | No | No | No |

Desde `EN_DISENO` la única salida hacia adelante es `COLA_PRODUCCION`: no existe vuelta atrás por estado, solo por reapertura de bloques.

#### 4.1.2 Reapertura: qué hace y hasta cuándo

Verificado en `sipes_reabrir_bloque`.

- **Quién:** Recepción o Administrador, con un **motivo escrito** obligatorio.
- **Cuándo:** con el pedido en cualquier etapa **anterior a `COLA_PRODUCCION`** y el bloque cerrado. Desde `COLA_PRODUCCION` se rechaza ("No se admiten reaperturas desde ..."). Comercial no se reabre.
- **Qué hace:**
  - Las confirmaciones o proformas en `BORRADOR` pasan a `ANULADA`.
  - Las que están `GENERADA`, `ENVIADA` o `FIRMADA` pasan a `REEMPLAZADA`.
  - Las preparaciones (borrador, para revisión, observada y aprobada) pasan a `INVALIDADA`: hay que rehacerlas.
  - El bloque queda abierto con el motivo registrado; si el trabajo de Diseño ya empezó, se exige acuse de recibo de Diseño.
  - Si el pedido estaba en `EN_REVISION`, vuelve a `EN_RECOLECCION`; si estaba en `EN_DISENO`, se queda ahí.
- **Qué no toca:** los pagos. Lo ya pagado cuenta para la confirmación nueva.
- **Después:** se corrige, se cierra de nuevo (nueva versión del bloque), se emite otra confirmación, se firma y se rehace la preparación.

#### 4.1.3 Por qué se mantiene el orden actual

1. **La confirmación debe reflejar datos congelados.** Si se mandara antes de cerrar, alguien podría editar la Lista entre el envío y el cierre, y el cliente confirmaría una lista distinta de la que se congela.
2. **Cerrar no es definitivo.** Hasta la etapa de diseño se puede reabrir con un motivo; si el cliente pide un cambio, se reabre, se corrige, se cierra y se emite otra confirmación.
3. **Cambiar el orden es grande.** Cada documento guarda a qué cierres pertenece, y el precio y la lista nominal salen de esos cierres (`sipes_validar_proforma` exige los cierres vigentes). Habría que rehacer esa dependencia y las funciones que la validan.
4. El cliente ya aprobó el diseño por WhatsApp antes del cierre; el "sí" de la confirmación es sobre precios y lista nominal.

### 4.2 Roles

| Acción | Roles |
| --- | --- |
| Generar, editar el borrador y emitir la confirmación | Recepción, Administrador, Despacho |
| Firmar o confirmar | Recepción, Administrador |
| Generar la proforma opcional | Recepción, Administrador |
| Registrar pagos | Recepción, Administrador (Despacho solo en recojo en local, como hoy) |
| Ver la confirmación | Recepción, Administrador, Despacho |
| Rechazar o anular una confirmación | Recepción, Administrador |

### 4.3 Cobros

Estas reglas, en su mayoría, **ya existen** en el sistema y solo se reubican sobre la confirmación:

- **Adelanto del 50 %.** Sin el adelanto completo, el pedido no pasa a Diseño, ni a la preparación, ni a la cola. Hoy lo exigen `sipes_validar_transicion_pedido` y `sipes_validar_preparacion_produccion`.
- **Recojo en local.** El saldo se puede pagar **antes o en el momento del recojo**. Despacho puede registrar pagos de pedidos `LISTO_PARA_ENTREGA` con modalidad `RECOJO_EN_LOCAL` (regla actual de `sipes_validar_pago`).
- **Envío a provincia.** El pedido **no sale hasta pagar el 100 %**. Hoy `EntregaService.registrarAgencia` exige el bloque Comercial cerrado, y ese bloque se cierra solo cuando lo pagado iguala el total (`sipes_intentar_cierre_comercial`).
- **Entregado.** `ENTREGADO` exige el bloque Comercial cerrado, es decir, el 100 % pagado (en ambas modalidades).

### 4.4 Reemisión por reapertura de Lista o Diseño

Solo es posible hasta la etapa de diseño (4.1.2). Desde `COLA_PRODUCCION` la reapertura se rechaza.

1. La confirmación vigente pasa a `REEMPLAZADA`.
2. Se emite otra con los datos nuevos y el cliente la firma de nuevo.
3. **Lo ya pagado cuenta** (los pagos son del pedido, no de una confirmación concreta).
4. **El adelanto ya cubierto se conserva.** La diferencia que sube el total es saldo y se cobra antes de entregar o en el momento del recojo en local; en envío a provincia, antes de enviar.

Ejemplo: total 600, inicial 300, pagado 300. El total sube a 650. El PDF nuevo muestra inicial 325 y saldo 325, pero como el adelanto anterior ya estaba cubierto, para avanzar solo se exigen 300; los 350 restantes son saldo. Si el adelanto anterior **no** estaba cubierto, se exige el 50 % del total nuevo.

Restricción existente que se mantiene: una confirmación no puede activarse con un total menor a lo ya pagado (`sipes_validar_proforma`). Si un cambio baja el total por debajo de lo pagado, primero hay que anular el pago correspondiente.

### 4.5 Lo que no cambia

- Mínimos del pedido, regalo (`D-47`, `D-48`), corte por grupo (`D-46`), entrega del regalo y su bloqueo.
- Preparación por partes TIF, cola, producción y entrega.
- Pagos append-only con anulación por contrapartida.

## 5. Estado actual: de qué depende hoy la proforma

Inventario hecho el 2026-11-07 sobre `Backend/prisma/01_constraints.sql` y `Backend/src`.

### 5.1 Funciones SQL que mencionan la proforma

| Función | Qué hace con la proforma | Cambio |
| --- | --- | --- |
| `sipes_validar_proforma` | Valida versiones de bloque vigentes, subtotal contra ítems y que el total no sea menor a lo pagado | Aplicar por tipo; permitir confirmación con documento y sin número |
| `sipes_validar_ciclo_proforma` | Transiciones de estado (`BORRADOR` a `GENERADA`, `ENVIADA`, `FIRMADA`...) | Por tipo: la proforma nunca llega a `FIRMADA`; la confirmación puede ir de `GENERADA` a `FIRMADA` |
| `sipes_validar_pago` | El pago exige una proforma `FIRMADA` y no supera el subtotal | Exigir `tipo = 'CONFIRMACION'` y `FIRMADA` |
| `sipes_intentar_cierre_comercial` | Cierra Comercial cuando lo pagado iguala el subtotal de la proforma `FIRMADA` | Usar la confirmación firmada; el snapshot de Comercial añade `tipoDocumento` |
| `sipes_validar_transicion_pedido` | `EN_DISENO` y `COLA_PRODUCCION` exigen proforma firmada y adelanto | Usar la confirmación firmada y `adelantoExigido` (ver 6.1) |
| `sipes_validar_preparacion_produccion` | La preparación exige proforma vigente firmada y adelanto | Igual |
| `sipes_reabrir_bloque` | Marca la proforma firmada como reemplazada al reabrir | Aplicar a la confirmación; la proforma opcional activa también se reemplaza |
| `sipes_proteger_comercial_cerrado` y `sipes_proteger_items_proforma` | Protegen proformas, ítems y pagos cuando Comercial está cerrado | Sin cambio de lógica; revisar que cubran ambos tipos |

### 5.2 Índices y restricciones

- `proforma_unica_activa_por_pedido`: una activa por pedido (`GENERADA`, `ENVIADA`, `FIRMADA`). Pasa a **una activa por pedido y tipo**.
- `proforma_numero_coherente`: hoy exige que `numeroCotizacion` y `documentoCongelado` estén ambos o ninguno. La confirmación tiene documento y no número; hay que permitirlo para el tipo `CONFIRMACION`.
- Restricción de `FIRMADA` con `pdfFirmadoUrl`: la firma por botón no sube archivo; hay que relajarla con el campo `canalFirma` (ver 6.1).
- `montoAdelantoRequerido = ROUND(subtotal * porcentajeAdelanto / 100, 2)`: el monto está **derivado** del porcentaje, por eso el adelanto conservado de 4.4 no puede guardarse fijando el monto; se usa una columna aparte (`adelantoExigido`, ver 6.1).

### 5.3 Código

| Archivo | Papel hoy |
| --- | --- |
| `comercial.controller.ts` (194 líneas) | Rutas de proformas, comercial y pagos |
| `proforma.service.ts` (290) | Ciclo de la proforma |
| `proforma-automatica.service.ts` (48) | Borrador automático desde los cierres |
| `documento-proforma.service.ts` y `documento-proforma.ts` | Datos del documento y congelado |
| `calculo-proforma.ts` (282) y `regalo-proforma.ts` | Motor de precios y regalo |
| `pago.service.ts` (154) | Pagos contra la proforma firmada |
| `entrega.service.ts` | `guardar` (datos de entrega) y `entregarClave`, que exige proforma firmada y saldo cubierto |

## 6. Diseño técnico

### 6.1 Modelo de datos (migración 1)

Sobre `Proforma`:
- `tipo` (enum `TipoDocumentoComercial`: `PROFORMA` o `CONFIRMACION`), obligatorio, sin valor por defecto en el esquema; la migración rellena las filas existentes (ver 6.9).
- `canalFirma` (enum `CanalFirmaConfirmacion`: `CAPTURA` o `BOTON`), opcional; solo aplica a `FIRMADA`.
- `firmadoPorNombre` y `firmadoPorTelefono` (texto, opcionales): el cliente que aceptó. Obligatorios con `BOTON`.
- `adelantoExigido` (decimal): el monto que de verdad se exige para avanzar. Por defecto igual a `montoAdelantoRequerido`; en una reemisión con adelanto ya cubierto vale `LEAST(montoAdelantoRequerido, pagado)`. CHECK: `adelantoExigido > 0 AND adelantoExigido <= montoAdelantoRequerido`. Las funciones de candado leen esta columna.
- CHECK `tipo = 'PROFORMA' IMPLIES estado <> 'FIRMADA'`: una proforma nunca se firma.
- CHECK de firma: `FIRMADA` exige `pdfFirmadoUrl` si el canal es `CAPTURA`, y exige nombre y teléfono si es `BOTON`. Las filas heredadas con firma se marcan `CAPTURA`.
- CHECK de documento: para `PROFORMA` rige la coherencia número y documento actual; para `CONFIRMACION` el documento se exige desde `GENERADA` y el número es nulo.
- Índice único parcial `(pedidoId, tipo)` para estados `GENERADA`, `ENVIADA` y `FIRMADA`.

Sobre `Pedido`:
- `indicacionesCliente` (texto, opcional). Editable hasta que haya una confirmación firmada; se congela dentro del documento al emitir.
- `banderolaRegaloAnchoCm` (entero, opcional). CHECK: solo con `pideRegalo`, mayor que 0 y hasta 1000. Sin mínimo; un ancho de 100 o menos no cobra nada. Entra a la API de crear y editar el pedido, al snapshot de la Lista, al `resumen-produccion.regalo` y a lo esperado de la entrega del regalo.

Sobre la base completa: esquema de Prisma, `01_constraints.sql` y los permisos de `sipes_app` para las columnas nuevas.

### 6.2 Estados

**Confirmación** (`tipo = 'CONFIRMACION'`):
`BORRADOR` → `GENERADA` (se emite con el PDF) → `FIRMADA` (captura o botón). Estados terminales: `REEMPLAZADA`, `ANULADA` y `RECHAZADA`. `ENVIADA` se conserva como estado opcional para no romper filas heredadas, pero el flujo normal no lo usa.

**Proforma** (`tipo = 'PROFORMA'`):
`BORRADOR` → `GENERADA` → `ENVIADA`. Estados terminales: `RECHAZADA`, `ANULADA` y `REEMPLAZADA`. **Nunca `FIRMADA`.** Su número de cotización sigue como hoy.

### 6.3 Pagos

- `Pago.proformaId` sigue siendo la clave; ahora debe apuntar a una fila de tipo `CONFIRMACION` en estado `FIRMADA`. No se renombra la columna en esta tanda, para no tocar el esquema de pagos ni los snapshots ya congelados.
- El tope sigue siendo el subtotal de la confirmación firmada.
- El snapshot del bloque Comercial conserva la clave `proforma` por compatibilidad con los hashes ya generados y añade `tipoDocumento: "CONFIRMACION"`. Los cierres anteriores no se tocan.

### 6.4 Firma

`POST /api/confirmaciones/:id/firmar` acepta dos formas:
- **Captura**: multipart con el campo `archivo` (imagen o PDF, hasta 10 MB). Guarda `pdfFirmadoUrl` y `canalFirma = CAPTURA`. El nombre y el teléfono del cliente son opcionales.
- **Botón**: cuerpo JSON `{ "metodo": "BOTON", "nombre": "...", "telefono": "..." }`. Sin archivo; `canalFirma = BOTON`. El nombre y el teléfono son **obligatorios**; el frontend los precarga del contacto del cliente y la vendedora puede corregirlos.

En ambos casos registra quién la registró y cuándo (`confirmadaPorId`, `confirmadaEn`). Solo Recepción y Administrador. Una confirmación `GENERADA` se firma directamente.

### 6.5 Rutas nuevas

Mismo diseño que la proforma, bajo `/api/confirmaciones`:

| Método | Ruta | Roles | Qué hace |
| --- | --- | --- | --- |
| `GET` | `/api/pedidos/:pedidoId/confirmaciones` | Recepción, Administrador, Despacho | Confirmaciones del pedido, la más reciente primero |
| `POST` | `/api/pedidos/:pedidoId/confirmaciones` | Recepción, Administrador, Despacho | Crea un borrador contra los cierres vigentes |
| `POST` | `/api/pedidos/:pedidoId/confirmaciones/automatica` | Recepción, Administrador, Despacho | Borrador con ítems y precios calculados |
| `GET` | `/api/confirmaciones/:id` | Recepción, Administrador, Despacho | Detalle con ítems |
| `PATCH` | `/api/confirmaciones/:id` | Recepción, Administrador, Despacho | Edita ítems y precios mientras está en `BORRADOR` |
| `GET` | `/api/confirmaciones/:id/documento` | Recepción, Administrador, Despacho | Datos del PDF (vigentes en borrador, congelados al emitir) |
| `POST` | `/api/confirmaciones/:id/emitir` | Recepción, Administrador, Despacho | Adjunta el PDF, congela el documento y deja `GENERADA` |
| `POST` | `/api/confirmaciones/:id/firmar` | Recepción, Administrador | Captura o botón; deja `FIRMADA` |
| `POST` | `/api/confirmaciones/:id/rechazar` | Recepción, Administrador | El cliente no la acepta |
| `POST` | `/api/confirmaciones/:id/anular` | Recepción, Administrador | Anula antes de firmar |
| `GET` | `/api/confirmaciones/:id/pdf` | Recepción, Administrador, Despacho | Enlace temporal del PDF emitido o firmado |

Cambios en rutas existentes:
- `GET /api/pedidos/:pedidoId/comercial`: la respuesta pasa a describir la **confirmación activa** y añade `proformaActiva` opcional. La confirmación activa trae `subtotal`, `porcentajeAdelanto`, `montoAdelantoRequerido` y `adelantoExigido`, junto con `pagado`, `saldo`, `adelantoCompleto` y `comercialCerrado`: son los datos que necesita la pantalla de pagos (ver 7.3).
- `POST /api/pedidos/:pedidoId/pagos`: el pago se registra contra la confirmación firmada.
- Las rutas de `/api/proformas` se conservan para la proforma opcional; `enviar` se mantiene y `firmar` responde 409.
- `PUT /api/pedidos/:pedidoId/entrega`: aplica la regla de 6.8.
- Crear y editar pedido (`POST` y `PATCH /api/pedidos`): campos `indicacionesCliente` y `banderolaRegaloAnchoCm`.

El total pasaría de 179 a unas 190 operaciones; el conteo final sale de la regeneración del `openapi.json`.

### 6.6 Documento de la confirmación

`GET /api/confirmaciones/:id/documento` devuelve un objeto con: `encabezado` (título, empresa, fecha de entrega), `cantidad` (texto resumen y detalle por producto), `precios` (líneas, adicionales, total, inicial, saldo), `detalles` (tela, diseño, cuello y corte), `entrega` (lugar, provincia, distrito, persona, teléfono; todos opcionales), `indicacionesCliente`, `observaciones` `listaNominal` (un bloque por diseño con sus filas) y `grupos` (un bloque por grupo con su corte, su diseño con la versión aprobada para pedir la imagen y sus filas; añadido el 2026-11-10). Todos los importes con dos decimales y las fechas en ISO. Al emitir, el objeto se congela en `documentoCongelado`. Emitir **no exige** que los datos de entrega estén llenos.

### 6.7 Cálculo de precios

Se reutiliza `calculo-proforma.ts` sin duplicarlo: el borrador automático de la confirmación llama al mismo motor. Cambios de esta tanda:
- **Arquero de manga corta**: el recargo `ARQUERO_*` se aplica salvo que la manga efectiva de la prenda sea `CORTA`. La manga efectiva sale de la excepción de la prenda y, si no hay, de la configuración del diseño. Si la manga no está configurada, se aplica el recargo como hoy.
- **Banderola de regalo**: `regalo-proforma.ts` cobra la banderola completa, a S/0.20 por cm de largo, cuando el largo supera 180 cm **o** el ancho supera 100 cm. Descripción del ítem: "Banderola de 4 m x 2 m". Ejemplos: 180 × 100 gratis; 180 × 200 son S/36; 250 × 100 son S/50; 400 × 200 son S/80.
- **Banderola sin regalo**: sigue como ítem manual, S/0.20 por cm de largo; el ancho va en la descripción.

### 6.8 Reemisión por cambio de datos de entrega

Aplica a `PUT /api/pedidos/:pedidoId/entrega` cuando existe una confirmación `FIRMADA` vigente.

- **Campos que cuentan:** persona que recibe (`nombreCompleto`), teléfono (`celular`), lugar (`direccion`), `provincia`, `distrito` y `modalidad`. No cuentan la guía, el costo de envío, la agencia, el código de recojo ni el DNI.
- **Qué cuenta como cambio:** el campo ya tenía valor en el documento congelado y el valor nuevo es distinto. **Llenar un campo que estaba vacío no reemite.**
- **Hasta qué etapa:** la misma que la reapertura (4.1.2): `EN_REVISION` y `EN_DISENO`. Desde `COLA_PRODUCCION` (y en `EN_PRODUCCION` y `LISTO_PARA_ENTREGA`) el cambio se guarda con su motivo y no se reemite.
- **Efecto:** el cambio se guarda; la confirmación vigente pasa a `REEMPLAZADA`; el pedido conserva su etapa pero **no puede avanzar** (a la cola ni a aprobar la preparación) hasta emitir y firmar otra, porque ambos pasos exigen una confirmación firmada vigente. La preparación de TIF que ya estuviera en curso **no se invalida** (no se reabre ningún bloque). Los pagos cuentan y el adelanto cubierto se conserva (4.4). El motivo del cambio es obligatorio.
- **Si la confirmación aún no está firmada** (`GENERADA`), el cambio no reemplaza nada: basta emitir de nuevo.
- La nueva confirmación usa los mismos cierres vigentes de Lista y Diseño; no se reabre ningún bloque.

### 6.9 Migración de datos de las proformas existentes

- En la base de pruebas pasan a `CONFIRMACION` las 5 firmadas y la reemplazada que tiene un pago (6). Las 3 anuladas y la rechazada (4, sin pagos) quedan como `PROFORMA` y no se borran.
- Tres de esos pedidos ya están entregados y los candados de protección impiden modificarlos. La migración desactiva esos candados de forma temporal y los reactiva, como ya se hizo con la limpieza de preparaciones antiguas, y deja verificado que ambos quedaron activos.
- Se prueba primero con datos reales en una base desechable.
- La base oficial empieza sin proformas: no hay nada que migrar.

## 7. Entregas

### Entrega 1: núcleo (backend)

Se hace junta, porque los candados y los pagos deben moverse a la vez.

| Paso | Qué | Archivos principales |
| --- | --- | --- |
| 1 | Migración `confirmacion_pedido`: enums, campos, CHECK, índice, columnas de `Pedido`; relleno de las 6 filas; funciones SQL reescritas según 5.1 | `prisma/migrations/<fecha>_confirmacion_pedido/`, `01_constraints.sql`, `schema.prisma` |
| 2 | Servicio: generalizar `proforma.service.ts` por tipo, sin duplicar | `comercial/proforma.service.ts`, nuevo `confirmacion.service.ts` solo para lo propio (firma, documento, reemisión) |
| 3 | Rutas `/api/confirmaciones` y ajuste de `comercial` y `pagos` | un `confirmacion.controller.ts` nuevo, para que `comercial.controller.ts` no crezca |
| 4 | Documento de la confirmación | `documento-confirmacion.ts` y su servicio |
| 5 | Pagos y clave de recojo contra la confirmación firmada | `pago.service.ts`, `entrega.service.ts` |
| 6 | Reemisión por cambio de entrega y adelanto conservado | `entrega.service.ts`, `confirmacion.service.ts` |
| 7 | Campos del pedido: `indicacionesCliente` y `banderolaRegaloAnchoCm` (API, snapshot de la Lista, resumen y entrega del regalo) | `pedidos/`, `contenido-snapshots.service.ts`, `resumen-regalo.ts`, `regalo-proforma.ts` |
| 8 | Pruebas, contrato y matriz de roles | Ver sección 8 |
| 9 | Documentos y mensaje al frontend | Ver sección 9 |

### Entrega 2: pequeña

| Paso | Qué |
| --- | --- |
| 1 | Recargo de arquero según la manga efectiva |
| 2 | Cobro de la banderola de regalo por ancho |
| 3 | Ajustes que salgan de las pruebas conjuntas con el frontend |

### 7.3 Qué corresponde a backend y qué a frontend

**Punto de partida sobre los pagos.** El backend ya ofrece todo lo necesario para registrar el adelanto: `POST /api/pedidos/:pedidoId/pagos` recibe el **monto** pagado (no un porcentaje), el medio, el número de operación, la fecha, notas y un comprobante opcional, y se pueden registrar varios pagos que se suman. El porcentaje exigido vive en el documento (`porcentajeAdelanto`) y el backend nunca guarda ni devuelve un "porcentaje pagado": el frontend lo calcula con `(pagado + monto) / subtotal * 100`. Es posible que el frontend no tenga todavía una pantalla para registrar pagos; esa pantalla se incluye en su parte, y debe existir antes del flujo nuevo.

#### Backend (este repositorio)

| Área | Trabajo |
| --- | --- |
| Base de datos | Migración `confirmacion_pedido` (tipo, firma, `adelantoExigido`, campos del pedido, índice, relleno de las 6 filas) y reescritura de las funciones de candado (5.1) |
| Confirmación | Rutas `/api/confirmaciones` (6.5), emisión, firma por captura o botón con nombre y teléfono, documento con la lista nominal y reglas de rol |
| Reemisión | Adelanto conservado, reapertura de Lista y Diseño sobre la confirmación y reemisión por cambio de entrega hasta `EN_DISENO` (4.1.2 y 6.8) |
| Pagos | Registrar el pago contra la confirmación firmada y devolver en `comercial` los datos de la pantalla de pagos (6.5) |
| Pedido | `indicacionesCliente` y `banderolaRegaloAnchoCm` en la API, el snapshot de la Lista, el resumen y la entrega del regalo |
| Precios | Banderola de regalo por ancho y arquero de manga corta (6.7) |
| Contrato y documentos | `openapi.json`, `ejemplos.json`, guía, matriz de roles, reglas, `DECISIONES.md` (D-49), `formato_snapshots.md` |
| Pruebas | Unitarias, integración con el recorrido de Juan, SQL directo, contrato y roles (sección 8) |
| Comunicación | Mensaje detallado al frontend con campos, rutas, errores y pruebas de aceptación |
| Despliegue | Migración antes que el backend, en la base de pruebas con orden del usuario y después en la oficial |

#### Frontend (repositorio aparte)

| Área | Trabajo |
| --- | --- |
| **Pantalla de pagos** | Botón "Registrar pago" (Recepción y Administrador; Despacho solo en recojo en local). Modal con monto, medio, número de operación, fecha, notas y comprobante. Muestra **en vivo el porcentaje que quedaría pagado** y el adelanto exigido, por ejemplo "60 %, el adelanto mínimo es 50 %, cubierto". Lista de pagos con su comprobante y la anulación con motivo. Se recarga el resumen tras guardar |
| Pantalla de confirmación | Crear el borrador automático, editar precios e ítems (adicionales y envío), editar las indicaciones del cliente, ver los datos del documento, **dibujar el PDF** con el diseño de San José (ficha, resumen de pago y una tabla por diseño) y subirlo al emitir |
| Firma | Botón "Confirmar" con el nombre y el teléfono del cliente precargados del contacto y editables, y subida de la captura. Solo Recepción y Administrador; Despacho no ve esos botones |
| Proforma | Pasa a ser una opción secundaria y opcional. Se quitan "enviar" y "firmar" de la proforma y nada del avance del pedido depende de ella |
| Bloqueos y etapas | Mostrar la etapa del pedido, el adelanto pendiente que impide avanzar y los límites de reapertura y reemisión (hasta `EN_DISENO`; desde la cola de producción ya no) |
| Datos de entrega | Pueden quedar vacíos al emitir. Avisar que cambiar un dato ya firmado, antes de la cola de producción, emite otra confirmación y exige firmarla de nuevo |
| Campos nuevos del pedido | Indicaciones del cliente y ancho de la banderola de regalo |
| Ya comunicado antes | Corte por grupo, avance contando solo prendas de venta, etiqueta "Regalo", resumen y aviso del regalo, y registro de la entrega del regalo |

#### En conjunto

- **Orden de trabajo:** primero backend (migración, rutas y contrato), después el frontend con el `openapi.json` nuevo. Ningún lado puede cerrar su parte sin el otro.
- **Pruebas conjuntas** cuando el backend de pruebas esté desplegado: el recorrido de Juan de punta a punta, con las dos formas de firma, el pago del adelanto en varias partes, la reemisión por reapertura y por cambio de entrega, el envío a provincia con el 100 % y el recojo en local con el saldo al momento.
- **Antes de empezar**, el backend de pruebas debe desplegarse con el trabajo ya hecho (corte por grupo, mínimos y regalo), para no mezclar dos cambios grandes en la misma prueba conjunta.

## 8. Pruebas

### 8.1 Unitarias (Jest)

- Confirmación: crear, editar, emitir, firmar por captura y por botón (nombre y teléfono obligatorios), rechazar, anular; roles de emisión y de firma; Despacho edita el borrador pero no firma.
- Una proforma no se puede firmar ni enviar (409).
- Documento: cada sección del ejemplo San José (cantidad agrupada, dama o caballero, entrega vacía, etiquetas de la columna Prenda).
- Adelanto conservado en reemisión (caso 600 a 650).
- Reemisión por cambio de entrega: llenar un vacío no reemite; cambiar un valor firmado reemite; en producción no reemite.
- Arquero de manga corta sin recargo, y con recargo cuando la manga no está configurada.
- Banderola de regalo: 180 × 100 gratis, 180 × 200 son S/36, 400 × 200 son S/80.

### 8.2 Integración (PostgreSQL desechable)

Recorrido de Juan, de punta a punta, con las dos rutas de firma:
1. Pedido con 10 conjuntos, 1 arquero y 3 camisetas; cierre de Lista y Diseño; confirmación automática con total 600, inicial 300 y saldo 300; emisión con datos de entrega vacíos.
2. Sin firma, un pago responde 409.
3. Firmada por captura; con 200 pagados no pasa a Diseño; con 300 sí.
4. Reapertura de Lista: la confirmación queda `REEMPLAZADA`; la nueva se firma y lo pagado cuenta; el adelanto conservado permite avanzar.
5. Cambio de distrito ya firmado en `EN_REVISION` o `EN_DISENO`: la confirmación pasa a `REEMPLAZADA` y el pedido no avanza hasta firmar otra; la preparación en curso no se invalida.
6. Preparación, cola, producción y entrega local con saldo pagado al recojo por Despacho.
7. Entrega a provincia: no sale con menos del 100 %.
8. Pedido que pide regalo: no se entrega sin registrar el regalo.
9. La proforma opcional no bloquea ninguna transición.
10. Desde `COLA_PRODUCCION`: la reapertura de Lista o Diseño sigue rechazada (regla existente) y un cambio de datos de entrega firmados se guarda con motivo sin reemitir.
11. Reapertura desde `EN_DISENO`: la confirmación pasa a `REEMPLAZADA`, la preparación a `INVALIDADA`, el pedido se queda en `EN_DISENO` y los pagos siguen.

La prueba de la base de datos incluye intentos directos por SQL que deben ser rechazados: pago sin confirmación firmada, firmar una proforma, dos confirmaciones activas, firma por botón sin nombre ni teléfono.

### 8.3 Migración

Verificación con datos reales en una base desechable: las 6 filas pasan a `CONFIRMACION`, las 4 restantes se quedan como `PROFORMA`, los candados de protección vuelven a quedar activos y los pedidos en curso siguen pasando sus transiciones.

### 8.4 Contrato y roles

- Regenerar `openapi.json` y `ejemplos.json` con el recorrido completo.
- Verificador de contrato en 0 diferencias.
- Matriz de roles regenerada y revisada (las rutas nuevas con sus roles).

## 9. Documentación y comunicación

- `DECISIONES.md`: una decisión nueva (D-49) que reemplaza las partes de D-37, D-38 y D-39 sobre la proforma como documento firmado.
- `REGLAS_NEGOCIO.md`, `ESTADO_PROYECTO.md`, `MAPA_BASE_DATOS.md` (tipo, firma, `adelantoExigido` y campos del pedido) y `MAPA_MODULOS.md`.
- `Z_Nuevo/formato_snapshots.md`: el ancho de la banderola en el snapshot de la Lista y la clave `tipoDocumento` en el de Comercial.
- `GUIA_BACKEND_PARA_FRONTEND.md` con las rutas nuevas y el cambio de `comercial`.
- `PROFORMA_DOCUMENTO_FRONTEND.md`: se actualiza para decir que la proforma es opcional y no se firma, y se crea el equivalente para la confirmación.
- `REGLAS_PEDIDO_MINIMOS_REGALO_MANGAS.md`: la banderola por ancho y el arquero de manga corta.
- `PENDIENTES.md`: cerrar lo que se resuelva y mantener lo abierto.
- Mensaje al frontend con: qué copiar, las pantallas nuevas (confirmación, firma por captura o botón con nombre y teléfono, pago del inicial, aviso de reemisión por cambio de entrega, con los límites de etapa de 4.1.1), qué se quita (la firma de la proforma), qué no tocar y las pruebas de aceptación.

## 10. Orden de aplicación en las bases

1. Revisar en solo lectura las proformas existentes (diez en la base de pruebas) antes de aplicar.
2. Aplicar la migración en una base desechable local con datos de prueba y verificar el relleno.
3. **Solo con orden explícita del usuario**: aplicar en la base de pruebas de Supabase y verificar (tipo, restricciones, funciones, candados reactivados, pedidos en curso).
4. Desplegar el backend de pruebas; el frontend prueba de punta a punta.
5. Base oficial: la migración se aplica **antes** que el backend; empieza sin proformas, así que no hay datos que migrar.

## 11. Dudas

No queda ninguna duda de negocio abierta. Lo pendiente son temas ajenos a este plan:

| Tema | Estado |
| --- | --- |
| Productos faltantes del catálogo (réplica, buzo, chaleco, básquet y vóley) y si alguno es recargo | Pendiente del dueño; se cargan en el catálogo cuando los defina |
| Plazo "7 días hábiles" | Decidido; en la base de pruebas; la oficial lo recibe con `configuracion-empresa.sql` |
| Cambiar el corte con una preparación aprobada | Pendiente de confirmación de producción; hoy no la invalida |

## 12. Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Los candados de la base cambian de qué depende el avance del pedido | Probar con SQL directo y con el recorrido completo; migración en base desechable primero |
| Pedidos en curso en la base de pruebas | Las 6 filas pasan a `CONFIRMACION` conservando su estado; nada se borra; verificación posterior de cada pedido |
| Los candados de protección impiden modificar las filas de pedidos ya entregados | La migración los desactiva un instante y los reactiva; se verifica el estado final |
| El frontend hoy usa la proforma como documento firmado | Mensaje detallado y periodo de convivencia: las rutas de proforma se mantienen; solo cambia su firma |
| Cierres de Comercial ya congelados con la clave `proforma` | La clave se conserva en los snapshots nuevos y se añade `tipoDocumento`; los anteriores no se tocan |
| El monto del adelanto está derivado del porcentaje | Se usa la columna `adelantoExigido` y no se toca la fórmula existente |
| Reemisión por cambio de entrega complica al frontend | Avisar en el mensaje; el backend responde con el motivo y deja el pedido sin avanzar hasta firmar otra |
| El negocio dice "antes de producción" pero la regla real corta en `COLA_PRODUCCION`, que llega sola al aprobar la preparación | Se documenta en 4.1.1; el frontend debe mostrar la etapa y avisar que desde la cola ya no se reabre ni se reemite |
| Reabrir desde `EN_DISENO` invalida la preparación de TIF ya subida | Avisar al usuario antes de confirmar la reapertura; es la regla existente |
| Archivos que pasen de 1000 líneas | Servicios y controlador nuevos en archivos aparte; `comercial.controller.ts` no crece |

## 13. Fuera de alcance

- Proforma temprana o estimación dentro del sistema.
- Cambio de nombre de la tabla `Proforma` o de la columna `Pago.proformaId`.
- Firma electrónica con validez legal: solo captura o botón con nombre y teléfono.
- Generación del PDF en el backend: lo sigue dibujando el frontend.
- Tope de cintas y banderolas sin regalo.
- Catálogo de réplica, buzo, chaleco, básquet y vóley.
