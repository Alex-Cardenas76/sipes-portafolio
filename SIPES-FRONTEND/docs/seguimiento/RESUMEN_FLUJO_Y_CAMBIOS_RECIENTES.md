# SIPES / SubliteX - Flujo del pedido y cambios recientes del frontend

Documento para una persona o IA externa que no conoce el proyecto. Explica el flujo de negocio, qué se implementó, por qué, cómo se decidió y qué queda pendiente. Complementa a `RESUMEN_CAMBIOS_2026-11-05_a_2026-11-07.md`, que cubre la base técnica (proforma en PDF, selector propio, limpieza de código, etc.).

---

## 1. Contexto

- **Qué es:** SIPES es la aplicación interna de SubliteX, un negocio peruano de camisetas deportivas personalizadas. Cubre el ciclo de un **pedido**: cliente, lista de participantes y prendas, diseños, confirmación y pagos, preparación de archivos de impresión, producción y entrega. Moneda: soles (S/).
- **Equipos:** el frontend (este repositorio) y el backend (otro equipo, NestJS + Prisma sobre Postgres en Supabase) trabajan por separado. Una persona hace de puente y pega los mensajes del backend. El frontend **nunca modifica el backend ni la base oficial**. Solo se escribe en la base de **pruebas**, y únicamente cuando la persona usuaria lo pide de forma explícita.
- **Stack del frontend:** Next.js 16 (Turbopack), React 19, TypeScript, CSS Modules (las clases de Tailwind no se generan en este proyecto), `lucide-react`, Zod y `@react-pdf/renderer` para los PDF. Los tipos de la API se generan con `npm run api:tipos` desde `docs/api/openapi.json`.
- **Cómo se trabaja:** primero se presentan opciones de diseño con una recomendación, y solo se implementa la que la persona elige. "Ordenar" una pantalla significa reacomodar, nunca borrar información. Nada de datos inventados. Explicaciones simples, en español con tildes.
- **Reglas de código:** ningún archivo de código supera las 1000 líneas (si pasa, se crea otro archivo), sin emojis, sin comentarios innecesarios, sin código muerto. Se verifica con `npx tsc --noEmit --noUnusedLocals` y `npx eslint src`. No se corre `next build` con el servidor de desarrollo abierto.
- **Metodología observada:** un híbrido. Base de cascada ligera (contrato de la API cerrado antes de construir, documentos y decisiones escritas, pruebas de aceptación al desplegar) con hábitos ágiles (cambios pequeños y frecuentes, requisitos que cambian con el uso, la persona usuaria como dueña del producto). No hay sprints formales ni pruebas automáticas.

---

## 2. El flujo del pedido (decidido por el negocio)

1. **Estimación inicial:** la proforma temprana la hacen los vendedores a mano (por WhatsApp). El sistema no la implementa.
2. **Recolección:** si el cliente acepta la estimación, Recepción crea los **grupos** y registra **participantes y prendas**. En paralelo se crean los **diseños** (mockups). El cliente aprueba los diseños por WhatsApp.
3. **Cierre:** se cierran los bloques de Lista y de Diseño para que no se modifiquen datos. El pedido pasa a revisión.
4. **Confirmación de pedido:** con los datos congelados se genera la **Confirmación de pedido**, que es el documento que **firma el cliente**. Es obligatoria. La firma se registra con un botón (nombre y teléfono del cliente que aceptó) o subiendo una captura. La **proforma** pasa a ser opcional: solo si el cliente la pide.
5. **Adelanto:** el cliente paga el 50 % como adelanto. Los pagos se registran contra la confirmación firmada. Con el adelanto cubierto el pedido avanza a diseño técnico.
6. **Preparación:** los diseñadores preparan los archivos TIF, suben las medidas de las partes (tela y rib) y esperan la aprobación de Recepción.
7. **Producción:** al aprobarse, el pedido pasa solo a la cola de producción. Producción acepta la confección y confirma cuándo está listo.
8. **Entrega:** Recepción llena los datos de entrega y espera el pago del saldo si falta. Despacho entrega en local o por agencia (Shalom).

Estados del pedido en el sistema: Borrador, Configuración, Recolección, Revisión, Diseño, En cola, Producción, En entrega y Entregado.

---

## 3. Cambios implementados y por qué

### 3.1 Corte por grupo (antes estaba en el diseño)

- **Por qué:** el corte (Recto, Entallado, Princesa) depende de quién usa la prenda. Un grupo de varones puede ser recto y uno de damas entallado con el mismo diseño. Antes obligaba a duplicar el diseño o a crear excepciones prenda por prenda.
- **Qué se decidió:** el corte se elige en el **grupo** y es **obligatorio**. Un grupo no se crea sin corte. Las excepciones por prenda se mantienen. La configuración del diseño ya no acepta el corte (el backend lo rechaza o lo ignora).
- **Prioridad del valor efectivo de una prenda:** excepción de prenda, corte del grupo, diseño.
- **Qué hizo el backend:** migración en la base de pruebas (los 26 grupos existentes quedaron en Recto: 4 copiados del diseño y 22 por defecto), campos `corteValorId` y `corte` en el grupo, y alerta `GRUPO_SIN_CORTE` en el diagnóstico de cierre.
- **Qué hizo el frontend:** selector de corte obligatorio en Nuevo y Editar grupo (ahora tres botones de un clic), etiqueta "Corte X" en el encabezado del grupo, origen "Corte del grupo" en la tabla de valores efectivos, y el corte oculto en la configuración del diseño. Se usó una bandera temporal que se eliminó al llegar el contrato real.

### 3.2 Regalo y entrega del regalo

- **Reglas del negocio (decide el backend, el frontend solo muestra):** el regalo es un paquete: camiseta de regalo (una por docena de camisetas sueltas, shorts y faldas), cinta de capitán y banderola. La camiseta de regalo se registra como una prenda normal con tipo "Regalo" (internamente `OBSEQUIO`), con nombre, número, talla y diseño.
- **Lista:** el avance "X de Y contratadas" cuenta **solo prendas de venta** (`tipoPrenda === "VENTA"`), no `grupo.conteo.prendas`, porque ese conteo incluye regalos y muestras. Las prendas de regalo se etiquetan "Regalo".
- **Diagnóstico de cierre:** muestra `avisos` (por ahora `REGALO_PENDIENTE`) como franja amarilla que **no bloquea** el cierre.
- **Datos del pedido:** la tarjeta "Regalo" muestra prendas que suman, camisetas registradas frente a las que corresponden, y las medidas de la banderola.
- **Entrega:** tarjeta "Regalo" con camisetas, cinta y banderola entregadas y observaciones (obligatorias si no salió nada). Mientras falte registrarlo, el botón de confirmar la entrega queda deshabilitado con su motivo. El backend responde 409 si se intenta entregar sin ese registro.

### 3.3 Confirmación de pedido, proforma opcional y pagos

- **Por qué:** el documento que firma el cliente es la Confirmación, no la proforma. El adelanto, los pagos y el avance se apoyan en la confirmación firmada.
- **Pantalla "Cotización y pagos":** tres pestañas, Confirmación (principal), Pagos y Proformas (opcional).
- **Confirmación:** crear borrador automático, editar ítems y precios, ver el documento, emitir con un PDF que dibuja el navegador (sin número de cotización), firmar por botón o por captura, rechazar, anular y descargar el PDF y la captura. Nombre y teléfono del botón de firma se precargan del contacto del cliente, para no pedírselos de nuevo.
- **Estados:** Borrador, Generada, Firmada y los terminales Reemplazada, Anulada y Rechazada. Hay una sola confirmación activa por pedido.
- **Reabrir y reemplazar:** si se reabre Lista o Diseño, o si cambia un dato de entrega ya firmado, la confirmación se reemplaza: hay que emitir otra y firmarla de nuevo. Lo ya pagado cuenta. El adelanto ya cubierto se conserva y la diferencia pasa a ser saldo.
- **Pagos:** la pantalla de pagos se adaptó. Ahora registra contra la confirmación firmada, muestra el adelanto exigido y calcula en vivo el porcentaje pagado sobre el total. El modal usa botones para el medio de pago, fecha en "Ahora" con opción de cambiarla, y oculta el número de operación en efectivo.
- **Proforma:** se quitó la firma (`POST /api/proformas/:id/firmar` responde 409). Los textos y bloqueos que decían "proforma firmada" ahora dependen de `confirmacionActiva`.
- **Roles:** Administrador y Recepción hacen todo. **Despacho** crea, edita y emite, pero no firma, rechaza ni anula, y solo ve la pestaña de confirmación. Diseño y Operario no acceden.
- **Pedido:** campos nuevos `indicacionesCliente` (se bloquean al firmar) y `banderolaRegaloAnchoCm`. Entrega avisa que cambiar un dato ya firmado reemplaza la confirmación.
- **PDF de confirmación:** estructura según el contrato (título, datos del pedido, detalles, entrega y envío, resumen de pago, indicaciones, lista nominal por diseño con columnas dama y caballero) y una línea final "Conforme del cliente". Sin pie con teléfono e Instagram porque el documento no trae esos datos. Falta contrastarlo con el modelo en papel.
- **La firma con botón no dibuja nada en el PDF:** solo deja constancia en el sistema de quién aceptó, cuándo y por qué canal. Para una firma visible se sube una captura.

### 3.4 Datos de la empresa

- Pantalla `/administracion/empresa` (solo Administrador) con tarjetas "Datos legales y cuenta bancaria", "Contacto del documento", "Servicio y plazos" e "IGV". Avisa los campos faltantes y muestra la última modificación.
- **Por qué:** los documentos imprimen estos datos y, sin ellos, emitir da error 409. El plazo de entrega acordado es "7 días hábiles".

### 3.5 Nesting (distribuciones de impresión)

- Se rediseñaron las pantallas de nuevo nesting y de detalle (resumen en tarjetas, vista previa, largo real, agregar partes aprobadas, lista de partes y consumo por pedido) con el mismo estilo de la lista. Antes usaban clases de Tailwind que no se generan.

### 3.6 Mejoras de interfaz recientes (a pedido, con opciones elegidas)

- **Editar grupo:** nombre junto a cantidad, producto junto a numeración (candado si no se puede cambiar), corte con botones, y "Información adicional" plegable que se abre sola si tiene datos.
- **Lista de prendas:** mensaje visible cuando "Asignar diseño" no aplica; botón "Crear prendas para todos" (una prenda por participante sin prenda, con diseño opcional, sin talla ni número); y **edición rápida** de talla y número directamente en la tabla de prendas.
- **Barra superior del pedido:** fondo sólido para que no se mezcle con el contenido.
- **Confirmación:** botón de crear a la derecha del título; detalle con tarjetas de resumen arriba.
- **Entrega:** columna izquierda con datos y despacho, derecha con regalo y seguimiento; campos vacíos como "No registrado"; el motivo del cambio solo aparece si se edita algo ya guardado; los mensajes de éxito desaparecen solos.
- **Producción:** las distribuciones vacías se muestran en una línea.
- **Resumen del pedido:** en "En entrega" y "Entregado" se muestra un resumen real (modalidad, persona autorizada, regalo, pago y saldo, fecha de entrega).
- **Datos del pedido:** se muestra el vendedor externo, y los campos de fecha heredan la letra del resto de campos.

### 3.7 Datos de prueba

- A pedido explícito se insertaron directamente en la base de **pruebas** 12 prendas (una por participante, todas camisetas de venta, con tallas variadas y sin diseño) para el pedido SUB-000022, identificadas como `seed22r1` a `seed22r12`. Al ser inserciones directas, no hay filas en el registro de cambios.

---

## 4. Permisos por rol (resumen)

| Acción | Administrador | Recepción | Despacho | Diseño | Operario |
| --- | --- | --- | --- | --- | --- |
| Ver y editar confirmación, emitirla | Sí | Sí | Sí | No | No |
| Firmar, rechazar o anular confirmación | Sí | Sí | No | No | No |
| Pagos y proformas | Sí | Sí | Solo cobro en recojo local | No | No |
| Datos de la empresa | Sí | No | No | No | No |
| Registrar entrega del regalo | Sí | Sí | Sí | No | No |
| Confirmar entrega por recojo en local | No | No | Sí | No | No |
| Confirmar entrega por envío | Sí | Sí | No | No | No |
| Iniciar y finalizar producción | No | No | No | No | Sí |

---

## 5. Decisiones y trampas técnicas que conviene recordar

- **El backend es la única fuente de verdad** de precios, mínimos, docenas del regalo, adelantos y reglas de estado. El frontend no los recalcula; muestra los textos y los errores que devuelve, tal cual.
- **`grupo.conteo.prendas` cuenta regalos y muestras**, así que el avance contra la cantidad contratada se calcula recorriendo las prendas de venta.
- **El PDF lo genera el navegador** y se sube al emitir (campo `pdf`). Los logos deben ser PNG sin transparencia y las fuentes (`.woff`) deben estar excluidas del proxy de sesión. La política de seguridad (CSP) permite `blob:` para la vista previa.
- **Archivos de la API:** `POST /api/proformas/:id/firmar` ya no existe. El PDF de una confirmación se descarga con `GET /api/confirmaciones/:id/pdf` (con `?firmada=true` para la captura de la firma).
- **`confirmacionActiva` y `proformaActiva` pueden venir en `null`** en el resumen comercial.
- **Selector propio** (`components/ui/Select`): reemplaza a los `<select>` nativos. La regla global `font: inherit` de los controles obliga a fijar el tamaño de letra con especificidad normal.
- **Las pruebas de punta a punta dependen del despliegue del backend de pruebas.** Hasta entonces solo se verifica que compile y pase el análisis de código.

---

## 6. Pendientes

1. Pruebas de aceptación de corte por grupo, regalo y confirmación de pedido cuando el backend avise del despliegue.
2. Comparar el PDF de confirmación con el modelo y ajustar el diseño.
3. Productos del catálogo sin cargar (réplica, buzo, chaleco, básquet, vóley): son datos que carga el backend, y el frontend los muestra solos. Si el dueño decide que alguno sea recargo, habrá que revisar su presentación.
4. Decidir cómo y cuándo pedir los datos de entrega: la recomendación es precargarlos desde el contacto y avisar antes de emitir la confirmación para evitar reemplazos tardíos.
5. Confirmar con producción qué pasa al cambiar el corte con una preparación ya aprobada (el backend indica que la preparación guarda sus propias partes).
6. Revisar visualmente en el navegador las pantallas rediseñadas.

---

## 7. Cómo verificar el estado

```bash
npx tsc --noEmit --noUnusedLocals
npx eslint src
npm run dev
```

Pantallas útiles para revisar: lista de prendas del pedido, "Cotización y pagos" (pestañas Confirmación, Pagos y Proformas), el detalle de una confirmación con su vista previa, Entrega (con un usuario Despacho y con Administración), Producción, Resumen del pedido, `/administracion/empresa` y `/taller/nestings`.
