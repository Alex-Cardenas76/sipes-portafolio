# Guía del backend SIPES para el frontend

> **Actualización 2026-11-11 (acuerdo de pedido).** Esta guía describe el contrato hasta el 2026-11-10 y **no se regeneró** con los cambios posteriores. Cambiaron, entre otras cosas: las rutas de costos (nuevas), proformas y confirmaciones (sin ítems, sin `/automatica` ni `PATCH`), la aceptación del cliente (fecha y canal), el adelanto y el saldo, los regalos individuales (`/api/pedidos/:id/regalos`, sin `pideRegalo`), las cantidades, el corte por prenda, la reapertura desde En diseño y Preparación. La lista completa con rutas y campos está en `MENSAJE_FRONTEND_ACUERDO_PEDIDO.md` (raíz del proyecto) y manda sobre las secciones de esta guía que lo contradigan; ante cualquier diferencia manda el Swagger.

Fecha de redacción: 2026-10-26. Rama de referencia: `main` (commit `54bbe1d` y posteriores).

Este documento describe el estado real del backend, todo lo que se construyó, todas las operaciones HTTP con sus campos, los permisos por rol, las reglas que condicionan los formularios y lo que el frontend debe hacer en cada pantalla. Se genera a partir del contrato OpenAPI que produce el propio sistema en ejecución, de la matriz de roles verificada contra la base y de las reglas vigentes del proyecto. Ante cualquier diferencia, mandan el contrato y las pruebas.

## 1. Fuentes y cómo mantenerlo al día

| Fuente | Ubicación | Qué contiene |
| --- | --- | --- |
| Contrato completo del recorrido | `docs/ia/contrato-api-completo/openapi.json` y `ejemplos.json` | 189 operaciones, 143 rutas y 229 esquemas, con ejemplos reales de solicitud y respuesta |
| Matriz de roles | `docs/ia/MATRIZ_ROLES.md` | Cada ruta llamada sin token, con token inválido y con un JWT de cada rol (190 rutas, 1520 llamadas) |
| Reglas de negocio | `Z_Nuevo/catalogo_reglas_v0.3.md` | Identificadores `R-xx` citados en este documento |
| Decisiones | `docs/ia/DECISIONES.md` | Identificadores `D-xx` |
| Swagger | `/api/docs` del servidor | Solo disponible fuera de producción |

Para regenerar los tipos del frontend, usar `docs/ia/contrato-api-completo/openapi.json` con el generador de tipos que se elija (por ejemplo `openapi-typescript`). Los archivos generados no se editan a mano.

## 2. Estado del backend

| Área | Estado | Evidencia |
| --- | --- | --- |
| Núcleo comercial (autenticación, usuarios, clientes, catálogos, tarifas, pedidos, bloques) | Implementado y probado en PostgreSQL con el rol no propietario de la aplicación | `Backend/src/modules/1-nucleo-comercial/` |
| Lista y diseño (grupos, participantes, prendas, excepciones, personalizaciones, enlace del cliente, documentos fuente, diseños, versiones, colores) | Implementado y probado | `Backend/src/modules/2-operacion-prendas/`, `3-diseno/` |
| Comercial, entrega, preparación, producción, nesting, notificaciones, solicitudes de cambio y registro de cambios | Implementado y probado | `1-nucleo-comercial/comercial`, `entrega`, `4-taller-produccion/`, `5-auditoria/` |
| Respuestas tipadas | Las 189 operaciones declaran su esquema de respuesta y lo cumplen | Pruebas de contrato de respuestas |
| Auditoría | Cada escritura registra al usuario autenticado, o al enlace del cliente, dentro de la misma transacción | `GET /api/registros-cambio` |
| Base de datos | Las 16 migraciones están aplicadas en la base de trabajo de Supabase, incluidas las dos de campos de ficha y de correo opcional | `prisma migrate status` sin pendientes |
| Pruebas | 448 pruebas Jest, 44 contractuales, 47 de integración de BK1 y 89 del recorrido completo, todas contra PostgreSQL | `docs/ia/ESTADO_PROYECTO.md` |
| Catálogo real | 6 tipos de producto con sus tallas, 8 atributos con valores, 8 ubicaciones y 21 tarifas cargados | `docs/ia/PENDIENTES.md` |
| Servidor de aplicación | El repositorio incluye `Dockerfile`; este documento no verifica un despliegue público | Ver sección 14 |

Alcance: 189 operaciones HTTP documentadas en el contrato, más `GET /api/salud`, y 5 roles. No hay temporizadores ni procesos en segundo plano: los avisos de enlace expirado se generan al consultar las notificaciones.

## 3. Qué se construyó en esta etapa (cambios que el frontend debe usar)

### 3.1 Campos de la ficha del pedido

`POST /api/pedidos`, `PATCH /api/pedidos/:id` y las respuestas de pedido incluyen ahora:

| Campo | Tipo | Significado y reglas |
| --- | --- | --- |
| `codigoLegado` | texto o null | Código del control anterior, por ejemplo `P-2026-001`. Único: repetirlo responde 409. No admite texto vacío. |
| `nombreProyecto` | texto o null | Nombre comercial del pedido. Es el que se muestra en listados, ficha y etiqueta. |
| `deporte` | texto o null | Disciplina: fútbol, vóley, básquetbol, futsal, atletismo u otro. Es texto libre; el frontend ofrece la lista. |
| `vendedorExterno` | texto o null | Vendedor externo, texto libre. |
| `disenador` | objeto `{id, nombre}` o null | Diseñador principal. Se envía como `disenadorId`; debe ser un usuario `DISENO` activo. |
| `coDisenador` | objeto `{id, nombre}` o null | Diseñador de apoyo. Se envía como `coDisenadorId`; exige diseñador principal y debe ser distinto. En `PATCH`, `null` lo retira. |
| `numeroGuia` | texto o null | Guía de la agencia. Se escribe con `PATCH /api/pedidos/:pedidoId/entrega/guia`. |
| `claveEntregadaEn` | fecha-hora o null | Momento en que se entregó la clave de recojo. Se escribe con `POST .../entrega/clave-entregada`. Nulo significa clave retenida. |
| `fechaPedido` (solo al crear) | fecha | Solo `ADMINISTRADOR` puede enviarla. No puede ser futura. Una fecha sin hora se interpreta como inicio del día en hora de Lima. La fecha de compromiso se valida contra ella. |

`GET /api/pedidos` acepta además `deporte` (sin distinguir mayúsculas), `disenadorId` (principal o de apoyo) y `q`, que ahora busca también por código legado y nombre del proyecto.

### 3.2 Entrega

- `PUT /api/pedidos/:pedidoId/entrega` acepta `direccion` (opcional, solo en envíos) y `codigoRecojo` (opcional, en cualquier modalidad).
- `correo` dejó de ser obligatorio en los envíos. Siguen obligatorios `nombreCompleto`, `dni`, `celular`, `ciudad`, `agencia` y `referencia`. El recojo en local no admite `correo` ni `direccion` ni los campos de despacho.
- `GET .../entrega` devuelve también `numeroGuia` y `claveEntregadaEn`.
- `PATCH .../entrega/guia` registra o corrige la guía, solo en envíos. Se guarda en el pedido y no en los datos de entrega porque, al cerrarse Comercial, los datos de entrega quedan inmutables.
- `POST .../entrega/clave-entregada` registra la entrega de la clave. Exige `codigoRecojo`, confirmación firmada y pagos que cubran el subtotal; si falta saldo responde 409 e indica el monto pendiente.
- El snapshot de Comercial incluye `direccion`, pero solo en los cierres posteriores al 2026-10-26.

### 3.3 Prendas y personalización

- La prenda guarda `observaciones` (hasta 500 caracteres) para medidas especiales y aclaraciones. Se envía en `POST /api/prendas`, `PATCH /api/prendas/:id` y en cada fila de la carga masiva. Forma parte del snapshot de cierre de Lista.
- `POST /api/grupos/:grupoId/personalizaciones` aplica una ubicación y un texto a todas las prendas del grupo, o solo a las de un diseño (`disenoId`). Con `reemplazar: true` actualiza las que ya tenían esa ubicación; sin él las omite. Devuelve `creadas`, `actualizadas` y `omitidas`.

### 3.4 Otros cambios vigentes que ya existían y el frontend debe respetar

- **Anulación de pagos (R-I26, D-19):** un pago erróneo se anula con `POST /api/pedidos/:pedidoId/pagos/:id/anular` y motivo. Crea una contrapartida negativa; el original no cambia. No se admite tras cerrar Comercial.
- **Usuarios y clientes no se borran (R-B10, R-C16, D-20):** existen `PATCH .../desactivar` y `PATCH .../activar` para ambos. `GET /api/clientes` lista solo activos salvo `incluirInactivos=true`. Un cliente inactivo no admite pedidos nuevos.
- **Contraseña:** de 10 a 72 caracteres.
- **Tarifas con base de cálculo (R-I27, D-24):** `Tarifa.base` es `PRENDA` (una vez por conjunto) o `CAMISETA` (una vez por cada camiseta que incluye el producto).
- **Proforma automática (R-I28, D-25):** `POST /api/pedidos/:pedidoId/proformas/automatica` calcula un borrador editable desde los cierres vigentes: producto de cada grupo más recargos de talla, tela, cuello y arquero; los obsequios y las muestras entran como líneas con su tarifa (S/0 por defecto, editable en el borrador). No calcula los acabados, y avisa (`advertencias`) cuando un arquero, obsequio o muestra no tiene tarifa (D-33).
- **Confirmación de pedido (D-49):** el documento que firma el cliente. `POST /api/pedidos/:pedidoId/confirmaciones/automatica` calcula el borrador con el mismo motor de precios y la proforma pasa a ser opcional. `GET /api/pedidos/:pedidoId/comercial` trae `confirmacionActiva` y `proformaActiva`. El pedido trae `indicacionesCliente` y `banderolaRegaloAnchoCm`.
- **Archivos sin exponer rutas privadas (D-26):** las respuestas usan `tienePdf`, `tienePdfFirmado`, `tieneComprobante` y `tienePreview`; la descarga siempre es un enlace firmado temporal.
- **Campos internos ocultos:** nunca se devuelven `actualizadoEn`, `passwordHash`, `tokenHash` ni `hashContenido`.

### 3.5 Cuentas: acceso al correo, correo mal escrito y cuentas existentes (2026-12-02)

Reglas de operación. El sistema no puede comprobar quién es la persona: lo hace Administración.

- **Quién comprueba la identidad.** Antes de cambiar el correo de una cuenta (`POST /api/auth/:id/cambio-correo`), un Administrador confirma a la persona por otro medio, como llamada o en persona. El enlace llega solo al correo nuevo, así que quien no tiene acceso al anterior puede verificar el nuevo. Al verificar se conservan el ID, el rol y el historial, se cierran las sesiones anteriores, se anula cualquier enlace de recuperación pendiente y se avisa al correo anterior.
- **Si quien perdió el acceso es un Administrador.** Lo resuelve otro Administrador con la misma ruta. Si es el único Administrador activo y perdió contraseña y correo, no hay ruta dentro del sistema: lo resuelve quien administra la base de datos, de forma manual y con la misma confirmación de identidad.
- **Correo mal escrito en una invitación pendiente.** `POST /api/auth/invitaciones/:id/reenviar` acepta un cuerpo opcional `{ "email": "correo@corregido.com" }`. Con él, la cuenta pasa al correo corregido, el enlace anterior deja de valer y el nuevo se envía a esa dirección. Responde 409 si el correo ya pertenece a otra cuenta. Sin cuerpo se reenvía al mismo correo. Una cuenta ya activa usa el cambio de correo.
- **Fallos de entrega.** La invitación y el cambio de correo responden `correoEnviado: false` si Brevo no aceptó el envío. La cuenta queda lista; la interfaz debe avisarlo y ofrecer reenviar (invitación) o repetir el cambio de correo. Los enlaces vencen a las 24 horas.
- **Cuentas anteriores a las invitaciones.** Siguen entrando como hasta ahora, pero no pueden recuperar su contraseña hasta verificar su correo (`correoVerificado: false` en la respuesta de usuarios). Para verificarlas: `POST /api/auth/verificacion-correo/lote` (solo ADMINISTRADOR, una vez por minuto) envía el enlace a todas las cuentas activas sin verificar y responde `{ enviados, fallidos, omitidas }`; se puede repetir y cada envío anula el enlace anterior de esa cuenta. Para una sola cuenta sirve `cambio-correo` con su mismo correo, sin cerrar su sesión. La interfaz debe mostrar quién falta y ofrecer el botón del lote.
- **Pendiente.** Exigir `correoVerificado` para iniciar sesión, cuando todas las cuentas estén verificadas. Hoy no se exige.

## 4. Convenciones de la API

### 4.1 Acceso

- Prefijo: todas las rutas empiezan por `/api`. Puerto por defecto `3001`.
- Autenticación: `POST /api/auth/login` devuelve `accessToken`. Se envía en `Authorization: Bearer <token>`.
- Vigencia del JWT: 24 horas. No existe renovación (refresh): al expirar hay que volver a iniciar sesión.
- El JWT identifica al usuario; una cuenta desactivada deja de funcionar en la siguiente petición.
- Roles: `ADMINISTRADOR`, `RECEPCIONISTA`, `DISENO`, `OPERARIO_PRODUCCION`, `DESPACHO`. El rol `ADMINISTRADOR` no tiene permisos universales: por ejemplo, solo `OPERARIO_PRODUCCION` inicia y finaliza Producción y solo `DESPACHO` marca ENTREGADO.
- CORS: orígenes permitidos por la variable `CORS_ORIGINS`; métodos `GET, POST, PATCH, PUT, DELETE, OPTIONS`; cabeceras permitidas `Content-Type` y `Authorization`.
- Límite de peticiones: 120 por minuto por IP en general y 5 por minuto en el login (respuesta 429).
- Las rutas `/api/publico/lista/:token/...` no usan JWT: se autorizan con el token del enlace del cliente.
- `GET /api/salud` no requiere autenticación.

### 4.2 Formato de errores

```json
{ "statusCode": 400, "message": "texto o arreglo de textos", "error": "Bad Request" }
```

| Código | Cuándo ocurre | Qué hace el frontend |
| --- | --- | --- |
| 400 | Validación de entrada (el mensaje es un arreglo, un texto por campo) o precondición de negocio incumplida | Mostrar los mensajes junto a los campos |
| 401 | Sin JWT, JWT inválido o cuenta inactiva | Terminar la sesión y volver al login conservando la ruta de retorno |
| 403 | El rol no permite la operación | Mostrar acceso denegado y conservar la sesión |
| 404 | Recurso inexistente, o de otro pedido | Mostrar mensaje claro |
| 409 | El estado actual no admite la operación: bloque cerrado, pedido terminal, duplicado, saldo, regla de la base | Mostrar el texto de la regla tal cual llega |
| 429 | Demasiados intentos de login | Pedir esperar un minuto |
| 503 | Almacenamiento de archivos no disponible | Informar que los archivos no están disponibles temporalmente |
| 500 con `error` tipo `P2xxx` | Error de base de datos no previsto | Mostrar error genérico |

Los textos de los errores 409 vienen de las reglas de la base y están en español; son seguros de mostrar.

### 4.3 Validación de entrada

- Los campos no declarados en un cuerpo se rechazan con 400 (`forbidNonWhitelisted`). El frontend no debe enviar campos extra.
- Los textos se normalizan: se retiran espacios y se sanea el contenido.
- Los números de los importes se envían como número; las respuestas devuelven los importes como texto decimal de dos decimales (por ejemplo `"105.75"`). No operar importes con `parseFloat`: usar aritmética decimal o conservar el texto. Los totales del backend son definitivos.

### 4.4 Fechas

- Las respuestas usan ISO 8601 en UTC.
- `fechaCompromiso` sin hora se interpreta como el fin del día en hora de Lima (UTC-5); `fechaPedido` sin hora, como el inicio del día en hora de Lima.
- `fechaCompromiso` debe ser posterior a la fecha del pedido (R-A10).

### 4.5 Archivos (multipart)

| Operación | Campo del archivo | Tipos admitidos | Máximo |
| --- | --- | --- | --- |
| `POST /api/pedidos/:pedidoId/documentos-fuente` | `archivo` | PDF, XLSX, XLS, CSV, PNG, JPG, JPEG, WEBP | 20 MB |
| `POST /api/disenos/:id/versiones` | `imagen` (obligatoria) | PNG, JPG, JPEG, WEBP | 10 MB |
| `PATCH /api/disenos/versiones/:id/imagen` | `imagen` (obligatoria) | PNG, JPG, JPEG, WEBP | 10 MB |
| `POST /api/confirmaciones/:id/emitir` | `pdf` (obligatorio) | PDF | 10 MB |
| `POST /api/confirmaciones/:id/firmar` | `archivo` (opcional; sin él se firma con el botón y el cuerpo JSON) | PDF, PNG, JPG, JPEG, WEBP | 10 MB |
| `POST /api/confirmaciones/:id/pdf-firmado` | `pdf` | PDF | 10 MB |
| `POST /api/pedidos/:pedidoId/pagos` | `comprobante` (opcional) | PDF, PNG, JPG, JPEG, WEBP | 10 MB |
| `POST /api/nestings` | `preview` (opcional) | Imagen | 3 MB |

El registro de un pago acepta JSON o `multipart/form-data`; en el segundo caso los campos del pago se envían como partes de texto. El contrato OpenAPI no describe los campos de archivo: este cuadro es la referencia. Se validan la extensión, el tipo y la firma real del archivo; un archivo ajeno responde 400.

Los archivos nunca se devuelven como ruta: se piden con los endpoints de descarga, que entregan una URL firmada de vigencia corta (`{ url, expiraEnSegundos }`).

## 5. Reglas que condicionan la interfaz

### 5.1 Ciclo del pedido

Estados: `BORRADOR`, `EN_CONFIGURACION`, `EN_RECOLECCION`, `EN_REVISION`, `EN_DISENO`, `COLA_PRODUCCION`, `EN_PRODUCCION`, `LISTO_PARA_ENTREGA`, `ENTREGADO`, `CANCELADO`. `ENTREGADO` y `CANCELADO` son terminales e inmutables.

| Hacia | Operación | Quién | Condición verificada por la base |
| --- | --- | --- | --- |
| `EN_CONFIGURACION`, `EN_RECOLECCION` | `PATCH /api/pedidos/:id/estado` | Recepcionista, administrador | Estado anterior inmediato |
| `EN_REVISION` | `PATCH /api/pedidos/:id/estado` | Recepcionista, administrador | Diseño y Lista cerrados |
| `EN_DISENO` | `PATCH /api/pedidos/:id/estado` | Recepcionista, administrador | Confirmación firmada vigente y adelanto exigido cubierto |
| `COLA_PRODUCCION` | `PATCH /api/pedidos/:id/estado` | Diseño, administrador | Preparación aprobada sobre cierres vigentes, confirmación firmada y adelanto exigido |
| `EN_PRODUCCION` | `POST /api/pedidos/:pedidoId/produccion/iniciar` | Operario de producción | Pedido en `COLA_PRODUCCION` |
| `LISTO_PARA_ENTREGA` | `POST /api/pedidos/:pedidoId/produccion/finalizar` | Operario de producción | Pedido en `EN_PRODUCCION` |
| `ENTREGADO` | `POST /api/pedidos/:id/entregar` | Despacho | Comercial cerrado |
| `CANCELADO` | `POST /api/pedidos/:id/cancelar` con `motivo` (mínimo 5 caracteres) | Recepcionista, administrador | Solo hasta `EN_REVISION` |

`PATCH /api/pedidos/:id/estado` no admite `CANCELADO` ni `ENTREGADO`. Los retrocesos (`EN_REVISION` a `EN_RECOLECCION`, `COLA_PRODUCCION` a `EN_DISENO`) solo ocurren reabriendo un bloque. Mientras el pedido está `EN_PRODUCCION` o más allá, Lista y Diseño no admiten escritura.

### 5.2 Bloques

Cada pedido tiene tres bloques: `DISENO`, `LISTA` y `COMERCIAL`, con estado `ABIERTO`, `EN_REVISION` o `CERRADO`.

- `POST /api/pedidos/:id/bloques/:tipo/cerrar` cierra Diseño o Lista y crea un snapshot atómico con hash. Lo cierra Recepción o administrador; Lista también la cierra el cliente desde el enlace.
- `POST .../reabrir` exige motivo escrito. Tras una reapertura posterior al trabajo de Diseño, `DISENO` debe acusar recibo de la nueva versión (`GET .../versiones-pendientes-acuse` y `PATCH .../versiones/:versionId/acusar`).
- `GET .../bloques/:tipo/comparar?desde=&hasta=` compara dos versiones de un bloque.
- Comercial no se cierra por endpoint: lo cierra el sistema cuando la confirmación firmada está saldada y existen datos de entrega, con el pedido en `EN_PRODUCCION` o `LISTO_PARA_ENTREGA`. Cerrado Comercial, proformas, pagos y entrega son inmutables.
- Antes de cerrar: `GET /api/pedidos/:pedidoId/diagnostico-cierre-lista` y `.../diagnostico-cierre-diseno` devuelven las alertas bloqueantes.

### 5.3 Lista

Cierre de Lista exige: al menos un grupo; todo participante con al menos una prenda; toda prenda con nombre, número, talla y diseño; y que la cantidad real de cada grupo coincida con la contratada o tenga justificación. Las personas con talla, nombre o número pendientes se registran igualmente, pero mantienen la Lista abierta. La política de numeración del grupo es `LIBRE` o `UNICA` (rechaza números repetidos sin distinguir mayúsculas ni espacios, con 409).

**Corte por grupo (D-46).** El corte se elige en el grupo, no en el diseño. `corteValorId` es obligatorio al crear un grupo y no admite null al editarlo; debe ser un valor activo del atributo `CORTE` (400 si falta o es de otro atributo). Todas las prendas del grupo heredan ese corte. Una excepción de prenda con el atributo `CORTE` lo reemplaza para esa prenda, y debe diferir del corte del grupo. `GET /api/prendas/:id/valores-efectivos` devuelve el corte con `fuente` `GRUPO` (o `EXCEPCION` si la prenda tiene excepción). `PATCH /api/disenos/:id/configuracion` rechaza el atributo `CORTE` con 400; los `CORTE` que ya tuvieran los diseños se ignoran. Como la columna es obligatoria, un grupo no puede quedar sin corte; el diagnóstico de cierre solo avisa `GRUPO_SIN_CORTE` si el valor del corte se desactivó en el catálogo.

**Mínimos y regalo (D-47 y D-48).** Los shorts y las faldas short suman en las 12 prendas de su tela cuando el pedido tiene camisetas sueltas o conjuntos (llevan la tela de la prenda); sin ellos rigen sus mínimos propios de 20. Las medias no suman. La docena del regalo cuenta camisetas sueltas, shorts y faldas short; los conjuntos y las medias no suman. La camiseta de regalo es una prenda `OBSEQUIO` con nombre, número, talla y diseño, y no cuenta contra `cantidadContratada` (que compara solo prendas de venta, igual que `cantidadReal` en el snapshot). `resumen-produccion` trae el bloque `regalo` y el diagnóstico de cierre trae `avisos` (`REGALO_PENDIENTE`, que no bloquea).

**Entrega del regalo.** Si el pedido pide regalo, `POST /api/pedidos/:pedidoId/entregar` responde 409 hasta registrar con `PUT /api/pedidos/:pedidoId/entrega/regalo` qué salió (camisetas, cinta, banderola; si no salió nada, 0 y una observación). Lo registran Recepción, Administrador y Despacho. Si el pedido no pide regalo no se exige nada y registrarlo responde 409.

### 5.4 Diseño

- Una versión visual sigue el ciclo `BORRADOR`, `PROPUESTO`, `APROBADO` o `RECHAZADO`. Una imagen propuesta no se sustituye.
- Cada color del pedido (`ColorPedido`) guarda nombre, HEX, referencia física y CMYK (`cmykC`, `cmykM`, `cmykY`, `cmykK`). Se asocia a una versión con un rol: `BASE`, `DETALLE`, `CUELLO`, `MANGA`, `SHORT` u `OTRO`.
- Cerrar Diseño exige mockup aprobado, atributos obligatorios configurados y, en cada color usado, HEX y CMYK completos. El Excel de ventas trae CMYK y no HEX: el formulario debe permitir ingresar el HEX o calcularlo desde el CMYK y marcarlo como aproximado.
- Un diseño declara `JUGADOR` o `ARQUERO` y los tipos de producto compatibles. La configuración guarda un valor por atributo.

### 5.5 Comercial

- Ciclo de la **confirmación**, el documento que firma el cliente (D-49): `BORRADOR` (editable), `GENERADA` (emitida con PDF), `FIRMADA` (captura o botón), `RECHAZADA`, `REEMPLAZADA` y `ANULADA`. Una confirmación `GENERADA` se firma directamente. Una firmada no se anula ni se rechaza: se reemplaza con una nueva (`reemplazaAId`), al reabrir Diseño o Lista o al cambiar un dato de entrega que ya estaba firmado (hasta `EN_DISENO`). La **proforma** es opcional: `BORRADOR`, `GENERADA`, `ENVIADA` (`POST /api/proformas/:id/enviar`), `RECHAZADA`, `REEMPLAZADA` y `ANULADA`; nunca se firma y no condiciona pagos ni avance.
- Los ítems aceptan precio libre (`precioUnitario`) o una tarifa vigente (`tarifaId`); el valor de la tarifa queda congelado en el ítem. Tipos de ítem: `PRODUCTO`, `RECARGO`, `ADICIONAL`, `ENVIO`, `OTRO`.
- `porcentajeAdelanto` va de 50 a 100 (el adelanto nunca puede ser menor que el 50 %) y vale 50 por defecto; `montoAdelantoRequerido` lo calcula el sistema.
- El pago se liga automáticamente a la confirmación firmada; el cliente de la API no la elige. Un pago no puede superar el saldo pendiente. Medios: `EFECTIVO`, `TRANSFERENCIA`, `YAPE`, `PLIN`, `TARJETA`, `OTRO`.
- Para el sistema, "saldo" y "adelanto cumplido" se leen de `GET /api/pedidos/:pedidoId/comercial`.
- **Firma (D-49, actualizada el 2026-11-10):** `POST /api/confirmaciones/:id/firmar` lo hacen solo Recepción y Administrador: con el botón (JSON `{ "metodo": "BOTON", "nombre": "...", "dni": "12345678" }`; el nombre y el DNI de 8 dígitos del cliente que aceptó son obligatorios y cuentan como la firma; `telefono` es opcional) o con una captura (multipart, campo `archivo`). Tras firmar con el botón, el frontend genera el PDF con el nombre y el DNI y lo sube con `POST /api/confirmaciones/:id/pdf-firmado` (campo `pdf`, una sola vez); se descarga con `GET /api/confirmaciones/:id/pdf?firmada=true`. `GET /api/confirmaciones/:id/documento` trae `firma: { nombre, dni, firmadaEn }` (o `null` si no está firmada), leída en vivo y no del documento congelado.
- **Documento:** `GET /api/confirmaciones/:id/documento` entrega los datos para dibujar el PDF (precios con inicial y saldo, lista nominal por diseño, entrega, indicaciones). La confirmación no lleva número y emitirla no exige datos de entrega ni de la empresa.
- **Adelanto conservado:** `adelantoExigido` es lo que se exige para avanzar; puede ser menor que `montoAdelantoRequerido` cuando el adelanto de la confirmación anterior ya estaba cubierto. La diferencia es saldo.
- **Los pagos se registran como un monto**, no como porcentaje; el porcentaje pagado lo calcula el frontend con `pagado / subtotal`.

### 5.6 Preparación, producción y nesting

- Preparación: estados `BORRADOR`, `PARA_REVISION`, `OBSERVADA`, `APROBADA`, `INVALIDADA`. Diseño o administrador la crean con el pedido en `EN_DISENO` y registran partes TIF: hojas de tela (`tipo: TELA`, con la tela del pedido, ancho y largo) y partes de `RIB` (sin tela), cada una con vista previa (`POST/PUT/DELETE /api/preparaciones/:id/partes`; solo se quita la última). Enviar a revisión exige al menos una parte por cada tela del pedido y vista previa en todas. Recepción o administrador la observan (con comentario obligatorio) o la aprueban. Las mangas son partes `TELA` normales en su tela.
- Producción registra inicio y fin y avanza el estado en un solo paso. Los inicios simultáneos solo prosperan una vez.
- Nesting: agrupa partes de varios pedidos para una misma tela. El consumo por pedido es proporcional al área de sus partes. Una parte debe ser de la misma tela del nesting y no más ancha que él.

### 5.7 Enlace del cliente y portal público

- Un solo enlace activo por pedido; emitir uno nuevo revoca el anterior. Vigencia de 7 días. El token se devuelve una sola vez al emitir y no se almacena en claro.
- Cerrar Lista (por Recepción o por el cliente) revoca el enlace.
- Mientras el enlace está activo, el cliente puede consultar la lista, agregar y editar participantes, prendas, excepciones y personalizaciones, ver las imágenes de los diseños y confirmar la lista. Un token inválido, vencido, revocado o de otro pedido responde 403, 404 o 410.
- Los enlaces antiguos por grupo (`/grupo/:token`) ya no existen: hay que emitir un enlace nuevo del pedido.

### 5.8 Notificaciones y solicitudes de cambio

- Tipos de notificación: `PREPARACION_PARA_REVISION`, `PREPARACION_OBSERVADA`, `BLOQUE_REABIERTO`, `ENLACE_EXPIRADO`, `PEDIDO_CANCELADO`. `GET /api/notificaciones?noLeidas=true` filtra las no leídas. No hay tiempo real: se consultan.
- Una solicitud de cambio (`ABIERTA`, `ATENDIDA`) se registra por pedido, opcionalmente ligada a una prenda, y no se puede deshacer ni borrar. No existe un listado global.

## 6. Mapa de campos del Excel de ventas hacia la API

### 6.1 Hoja PEDIDOS

| Columna del Excel | Operación | Campo |
| --- | --- | --- |
| NOMBRE_CORTO, CODIGO_ANTERIOR | `POST /api/pedidos` | `codigoLegado` |
| NOMBRE_PROYECTO | `POST /api/pedidos` | `nombreProyecto` |
| DEPORTE | `POST /api/pedidos` | `deporte` |
| ESTADO | Avance con las operaciones de la sección 5.1 | `estado` (no se fija directamente) |
| ASESORA | `POST /api/pedidos` | `responsableInternoId` (usuario `RECEPCIONISTA`) |
| VENDEDOR_EXT | `POST /api/pedidos` | `vendedorExterno` |
| DISENADOR, CO_DISENADOR | `POST /api/pedidos` | `disenadorId`, `coDisenadorId` |
| INGRESO | `POST /api/pedidos` | `fechaPedido` (solo administrador) |
| ENTREGA | `POST /api/pedidos` | `fechaCompromiso` |
| CONTACTO, DNI, TELEFONO | `POST /api/clientes` | `nombreFacturacion`, `numeroDocumento`, `contactos[].nombreCompleto`, `contactos[].telefono` |
| MODALIDAD | `PUT .../entrega` | `modalidad` |
| DESTINO | `PUT .../entrega` | `ciudad` |
| DIRECCION_ENVIO | `PUT .../entrega` | `direccion` |
| AGENCIA | `PUT .../entrega` | `agencia` |
| N_GUIA | `PATCH .../entrega/guia` | `numeroGuia` |
| CODIGO_RECOJO | `PUT .../entrega` | `codigoRecojo` |
| ESTADO_CLAVE | `POST .../entrega/clave-entregada` | Resultado en `claveEntregadaEn` |
| MOCKUP_URL | `POST /api/disenos/:id/versiones` | Archivo `imagen` |
| TELA_*, CUELLO, MANGA, RIB, APLICACION, PRUEBA_COLOR | `PATCH /api/disenos/:id/configuracion` | `valores[].atributoId`, `valores[].valorAtributoId` |
| C1, C2, C3 (nombre, C, M, Y, K) | `POST /api/pedidos/:pedidoId/colores` y `POST /api/disenos/versiones/:id/colores` | `nombre`, `codigoHex`, `cmykC`, `cmykM`, `cmykY`, `cmykK`; luego `colorPedidoId`, `rol`, `orden` |
| UBIC_* | `POST /api/grupos/:grupoId/personalizaciones` | `ubicacionId`, `contenido` |
| P_CONJ, P_CAM, P_SHORT, etc. | `POST /api/pedidos/:pedidoId/confirmaciones` | `items[].precioUnitario`, `items[].cantidad`, `items[].tipo` |
| RECARGO_XL, RECARGO_XXL | `POST .../confirmaciones` | Ítems de tipo `RECARGO` |
| AD1, AD2, AD3 | `POST .../confirmaciones` | Ítems de tipo `ADICIONAL` |
| OBSERVACIONES | `POST /api/pedidos` | `observaciones` |
| PERSONAS, CAMISETAS, SHORTS, VENTA, PAGADO, DEBE, SEMAFORO_CLAVE, PENDIENTES | No se envían: se leen | Resumen de producción, `GET .../comercial` y diagnóstico de cierre de Lista |

### 6.2 Hoja PERSONAS

| Columna | Operación | Campo |
| --- | --- | --- |
| NOMBRE | `POST /api/grupos/:grupoId/participantes` o carga masiva | `nombrePersona` o `nombre`; en la prenda `nombreEnPrenda` o `apodo` |
| DORSAL | `POST /api/prendas` o carga masiva | `numero` |
| TALLA | `POST /api/prendas` o carga masiva | `tallaId`, o `talla` por código en la carga masiva |
| Talla de short distinta | Ídem | `tallaShortId` o `tallaShort` |
| PRENDA | Define el producto del grupo | `tipoProductoId` del grupo; `esArquero`; `tipoPrenda` |
| CORTE (general) | `corteValorId` del grupo (`POST /api/pedidos/:pedidoId/grupos`, `PATCH /api/grupos/:id`) | Obligatorio; el diseño ya no lo configura |
| CORTE distinto en una prenda, MEDIAS | `POST /api/excepciones-prenda` | `atributoId`, `valorAtributoId`, `motivo` |
| GENERO | Prenda | `genero` |
| PERSONALIZACION, OBSERVACION | Prenda | `observaciones` |
| ESTADO_ITEM | Se deriva | `GET .../diagnostico-cierre-lista` |

### 6.3 Hoja PAGOS

| Columna | Operación | Campo |
| --- | --- | --- |
| FECHA | `POST /api/pedidos/:pedidoId/pagos` | `fechaPago` |
| MONTO | Ídem | `monto` |
| MEDIO | Ídem | `medio` |
| N_OPERACION | Ídem | `numeroOperacion` |
| OBSERVACION | Ídem | `notas` |
| CAPTURA_VOUCHER | Ídem | Archivo `comprobante` |
| REGISTRO | Lo toma la sesión | `registradoPor` |

### 6.4 Equivalencias de valores

| Excel | Valor de la API |
| --- | --- |
| VARÓN, DAMA, NIÑO, NIÑA, POR CONFIRMAR | `HOMBRE`, `MUJER`, `NINO`, `NINA`, `SIN_ESPECIFICAR` |
| RECOJO EN TIENDA, ENTREGA A DOMICILIO, ENVÍO POR AGENCIA | `RECOJO_EN_LOCAL`, `ENVIO_LOCAL`, `ENVIO_PROVINCIA` |
| CAMISETA OBSEQUIO, CAMISETA MUESTRA | `tipoPrenda`: `OBSEQUIO`, `MUESTRA` |
| CAMISETA ARQUERO, CONJUNTO ARQUERO | `esArquero: true` |
| DEPÓSITO BANCARIO | `TRANSFERENCIA` |
| COTIZANDO, MOCKUP, DISEÑO GRÁFICO, IMPRESIÓN, CONFECCIÓN, LISTO PARA ENTREGA, ENTREGADO, ANULADO | `BORRADOR`, `EN_CONFIGURACION`, `EN_DISENO`, `EN_PRODUCCION`, `EN_PRODUCCION`, `LISTO_PARA_ENTREGA`, `ENTREGADO`, `CANCELADO` (equivalencia por confirmar con producción) |

Los valores de catálogo (tipos de producto, tallas, atributos, ubicaciones, tarifas) se consultan en `GET /api/catalogos/...` y `GET /api/tipos-producto`; sus códigos no se asumen en el frontend.

### 6.5 Reglas de captura

- DNI de 8 dígitos y RUC de 11. `COLEGIO`, `CLUB` y `EMPRESA` exigen RUC; `PROMOCION` acepta DNI o RUC; `PARTICULAR` exige DNI.
- Un cliente exige al menos un contacto, con un único principal, salvo `PARTICULAR`, que puede generar uno a partir de teléfono y correo.
- Todo pedido exige cliente activo, contacto del mismo cliente y un responsable `RECEPCIONISTA` activo.
- En envíos, `correo` es opcional; en recojo en local no se admite.


## 7. Referencia de operaciones

Las operaciones agrupadas por módulo (el contrato vigente tiene 214 operaciones en 167 rutas; el detalle de esta sección puede no incluir las más recientes). Ante cualquier diferencia manda `contrato-api-completo/openapi.json`. Para cada una: quién puede llamarla (según la matriz de roles verificada), parámetros, campos del cuerpo y de la respuesta con su tipo y si son obligatorios, y los códigos de error posibles. En las tablas, `campo.subcampo` indica un objeto anidado y `campo[].subcampo` un elemento de una lista; los tipos con corchetes son listas; "o null" indica que el valor puede venir vacío. Los esquemas se expanden hasta dos niveles; el resto está en el OpenAPI. Las rutas con `{id}` se escriben como parámetros de ruta.

Notas generales:
- En los listados de administración que aceptan `incluirInactivos`, el valor por defecto oculta los registros desactivados.
- Las respuestas de creación son `201` y las de lectura o actualización `200`, salvo donde se indica.
- Un cuerpo `multipart/form-data` no está descrito por el OpenAPI; ver la sección 4.5.

### Autenticación y usuarios

#### `POST /api/auth/login`

Iniciar sesión y obtener el JWT

- **Quién puede llamarlo:** Público: sin JWT
- **Cuerpo** (application/json, esquema LoginDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `email` | texto | sí | ej. "usuario@sublitex.com" |
| `password` | texto | sí | ej. "password123" |

- **Respuesta 201** (LoginRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `accessToken` | texto | sí | JWT que se envía como Authorization: Bearer <token> |
| `user` | UsuarioResumenRespuesta | sí |  |
| `user.id` | texto | sí | ej. "cm2x8k0a10000abcd1234wxyz" |
| `user.email` | texto | sí | ej. "recepcion@sublitex.com" |
| `user.nombre` | texto | sí | ej. "Ana Torres" |
| `user.rol` | enum(ADMINISTRADOR / RECEPCIONISTA / DISENO / OPERARIO_PRODUCCION / DESPACHO) | sí | ej. "RECEPCIONISTA" |

- **Errores posibles:** 400, 401, 429.

#### `POST /api/auth/register`

Registrar un usuario interno (solo ADMINISTRADOR)

- **Quién puede llamarlo:** ADMINISTRADOR
- **Cuerpo** (application/json, esquema RegisterDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `email` | texto | sí | ej. "usuario@sublitex.com" |
| `password` | texto (máx 72) | sí | ej. "una-clave-larga-2026" |
| `nombre` | texto | sí | ej. "Juan Perez" |
| `rol` | enum(ADMINISTRADOR / RECEPCIONISTA / DISENO / OPERARIO_PRODUCCION / DESPACHO) | sí | ej. "RECEPCIONISTA" |
| `activo` | booleano | no | ej. true |

- **Respuesta 201** (UsuarioRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí | ej. "cm2x8k0a10000abcd1234wxyz" |
| `email` | texto | sí | ej. "recepcion@sublitex.com" |
| `nombre` | texto | sí | ej. "Ana Torres" |
| `rol` | enum(ADMINISTRADOR / RECEPCIONISTA / DISENO / OPERARIO_PRODUCCION / DESPACHO) | sí | ej. "RECEPCIONISTA" |
| `activo` | booleano | sí | ej. true |
| `creadoEn` | fecha-hora ISO | sí | ej. "2026-10-21T14:00:00.000Z" |

- **Errores posibles:** 400, 401, 403, 409.

#### `GET /api/auth/me`

Usuario autenticado

- **Quién puede llamarlo:** Cualquier usuario autenticado

- **Respuesta 200** (UsuarioRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí | ej. "cm2x8k0a10000abcd1234wxyz" |
| `email` | texto | sí | ej. "recepcion@sublitex.com" |
| `nombre` | texto | sí | ej. "Ana Torres" |
| `rol` | enum(ADMINISTRADOR / RECEPCIONISTA / DISENO / OPERARIO_PRODUCCION / DESPACHO) | sí | ej. "RECEPCIONISTA" |
| `activo` | booleano | sí | ej. true |
| `creadoEn` | fecha-hora ISO | sí | ej. "2026-10-21T14:00:00.000Z" |

- **Errores posibles:** 401.

#### `GET /api/auth/disenadores`

Lista los diseñadores activos disponibles para los selectores de diseñador principal y codiseñador al crear o editar un pedido.

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Respuesta 200** (`DisenadorRespuesta[]`):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí | Identificador del usuario |
| `nombre` | texto | sí | Nombre visible en el selector |
| `rol` | enum | sí | Siempre `DISENO` en este listado |
| `activo` | booleano | sí | Siempre `true`; se incluye para que el cliente no tenga que inferir el estado |

La respuesta no incluye correo, contraseña, fecha de creación ni otros datos administrativos. El backend filtra por `rol = DISENO` y `activo = true`, y ordena por `nombre` ascendente.

- **Errores posibles:** 401, 403.

#### `GET /api/auth`

Listar usuarios (solo ADMINISTRADOR)

- **Quién puede llamarlo:** ADMINISTRADOR
- **Parámetros de consulta:** `rol` enum(ADMINISTRADOR / RECEPCIONISTA / DISENO / OPERARIO_PRODUCCION / DESPACHO)

- **Respuesta 200** (UsuarioRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí | ej. "cm2x8k0a10000abcd1234wxyz" |
| `email` | texto | sí | ej. "recepcion@sublitex.com" |
| `nombre` | texto | sí | ej. "Ana Torres" |
| `rol` | enum(ADMINISTRADOR / RECEPCIONISTA / DISENO / OPERARIO_PRODUCCION / DESPACHO) | sí | ej. "RECEPCIONISTA" |
| `activo` | booleano | sí | ej. true |
| `creadoEn` | fecha-hora ISO | sí | ej. "2026-10-21T14:00:00.000Z" |

- **Errores posibles:** 401, 403.

#### `GET /api/auth/{id}`

Usuario por ID (ADMINISTRADOR o el propio usuario)

- **Quién puede llamarlo:** ADMINISTRADOR o el propio usuario
- **Parámetros de ruta:** `id`

- **Respuesta 200** (UsuarioRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí | ej. "cm2x8k0a10000abcd1234wxyz" |
| `email` | texto | sí | ej. "recepcion@sublitex.com" |
| `nombre` | texto | sí | ej. "Ana Torres" |
| `rol` | enum(ADMINISTRADOR / RECEPCIONISTA / DISENO / OPERARIO_PRODUCCION / DESPACHO) | sí | ej. "RECEPCIONISTA" |
| `activo` | booleano | sí | ej. true |
| `creadoEn` | fecha-hora ISO | sí | ej. "2026-10-21T14:00:00.000Z" |

- **Errores posibles:** 401, 403, 404.

#### `PATCH /api/auth/{id}`

Actualizar nombre, rol o estado de un usuario (solo ADMINISTRADOR)

- **Quién puede llamarlo:** ADMINISTRADOR
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema UpdateUsuarioDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nombre` | texto | no | ej. "Juan Perez" |
| `rol` | enum(ADMINISTRADOR / RECEPCIONISTA / DISENO / OPERARIO_PRODUCCION / DESPACHO) | no | ej. "RECEPCIONISTA" |
| `activo` | booleano | no | ej. true |

- **Respuesta 200** (UsuarioRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí | ej. "cm2x8k0a10000abcd1234wxyz" |
| `email` | texto | sí | ej. "recepcion@sublitex.com" |
| `nombre` | texto | sí | ej. "Ana Torres" |
| `rol` | enum(ADMINISTRADOR / RECEPCIONISTA / DISENO / OPERARIO_PRODUCCION / DESPACHO) | sí | ej. "RECEPCIONISTA" |
| `activo` | booleano | sí | ej. true |
| `creadoEn` | fecha-hora ISO | sí | ej. "2026-10-21T14:00:00.000Z" |

- **Errores posibles:** 400, 401, 403, 404.

#### `PATCH /api/auth/{id}/desactivar`

Desactivar un usuario sin borrarlo (solo ADMINISTRADOR); no puede ser uno mismo, el usuario del sistema ni el último administrador activo

- **Quién puede llamarlo:** ADMINISTRADOR
- **Parámetros de ruta:** `id`

- **Respuesta 200** (UsuarioRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí | ej. "cm2x8k0a10000abcd1234wxyz" |
| `email` | texto | sí | ej. "recepcion@sublitex.com" |
| `nombre` | texto | sí | ej. "Ana Torres" |
| `rol` | enum(ADMINISTRADOR / RECEPCIONISTA / DISENO / OPERARIO_PRODUCCION / DESPACHO) | sí | ej. "RECEPCIONISTA" |
| `activo` | booleano | sí | ej. true |
| `creadoEn` | fecha-hora ISO | sí | ej. "2026-10-21T14:00:00.000Z" |

- **Errores posibles:** 401, 403, 404, 409.

#### `PATCH /api/auth/{id}/activar`

Reactivar un usuario desactivado (solo ADMINISTRADOR)

- **Quién puede llamarlo:** ADMINISTRADOR
- **Parámetros de ruta:** `id`

- **Respuesta 200** (UsuarioRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí | ej. "cm2x8k0a10000abcd1234wxyz" |
| `email` | texto | sí | ej. "recepcion@sublitex.com" |
| `nombre` | texto | sí | ej. "Ana Torres" |
| `rol` | enum(ADMINISTRADOR / RECEPCIONISTA / DISENO / OPERARIO_PRODUCCION / DESPACHO) | sí | ej. "RECEPCIONISTA" |
| `activo` | booleano | sí | ej. true |
| `creadoEn` | fecha-hora ISO | sí | ej. "2026-10-21T14:00:00.000Z" |

- **Errores posibles:** 401, 403, 404.

#### `PATCH /api/auth/{id}/password`

Cambiar contraseña (el propio usuario o ADMINISTRADOR)

- **Quién puede llamarlo:** El propio usuario o ADMINISTRADOR
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema ChangePasswordDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `currentPassword` | texto | sí | ej. "password123" |
| `newPassword` | texto (máx 72) | sí | ej. "otra-clave-larga-2026" |

- **Respuesta 200** (MensajeRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `message` | texto | sí | ej. "Operación realizada correctamente" |

- **Errores posibles:** 400, 401, 403, 404.

### Clientes y contactos

#### `POST /api/clientes`

Crear cliente con sus contactos en una sola operación

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Cuerpo** (application/json, esquema CreateClienteDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `tipo` | enum(COLEGIO / PROMOCION / CLUB / EMPRESA / PARTICULAR) | sí | ej. "COLEGIO" |
| `tipoDocumento` | enum(DNI / RUC) | sí | ej. "RUC" |
| `numeroDocumento` | texto | sí | ej. "20123456789" |
| `nombreFacturacion` | texto | sí | ej. "Colegio San Agustin S.A.C." |
| `nombreComercial` | texto | no | ej. "Colegio San Agustin" |
| `direccion` | texto | no | ej. "Av. Los Olivos 123" |
| `distrito` | texto | no | ej. "San Isidro" |
| `provincia` | texto | no | ej. "Lima" |
| `departamento` | texto | no | ej. "Lima" |
| `observaciones` | texto | no | ej. "Cliente recurrente desde 2024" |
| `telefono` | texto | no | Solo PARTICULAR sin contactos: teléfono del contacto principal que se genera; ej. "999888777" |
| `email` | texto | no | Solo PARTICULAR sin contactos: correo del contacto principal que se genera; ej. "cliente@correo.com" |
| `contactos` | CreateClienteContactoDto[] | no | Obligatorio salvo para PARTICULAR |
| `contactos[].nombreCompleto` | texto | sí | ej. "David Pérez" |
| `contactos[].cargo` | texto | no | ej. "Delegado" |
| `contactos[].email` | texto | no | ej. "david.perez@correo.com" |
| `contactos[].telefono` | texto | no | ej. "999888777" |
| `contactos[].tipoDocumento` | enum(DNI / RUC) | no | ej. "DNI" |
| `contactos[].numeroDocumento` | texto | no | ej. "12345678" |
| `contactos[].esPrincipal` | booleano | no | ej. true |
| `contactos[].esRepresentanteLegal` | booleano | no | ej. false |
| `contactos[].recibeComprobante` | booleano | no | ej. false |

- **Respuesta 201** (ClienteRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `tipo` | enum(COLEGIO / PROMOCION / CLUB / EMPRESA / PARTICULAR) | sí |  |
| `tipoDocumento` | enum(DNI / RUC) | sí |  |
| `numeroDocumento` | texto | sí | ej. "20123456789" |
| `nombreFacturacion` | texto | sí | ej. "Colegio San Agustin S.A.C." |
| `nombreComercial` | texto o null | sí |  |
| `direccion` | texto o null | sí |  |
| `distrito` | texto o null | sí |  |
| `provincia` | texto o null | sí |  |
| `departamento` | texto o null | sí |  |
| `observaciones` | texto o null | sí |  |
| `activo` | booleano | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `contactos` | ContactoRespuesta[] | sí | El contacto principal va primero |
| `contactos[].id` | texto | sí |  |
| `contactos[].clienteId` | texto | sí |  |
| `contactos[].nombreCompleto` | texto | sí | ej. "David Pérez" |
| `contactos[].cargo` | texto o null | sí | ej. "Delegado" |
| `contactos[].email` | texto o null | sí | ej. "david.perez@correo.com" |
| `contactos[].telefono` | texto o null | sí | ej. "999888777" |
| `contactos[].tipoDocumento` | enum(DNI / RUC) o null | sí |  |
| `contactos[].numeroDocumento` | texto o null | sí | ej. "12345678" |
| `contactos[].esPrincipal` | booleano | sí |  |
| `contactos[].esRepresentanteLegal` | booleano | sí |  |
| `contactos[].representacionVerificada` | booleano | sí | Verdadero solo cuando SIPES registró la verificación de la representación |
| `contactos[].representacionVerificadaEn` | fecha-hora ISO o null | sí |  |
| `contactos[].recibeComprobante` | booleano | sí |  |
| `contactos[].creadoEn` | fecha-hora ISO | sí |  |

- **Errores posibles:** 400, 401, 403, 409.

#### `GET /api/clientes`

Listar clientes

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de consulta:** `q` texto (Búsqueda por nombre, nombre comercial o documento); `incluirInactivos` booleano (Por defecto solo se listan clientes activos)

- **Respuesta 200** (ClienteRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `tipo` | enum(COLEGIO / PROMOCION / CLUB / EMPRESA / PARTICULAR) | sí |  |
| `tipoDocumento` | enum(DNI / RUC) | sí |  |
| `numeroDocumento` | texto | sí | ej. "20123456789" |
| `nombreFacturacion` | texto | sí | ej. "Colegio San Agustin S.A.C." |
| `nombreComercial` | texto o null | sí |  |
| `direccion` | texto o null | sí |  |
| `distrito` | texto o null | sí |  |
| `provincia` | texto o null | sí |  |
| `departamento` | texto o null | sí |  |
| `observaciones` | texto o null | sí |  |
| `activo` | booleano | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `contactos` | ContactoRespuesta[] | sí | El contacto principal va primero |
| `contactos[].id` | texto | sí |  |
| `contactos[].clienteId` | texto | sí |  |
| `contactos[].nombreCompleto` | texto | sí | ej. "David Pérez" |
| `contactos[].cargo` | texto o null | sí | ej. "Delegado" |
| `contactos[].email` | texto o null | sí | ej. "david.perez@correo.com" |
| `contactos[].telefono` | texto o null | sí | ej. "999888777" |
| `contactos[].tipoDocumento` | enum(DNI / RUC) o null | sí |  |
| `contactos[].numeroDocumento` | texto o null | sí | ej. "12345678" |
| `contactos[].esPrincipal` | booleano | sí |  |
| `contactos[].esRepresentanteLegal` | booleano | sí |  |
| `contactos[].representacionVerificada` | booleano | sí | Verdadero solo cuando SIPES registró la verificación de la representación |
| `contactos[].representacionVerificadaEn` | fecha-hora ISO o null | sí |  |
| `contactos[].recibeComprobante` | booleano | sí |  |
| `contactos[].creadoEn` | fecha-hora ISO | sí |  |

- **Errores posibles:** 401.

#### `GET /api/clientes/{id}`

Cliente con contactos e historial de pedidos

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `id`

- **Respuesta 200** (ClienteDetalleRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `tipo` | enum(COLEGIO / PROMOCION / CLUB / EMPRESA / PARTICULAR) | sí |  |
| `tipoDocumento` | enum(DNI / RUC) | sí |  |
| `numeroDocumento` | texto | sí | ej. "20123456789" |
| `nombreFacturacion` | texto | sí | ej. "Colegio San Agustin S.A.C." |
| `nombreComercial` | texto o null | sí |  |
| `direccion` | texto o null | sí |  |
| `distrito` | texto o null | sí |  |
| `provincia` | texto o null | sí |  |
| `departamento` | texto o null | sí |  |
| `observaciones` | texto o null | sí |  |
| `activo` | booleano | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `contactos` | ContactoRespuesta[] | sí | El contacto principal va primero |
| `contactos[].id` | texto | sí |  |
| `contactos[].clienteId` | texto | sí |  |
| `contactos[].nombreCompleto` | texto | sí | ej. "David Pérez" |
| `contactos[].cargo` | texto o null | sí | ej. "Delegado" |
| `contactos[].email` | texto o null | sí | ej. "david.perez@correo.com" |
| `contactos[].telefono` | texto o null | sí | ej. "999888777" |
| `contactos[].tipoDocumento` | enum(DNI / RUC) o null | sí |  |
| `contactos[].numeroDocumento` | texto o null | sí | ej. "12345678" |
| `contactos[].esPrincipal` | booleano | sí |  |
| `contactos[].esRepresentanteLegal` | booleano | sí |  |
| `contactos[].representacionVerificada` | booleano | sí | Verdadero solo cuando SIPES registró la verificación de la representación |
| `contactos[].representacionVerificadaEn` | fecha-hora ISO o null | sí |  |
| `contactos[].recibeComprobante` | booleano | sí |  |
| `contactos[].creadoEn` | fecha-hora ISO | sí |  |
| `pedidos` | PedidoDeClienteRespuesta[] | sí |  |
| `pedidos[].id` | texto | sí |  |
| `pedidos[].codigo` | texto | sí | ej. "SUB-000842" |
| `pedidos[].estado` | enum(BORRADOR / EN_CONFIGURACION / EN_RECOLECCION / EN_REVISION / EN_DISENO / COLA_PRODUCCION / EN_PRODUCCION / LISTO_PARA_ENTREGA / ENTREGADO / CANCELADO) | sí |  |
| `pedidos[].fechaPedido` | fecha-hora ISO | sí |  |
| `pedidos[].fechaCompromiso` | fecha-hora ISO o null | sí |  |

- **Errores posibles:** 401, 404.

#### `PATCH /api/clientes/{id}`

Actualizar datos del cliente; los contactos se administran aparte

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema UpdateClienteDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `tipo` | enum(COLEGIO / PROMOCION / CLUB / EMPRESA / PARTICULAR) | no | ej. "COLEGIO" |
| `tipoDocumento` | enum(DNI / RUC) | no | ej. "RUC" |
| `numeroDocumento` | texto | no | ej. "20123456789" |
| `nombreFacturacion` | texto | no | ej. "Colegio San Agustin S.A.C." |
| `nombreComercial` | texto | no | ej. "Colegio San Agustin" |
| `direccion` | texto | no | ej. "Av. Los Olivos 123" |
| `distrito` | texto | no | ej. "San Isidro" |
| `provincia` | texto | no | ej. "Lima" |
| `departamento` | texto | no | ej. "Lima" |
| `observaciones` | texto | no | ej. "Cliente recurrente desde 2024" |

- **Respuesta 200** (ClienteRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `tipo` | enum(COLEGIO / PROMOCION / CLUB / EMPRESA / PARTICULAR) | sí |  |
| `tipoDocumento` | enum(DNI / RUC) | sí |  |
| `numeroDocumento` | texto | sí | ej. "20123456789" |
| `nombreFacturacion` | texto | sí | ej. "Colegio San Agustin S.A.C." |
| `nombreComercial` | texto o null | sí |  |
| `direccion` | texto o null | sí |  |
| `distrito` | texto o null | sí |  |
| `provincia` | texto o null | sí |  |
| `departamento` | texto o null | sí |  |
| `observaciones` | texto o null | sí |  |
| `activo` | booleano | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `contactos` | ContactoRespuesta[] | sí | El contacto principal va primero |
| `contactos[].id` | texto | sí |  |
| `contactos[].clienteId` | texto | sí |  |
| `contactos[].nombreCompleto` | texto | sí | ej. "David Pérez" |
| `contactos[].cargo` | texto o null | sí | ej. "Delegado" |
| `contactos[].email` | texto o null | sí | ej. "david.perez@correo.com" |
| `contactos[].telefono` | texto o null | sí | ej. "999888777" |
| `contactos[].tipoDocumento` | enum(DNI / RUC) o null | sí |  |
| `contactos[].numeroDocumento` | texto o null | sí | ej. "12345678" |
| `contactos[].esPrincipal` | booleano | sí |  |
| `contactos[].esRepresentanteLegal` | booleano | sí |  |
| `contactos[].representacionVerificada` | booleano | sí | Verdadero solo cuando SIPES registró la verificación de la representación |
| `contactos[].representacionVerificadaEn` | fecha-hora ISO o null | sí |  |
| `contactos[].recibeComprobante` | booleano | sí |  |
| `contactos[].creadoEn` | fecha-hora ISO | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `PATCH /api/clientes/{id}/desactivar`

Desactivar un cliente sin borrarlo: deja de listarse y no admite pedidos nuevos; sus pedidos e historial se conservan

- **Quién puede llamarlo:** ADMINISTRADOR
- **Parámetros de ruta:** `id`

- **Respuesta 200** (ClienteRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `tipo` | enum(COLEGIO / PROMOCION / CLUB / EMPRESA / PARTICULAR) | sí |  |
| `tipoDocumento` | enum(DNI / RUC) | sí |  |
| `numeroDocumento` | texto | sí | ej. "20123456789" |
| `nombreFacturacion` | texto | sí | ej. "Colegio San Agustin S.A.C." |
| `nombreComercial` | texto o null | sí |  |
| `direccion` | texto o null | sí |  |
| `distrito` | texto o null | sí |  |
| `provincia` | texto o null | sí |  |
| `departamento` | texto o null | sí |  |
| `observaciones` | texto o null | sí |  |
| `activo` | booleano | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `contactos` | ContactoRespuesta[] | sí | El contacto principal va primero |
| `contactos[].id` | texto | sí |  |
| `contactos[].clienteId` | texto | sí |  |
| `contactos[].nombreCompleto` | texto | sí | ej. "David Pérez" |
| `contactos[].cargo` | texto o null | sí | ej. "Delegado" |
| `contactos[].email` | texto o null | sí | ej. "david.perez@correo.com" |
| `contactos[].telefono` | texto o null | sí | ej. "999888777" |
| `contactos[].tipoDocumento` | enum(DNI / RUC) o null | sí |  |
| `contactos[].numeroDocumento` | texto o null | sí | ej. "12345678" |
| `contactos[].esPrincipal` | booleano | sí |  |
| `contactos[].esRepresentanteLegal` | booleano | sí |  |
| `contactos[].representacionVerificada` | booleano | sí | Verdadero solo cuando SIPES registró la verificación de la representación |
| `contactos[].representacionVerificadaEn` | fecha-hora ISO o null | sí |  |
| `contactos[].recibeComprobante` | booleano | sí |  |
| `contactos[].creadoEn` | fecha-hora ISO | sí |  |

- **Errores posibles:** 401, 403, 404.

#### `PATCH /api/clientes/{id}/activar`

Reactivar un cliente desactivado

- **Quién puede llamarlo:** ADMINISTRADOR
- **Parámetros de ruta:** `id`

- **Respuesta 200** (ClienteRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `tipo` | enum(COLEGIO / PROMOCION / CLUB / EMPRESA / PARTICULAR) | sí |  |
| `tipoDocumento` | enum(DNI / RUC) | sí |  |
| `numeroDocumento` | texto | sí | ej. "20123456789" |
| `nombreFacturacion` | texto | sí | ej. "Colegio San Agustin S.A.C." |
| `nombreComercial` | texto o null | sí |  |
| `direccion` | texto o null | sí |  |
| `distrito` | texto o null | sí |  |
| `provincia` | texto o null | sí |  |
| `departamento` | texto o null | sí |  |
| `observaciones` | texto o null | sí |  |
| `activo` | booleano | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `contactos` | ContactoRespuesta[] | sí | El contacto principal va primero |
| `contactos[].id` | texto | sí |  |
| `contactos[].clienteId` | texto | sí |  |
| `contactos[].nombreCompleto` | texto | sí | ej. "David Pérez" |
| `contactos[].cargo` | texto o null | sí | ej. "Delegado" |
| `contactos[].email` | texto o null | sí | ej. "david.perez@correo.com" |
| `contactos[].telefono` | texto o null | sí | ej. "999888777" |
| `contactos[].tipoDocumento` | enum(DNI / RUC) o null | sí |  |
| `contactos[].numeroDocumento` | texto o null | sí | ej. "12345678" |
| `contactos[].esPrincipal` | booleano | sí |  |
| `contactos[].esRepresentanteLegal` | booleano | sí |  |
| `contactos[].representacionVerificada` | booleano | sí | Verdadero solo cuando SIPES registró la verificación de la representación |
| `contactos[].representacionVerificadaEn` | fecha-hora ISO o null | sí |  |
| `contactos[].recibeComprobante` | booleano | sí |  |
| `contactos[].creadoEn` | fecha-hora ISO | sí |  |

- **Errores posibles:** 401, 403, 404.

#### `POST /api/clientes/{id}/contactos`

Agregar un contacto; si se marca principal, reemplaza al anterior

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema CreateClienteContactoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nombreCompleto` | texto | sí | ej. "David Pérez" |
| `cargo` | texto | no | ej. "Delegado" |
| `email` | texto | no | ej. "david.perez@correo.com" |
| `telefono` | texto | no | ej. "999888777" |
| `tipoDocumento` | enum(DNI / RUC) | no | ej. "DNI" |
| `numeroDocumento` | texto | no | ej. "12345678" |
| `esPrincipal` | booleano | no | ej. true |
| `esRepresentanteLegal` | booleano | no | ej. false |
| `recibeComprobante` | booleano | no | ej. false |

- **Respuesta 201** (ContactoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `clienteId` | texto | sí |  |
| `nombreCompleto` | texto | sí | ej. "David Pérez" |
| `cargo` | texto o null | sí | ej. "Delegado" |
| `email` | texto o null | sí | ej. "david.perez@correo.com" |
| `telefono` | texto o null | sí | ej. "999888777" |
| `tipoDocumento` | enum(DNI / RUC) o null | sí |  |
| `numeroDocumento` | texto o null | sí | ej. "12345678" |
| `esPrincipal` | booleano | sí |  |
| `esRepresentanteLegal` | booleano | sí |  |
| `representacionVerificada` | booleano | sí | Verdadero solo cuando SIPES registró la verificación de la representación |
| `representacionVerificadaEn` | fecha-hora ISO o null | sí |  |
| `recibeComprobante` | booleano | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |

- **Errores posibles:** 400, 401, 403, 404.

#### `PATCH /api/clientes/{id}/contactos/{contactoId}`

Actualizar un contacto o designarlo como principal

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`, `contactoId`
- **Cuerpo** (application/json, esquema UpdateClienteContactoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nombreCompleto` | texto | no | ej. "David Pérez" |
| `cargo` | texto | no | ej. "Delegado" |
| `email` | texto | no | ej. "david.perez@correo.com" |
| `telefono` | texto | no | ej. "999888777" |
| `tipoDocumento` | enum(DNI / RUC) | no | ej. "DNI" |
| `numeroDocumento` | texto | no | ej. "12345678" |
| `esPrincipal` | booleano | no | ej. true |
| `esRepresentanteLegal` | booleano | no | ej. false |
| `recibeComprobante` | booleano | no | ej. false |

- **Respuesta 200** (ContactoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `clienteId` | texto | sí |  |
| `nombreCompleto` | texto | sí | ej. "David Pérez" |
| `cargo` | texto o null | sí | ej. "Delegado" |
| `email` | texto o null | sí | ej. "david.perez@correo.com" |
| `telefono` | texto o null | sí | ej. "999888777" |
| `tipoDocumento` | enum(DNI / RUC) o null | sí |  |
| `numeroDocumento` | texto o null | sí | ej. "12345678" |
| `esPrincipal` | booleano | sí |  |
| `esRepresentanteLegal` | booleano | sí |  |
| `representacionVerificada` | booleano | sí | Verdadero solo cuando SIPES registró la verificación de la representación |
| `representacionVerificadaEn` | fecha-hora ISO o null | sí |  |
| `recibeComprobante` | booleano | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |

- **Errores posibles:** 400, 401, 403, 404.

#### `POST /api/clientes/{id}/contactos/{contactoId}/verificar-representacion`

Registrar la verificación de representación; el verificador es el usuario autenticado

- **Quién puede llamarlo:** ADMINISTRADOR
- **Parámetros de ruta:** `id`, `contactoId`

- **Respuesta 201** (ContactoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `clienteId` | texto | sí |  |
| `nombreCompleto` | texto | sí | ej. "David Pérez" |
| `cargo` | texto o null | sí | ej. "Delegado" |
| `email` | texto o null | sí | ej. "david.perez@correo.com" |
| `telefono` | texto o null | sí | ej. "999888777" |
| `tipoDocumento` | enum(DNI / RUC) o null | sí |  |
| `numeroDocumento` | texto o null | sí | ej. "12345678" |
| `esPrincipal` | booleano | sí |  |
| `esRepresentanteLegal` | booleano | sí |  |
| `representacionVerificada` | booleano | sí | Verdadero solo cuando SIPES registró la verificación de la representación |
| `representacionVerificadaEn` | fecha-hora ISO o null | sí |  |
| `recibeComprobante` | booleano | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |

- **Errores posibles:** 400, 401, 403, 404.

### Catálogos

#### `GET /api/catalogos/tipos-producto`

Tipos de producto con sus componentes

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de consulta:** `incluirInactivos` booleano

- **Respuesta 200** (TipoProductoRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí | ej. "KIT_FUTBOL" |
| `nombre` | texto | sí | ej. "Kit de fútbol" |
| `orden` | número | sí |  |
| `activo` | booleano | sí |  |
| `cantidadCamisetas` | número | sí |  |
| `cantidadShorts` | número | sí |  |
| `cantidadParesMedias` | número | sí |  |
| `cantidadFaldas` | número | sí |  |

- **Errores posibles:** 401.

#### `POST /api/catalogos/tipos-producto`

Crear tipo de producto

- **Quién puede llamarlo:** ADMINISTRADOR
- **Cuerpo** (application/json, esquema CreateTipoProductoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `codigo` | texto | sí | ej. "KIT_FUTBOL" |
| `nombre` | texto | sí | ej. "Kit de fútbol" |
| `orden` | número | no | ej. 0 |
| `cantidadCamisetas` | número | no | ej. 1 |
| `cantidadShorts` | número | no | ej. 1 |
| `cantidadParesMedias` | número | no | ej. 1 |
| `cantidadFaldas` | número | no | ej. 0 |

- **Respuesta 201** (TipoProductoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí | ej. "KIT_FUTBOL" |
| `nombre` | texto | sí | ej. "Kit de fútbol" |
| `orden` | número | sí |  |
| `activo` | booleano | sí |  |
| `cantidadCamisetas` | número | sí |  |
| `cantidadShorts` | número | sí |  |
| `cantidadParesMedias` | número | sí |  |
| `cantidadFaldas` | número | sí |  |

- **Errores posibles:** 400, 401, 403, 409.

#### `PATCH /api/catalogos/tipos-producto/{id}`

Actualizar o desactivar un tipo de producto

- **Quién puede llamarlo:** ADMINISTRADOR
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema UpdateTipoProductoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nombre` | texto | no | ej. "Kit de fútbol" |
| `orden` | número | no | ej. 0 |
| `cantidadCamisetas` | número | no | ej. 1 |
| `cantidadShorts` | número | no | ej. 1 |
| `cantidadParesMedias` | número | no | ej. 1 |
| `cantidadFaldas` | número | no | ej. 0 |
| `activo` | booleano | no |  |

- **Respuesta 200** (TipoProductoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí | ej. "KIT_FUTBOL" |
| `nombre` | texto | sí | ej. "Kit de fútbol" |
| `orden` | número | sí |  |
| `activo` | booleano | sí |  |
| `cantidadCamisetas` | número | sí |  |
| `cantidadShorts` | número | sí |  |
| `cantidadParesMedias` | número | sí |  |
| `cantidadFaldas` | número | sí |  |

- **Errores posibles:** 400, 401, 403, 404.

#### `GET /api/catalogos/tallas`

Tallas permitidas por tipo de producto

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de consulta:** `tipoProductoId` texto; `incluirInactivos` booleano

- **Respuesta 200** (TallaRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `tipoProductoId` | texto | sí |  |
| `codigo` | texto | sí | ej. "M" |
| `etiqueta` | texto | sí | ej. "Mediana" |
| `orden` | número | sí |  |
| `activo` | booleano | sí |  |

- **Errores posibles:** 401.

#### `POST /api/catalogos/tallas`

Crear talla de un tipo de producto

- **Quién puede llamarlo:** ADMINISTRADOR
- **Cuerpo** (application/json, esquema CreateTallaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `tipoProductoId` | texto | sí | ID del tipo de producto al que pertenece la talla |
| `codigo` | texto | sí | ej. "M" |
| `etiqueta` | texto | sí | ej. "Mediana" |
| `orden` | número | no | ej. 3 |

- **Respuesta 201** (TallaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `tipoProductoId` | texto | sí |  |
| `codigo` | texto | sí | ej. "M" |
| `etiqueta` | texto | sí | ej. "Mediana" |
| `orden` | número | sí |  |
| `activo` | booleano | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `PATCH /api/catalogos/tallas/{id}`

Actualizar o desactivar una talla

- **Quién puede llamarlo:** ADMINISTRADOR
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema UpdateTallaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `etiqueta` | texto | no |  |
| `orden` | número | no |  |
| `activo` | booleano | no |  |

- **Respuesta 200** (TallaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `tipoProductoId` | texto | sí |  |
| `codigo` | texto | sí | ej. "M" |
| `etiqueta` | texto | sí | ej. "Mediana" |
| `orden` | número | sí |  |
| `activo` | booleano | sí |  |

- **Errores posibles:** 400, 401, 403, 404.

#### `GET /api/catalogos/atributos`

Atributos con sus valores cerrados

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de consulta:** `incluirInactivos` booleano

- **Respuesta 200** (AtributoRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí | ej. "TELA" |
| `nombre` | texto | sí | ej. "Tela" |
| `obligatorio` | booleano | sí |  |
| `criticoProduccion` | booleano | sí |  |
| `orden` | número | sí |  |
| `activo` | booleano | sí |  |
| `valores` | ValorAtributoRespuesta[] | sí |  |
| `valores[].id` | texto | sí |  |
| `valores[].atributoId` | texto | sí |  |
| `valores[].codigo` | texto | sí | ej. "DRY_FIT" |
| `valores[].etiqueta` | texto | sí | ej. "Dry Fit" |
| `valores[].orden` | número | sí |  |
| `valores[].activo` | booleano | sí |  |

- **Errores posibles:** 401.

#### `POST /api/catalogos/atributos`

Crear atributo

- **Quién puede llamarlo:** ADMINISTRADOR
- **Cuerpo** (application/json, esquema CreateAtributoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `codigo` | texto | sí | ej. "TELA" |
| `nombre` | texto | sí | ej. "Tela" |
| `obligatorio` | booleano | no | ej. true |
| `criticoProduccion` | booleano | no | ej. true |
| `orden` | número | no | ej. 0 |

- **Respuesta 201** (AtributoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí | ej. "TELA" |
| `nombre` | texto | sí | ej. "Tela" |
| `obligatorio` | booleano | sí |  |
| `criticoProduccion` | booleano | sí |  |
| `orden` | número | sí |  |
| `activo` | booleano | sí |  |
| `valores` | ValorAtributoRespuesta[] | sí |  |
| `valores[].id` | texto | sí |  |
| `valores[].atributoId` | texto | sí |  |
| `valores[].codigo` | texto | sí | ej. "DRY_FIT" |
| `valores[].etiqueta` | texto | sí | ej. "Dry Fit" |
| `valores[].orden` | número | sí |  |
| `valores[].activo` | booleano | sí |  |

- **Errores posibles:** 400, 401, 403, 409.

#### `PATCH /api/catalogos/atributos/{id}`

Actualizar o desactivar un atributo

- **Quién puede llamarlo:** ADMINISTRADOR
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema UpdateAtributoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nombre` | texto | no | ej. "Tela" |
| `obligatorio` | booleano | no | ej. true |
| `criticoProduccion` | booleano | no | ej. true |
| `orden` | número | no | ej. 0 |
| `activo` | booleano | no |  |

- **Respuesta 200** (AtributoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí | ej. "TELA" |
| `nombre` | texto | sí | ej. "Tela" |
| `obligatorio` | booleano | sí |  |
| `criticoProduccion` | booleano | sí |  |
| `orden` | número | sí |  |
| `activo` | booleano | sí |  |
| `valores` | ValorAtributoRespuesta[] | sí |  |
| `valores[].id` | texto | sí |  |
| `valores[].atributoId` | texto | sí |  |
| `valores[].codigo` | texto | sí | ej. "DRY_FIT" |
| `valores[].etiqueta` | texto | sí | ej. "Dry Fit" |
| `valores[].orden` | número | sí |  |
| `valores[].activo` | booleano | sí |  |

- **Errores posibles:** 400, 401, 403, 404.

#### `POST /api/catalogos/atributos/{id}/valores`

Agregar un valor a un atributo

- **Quién puede llamarlo:** ADMINISTRADOR
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema CreateValorAtributoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `codigo` | texto | sí | ej. "DRY_FIT" |
| `etiqueta` | texto | sí | ej. "Dry Fit" |
| `orden` | número | no | ej. 0 |

- **Respuesta 201** (ValorAtributoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `atributoId` | texto | sí |  |
| `codigo` | texto | sí | ej. "DRY_FIT" |
| `etiqueta` | texto | sí | ej. "Dry Fit" |
| `orden` | número | sí |  |
| `activo` | booleano | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `PATCH /api/catalogos/valores-atributo/{id}`

Actualizar o desactivar un valor de atributo

- **Quién puede llamarlo:** ADMINISTRADOR
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema UpdateValorAtributoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `etiqueta` | texto | no | ej. "Dry Fit" |
| `orden` | número | no | ej. 0 |
| `activo` | booleano | no |  |

- **Respuesta 200** (ValorAtributoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `atributoId` | texto | sí |  |
| `codigo` | texto | sí | ej. "DRY_FIT" |
| `etiqueta` | texto | sí | ej. "Dry Fit" |
| `orden` | número | sí |  |
| `activo` | booleano | sí |  |

- **Errores posibles:** 400, 401, 403, 404.

#### `GET /api/catalogos/ubicaciones`

Ubicaciones de personalización con los productos donde son compatibles

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de consulta:** `incluirInactivos` booleano

- **Respuesta 200** (UbicacionRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí | ej. "MANGA_IZQUIERDA" |
| `nombre` | texto | sí | ej. "Manga izquierda" |
| `orden` | número | sí |  |
| `activo` | booleano | sí |  |
| `tiposProductoIds` | texto[] | sí | Tipos de producto donde la ubicación es compatible |

- **Errores posibles:** 401.

#### `POST /api/catalogos/ubicaciones`

Crear ubicación de personalización

- **Quién puede llamarlo:** ADMINISTRADOR
- **Cuerpo** (application/json, esquema CreateUbicacionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `codigo` | texto | sí | ej. "PECHO_IZQUIERDO" |
| `nombre` | texto | sí | ej. "Pecho izquierdo" |
| `orden` | número | no | ej. 0 |

- **Respuesta 201** (UbicacionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí | ej. "MANGA_IZQUIERDA" |
| `nombre` | texto | sí | ej. "Manga izquierda" |
| `orden` | número | sí |  |
| `activo` | booleano | sí |  |
| `tiposProductoIds` | texto[] | sí | Tipos de producto donde la ubicación es compatible |

- **Errores posibles:** 400, 401, 403, 409.

#### `PATCH /api/catalogos/ubicaciones/{id}`

Actualizar o desactivar una ubicación

- **Quién puede llamarlo:** ADMINISTRADOR
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema UpdateUbicacionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nombre` | texto | no | ej. "Pecho izquierdo" |
| `orden` | número | no | ej. 0 |
| `activo` | booleano | no |  |

- **Respuesta 200** (UbicacionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí | ej. "MANGA_IZQUIERDA" |
| `nombre` | texto | sí | ej. "Manga izquierda" |
| `orden` | número | sí |  |
| `activo` | booleano | sí |  |
| `tiposProductoIds` | texto[] | sí | Tipos de producto donde la ubicación es compatible |

- **Errores posibles:** 400, 401, 403, 404.

#### `POST /api/catalogos/ubicaciones/{ubicacionId}/tipos-producto/{tipoProductoId}`

Habilitar una ubicación para un tipo de producto (idempotente)

- **Quién puede llamarlo:** ADMINISTRADOR
- **Parámetros de ruta:** `ubicacionId`, `tipoProductoId`

- **Respuesta 201** (CompatibilidadUbicacionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `ubicacionId` | texto | sí |  |
| `tipoProductoId` | texto | sí |  |

- **Errores posibles:** 401, 403, 404.

#### `DELETE /api/catalogos/ubicaciones/{ubicacionId}/tipos-producto/{tipoProductoId}`

Retirar la compatibilidad de una ubicación con un tipo de producto

- **Quién puede llamarlo:** ADMINISTRADOR
- **Parámetros de ruta:** `ubicacionId`, `tipoProductoId`

- **Respuesta 200** (ConfirmacionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `ok` | booleano | sí | ej. true |
| `message` | texto | sí | ej. "Registro eliminado correctamente" |

- **Errores posibles:** 401, 403, 404, 409.

### Tarifas

#### `POST /api/catalogos/tarifas`

Crear tarifa; cierra la tarifa vigente del mismo concepto

- **Quién puede llamarlo:** ADMINISTRADOR
- **Cuerpo** (application/json, esquema CreateTarifaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `tipo` | enum(PRODUCTO / TALLA / TELA / CUELLO / ACABADO / ADICIONAL) | sí | ej. "PRODUCTO" |
| `concepto` | texto | sí | ej. "KIT_FUTBOL" |
| `valor` | número (mín 0) | sí | ej. 150 |
| `base` | enum(PRENDA / CAMISETA) | no | Unidad sobre la que se multiplica al calcular la proforma automática: PRENDA (una vez por conjunto) o CAMISETA (una vez por camiseta del producto) |
| `vigenteDesde` | texto | no | ej. "2026-11-01T00:00:00.000Z" |
| `nota` | texto | no |  |

- **Respuesta 201** (TarifaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `tipo` | enum(PRODUCTO / TALLA / TELA / CUELLO / ACABADO / ADICIONAL) | sí |  |
| `concepto` | texto | sí | ej. "KIT_FUTBOL" |
| `base` | enum(PRENDA / CAMISETA) | sí | PRENDA: una vez por conjunto; CAMISETA: una vez por camiseta del producto |
| `valor` | texto | sí | Texto decimal con dos posiciones; ej. "150.00" |
| `vigenteDesde` | fecha-hora ISO | sí |  |
| `vigenteHasta` | fecha-hora ISO o null | sí |  |
| `activo` | booleano | sí |  |
| `nota` | texto o null | sí |  |

- **Errores posibles:** 400, 401, 403.

#### `GET /api/catalogos/tarifas`

Historial de tarifas

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de consulta:** `tipo` enum(PRODUCTO / TALLA / TELA / CUELLO / ACABADO / ADICIONAL)

- **Respuesta 200** (TarifaRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `tipo` | enum(PRODUCTO / TALLA / TELA / CUELLO / ACABADO / ADICIONAL) | sí |  |
| `concepto` | texto | sí | ej. "KIT_FUTBOL" |
| `base` | enum(PRENDA / CAMISETA) | sí | PRENDA: una vez por conjunto; CAMISETA: una vez por camiseta del producto |
| `valor` | texto | sí | Texto decimal con dos posiciones; ej. "150.00" |
| `vigenteDesde` | fecha-hora ISO | sí |  |
| `vigenteHasta` | fecha-hora ISO o null | sí |  |
| `activo` | booleano | sí |  |
| `nota` | texto o null | sí |  |

- **Errores posibles:** 401, 403.

#### `GET /api/catalogos/tarifas/vigentes`

Tarifas vigentes a la fecha actual

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de consulta:** `tipo` enum(PRODUCTO / TALLA / TELA / CUELLO / ACABADO / ADICIONAL)

- **Respuesta 200** (TarifaRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `tipo` | enum(PRODUCTO / TALLA / TELA / CUELLO / ACABADO / ADICIONAL) | sí |  |
| `concepto` | texto | sí | ej. "KIT_FUTBOL" |
| `base` | enum(PRENDA / CAMISETA) | sí | PRENDA: una vez por conjunto; CAMISETA: una vez por camiseta del producto |
| `valor` | texto | sí | Texto decimal con dos posiciones; ej. "150.00" |
| `vigenteDesde` | fecha-hora ISO | sí |  |
| `vigenteHasta` | fecha-hora ISO o null | sí |  |
| `activo` | booleano | sí |  |
| `nota` | texto o null | sí |  |

- **Errores posibles:** 401, 403.

#### `GET /api/catalogos/tarifas/{id}`

Detalle de una tarifa

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`

- **Respuesta 200** (TarifaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `tipo` | enum(PRODUCTO / TALLA / TELA / CUELLO / ACABADO / ADICIONAL) | sí |  |
| `concepto` | texto | sí | ej. "KIT_FUTBOL" |
| `base` | enum(PRENDA / CAMISETA) | sí | PRENDA: una vez por conjunto; CAMISETA: una vez por camiseta del producto |
| `valor` | texto | sí | Texto decimal con dos posiciones; ej. "150.00" |
| `vigenteDesde` | fecha-hora ISO | sí |  |
| `vigenteHasta` | fecha-hora ISO o null | sí |  |
| `activo` | booleano | sí |  |
| `nota` | texto o null | sí |  |

- **Errores posibles:** 401, 403, 404.

#### `PATCH /api/catalogos/tarifas/{id}`

Cerrar vigencia, desactivar o anotar una tarifa; el valor no se edita

- **Quién puede llamarlo:** ADMINISTRADOR
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema UpdateTarifaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nota` | texto | no |  |
| `vigenteHasta` | texto | no | ej. "2026-12-31T00:00:00.000Z" |
| `activo` | booleano | no |  |

- **Respuesta 200** (TarifaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `tipo` | enum(PRODUCTO / TALLA / TELA / CUELLO / ACABADO / ADICIONAL) | sí |  |
| `concepto` | texto | sí | ej. "KIT_FUTBOL" |
| `base` | enum(PRENDA / CAMISETA) | sí | PRENDA: una vez por conjunto; CAMISETA: una vez por camiseta del producto |
| `valor` | texto | sí | Texto decimal con dos posiciones; ej. "150.00" |
| `vigenteDesde` | fecha-hora ISO | sí |  |
| `vigenteHasta` | fecha-hora ISO o null | sí |  |
| `activo` | booleano | sí |  |
| `nota` | texto o null | sí |  |

- **Errores posibles:** 400, 401, 403, 404.

### Pedidos

#### `POST /api/pedidos`

Crear pedido en BORRADOR con código SUB-NNNNNN y sus tres bloques; fechaPedido solo ADMINISTRADOR

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Cuerpo** (application/json, esquema CreatePedidoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `clienteId` | texto | sí | ID del cliente |
| `contactoClienteId` | texto | no | Contacto del mismo cliente que coordina el pedido |
| `responsableInternoId` | texto | no | Recepcionista responsable; si quien crea es RECEPCIONISTA, por defecto es esa persona |
| `fechaCompromiso` | texto | no | Posterior a la fecha del pedido (R-A10); ej. "2026-12-15" |
| `observaciones` | texto | no | ej. "Entrega prioritaria para el desfile" |
| `fechaPedido` | texto | no | Fecha real de ingreso; solo ADMINISTRADOR. No puede ser futura; ej. "2026-10-21" |
| `codigoLegado` | texto | no | Código del control anterior; único; ej. "P-2026-001" |
| `nombreProyecto` | texto | no | ej. "Promoción 94 - Insignia Perú" |
| `deporte` | texto | no | ej. "FÚTBOL" |
| `vendedorExterno` | texto | no |  |
| `disenadorId` | texto | no | Usuario DISENO activo, diseñador principal |
| `coDisenadorId` | texto | no | Usuario DISENO activo distinto del principal; exige disenadorId |
| `telaValorId` | texto | no | Tela principal del pedido (valor del atributo TELA); las prendas la heredan salvo que su diseño o una excepción indiquen otra |
| `pideRegalo` | booleano | no | El cliente pide el regalo (camiseta por docena de camisetas sueltas, cinta de capitán y banderola); es todo o nada |
| `banderolaRegaloLargoCm` | número | no | Largo en cm de la banderola de regalo; por defecto 180. Solo con regalo |
| `banderolaRegaloAnchoCm` | número | no | Ancho en cm de la banderola de regalo; por defecto 100. Un ancho mayor a 100 o un largo mayor a 180 se cobra completo. Solo con regalo |
| `indicacionesCliente` | texto | no | Indicaciones del cliente que se imprimen en la confirmación del pedido |

- **Respuesta 201** (PedidoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí | ej. "SUB-000842" |
| `estado` | enum(BORRADOR / EN_CONFIGURACION / EN_RECOLECCION / EN_REVISION / EN_DISENO / COLA_PRODUCCION / EN_PRODUCCION / LISTO_PARA_ENTREGA / ENTREGADO / CANCELADO) | sí |  |
| `fechaPedido` | fecha-hora ISO | sí |  |
| `fechaCompromiso` | fecha-hora ISO o null | sí |  |
| `observaciones` | texto o null | sí |  |
| `codigoLegado` | texto o null | sí | ej. "P-2026-001" |
| `nombreProyecto` | texto o null | sí |  |
| `deporte` | texto o null | sí | ej. "FÚTBOL" |
| `vendedorExterno` | texto o null | sí |  |
| `disenador` | DisenadorDePedidoRespuesta o null | sí |  |
| `disenador.id` | texto | sí |  |
| `disenador.nombre` | texto | sí | ej. "Angel Rojas" |
| `coDisenador` | DisenadorDePedidoRespuesta o null | sí |  |
| `coDisenador.id` | texto | sí |  |
| `coDisenador.nombre` | texto | sí | ej. "Angel Rojas" |
| `numeroGuia` | texto o null | sí |  |
| `claveEntregadaEn` | fecha-hora ISO o null | sí |  |
| `tela` | TelaDePedidoRespuesta | sí |  |
| `pideRegalo` | booleano | sí |  |
| `banderolaRegaloLargoCm` | número o null | sí | ej. 180 |
| `banderolaRegaloAnchoCm` | número o null | sí | ej. 100 |
| `indicacionesCliente` | texto o null | sí |  |
| `cliente` | ClienteDePedidoRespuesta | sí |  |
| `cliente.id` | texto | sí |  |
| `cliente.tipo` | enum(COLEGIO / PROMOCION / CLUB / EMPRESA / PARTICULAR) | sí |  |
| `cliente.nombreFacturacion` | texto | sí | ej. "Colegio San Agustin S.A.C." |
| `cliente.numeroDocumento` | texto | sí | ej. "20123456789" |
| `contactoCliente` | ContactoDePedidoRespuesta o null | sí |  |
| `contactoCliente.id` | texto | sí |  |
| `contactoCliente.nombreCompleto` | texto | sí | ej. "David Pérez" |
| `contactoCliente.telefono` | texto o null | sí |  |
| `contactoCliente.email` | texto o null | sí |  |
| `responsableInterno` | ResponsableDePedidoRespuesta | sí |  |
| `responsableInterno.id` | texto | sí |  |
| `responsableInterno.nombre` | texto | sí | ej. "Ana Torres" |
| `responsableInterno.email` | texto | sí | ej. "recepcion@sublitex.com" |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `GET /api/pedidos`

Listar pedidos

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de consulta:** `estado` enum(BORRADOR / EN_CONFIGURACION / EN_RECOLECCION / EN_REVISION / EN_DISENO / COLA_PRODUCCION / EN_PRODUCCION / LISTO_PARA_ENTREGA / ENTREGADO / CANCELADO); `clienteId` texto; `q` texto (Código del pedido, código legado, nombre del proyecto o nombre del cliente); `deporte` texto; `disenadorId` texto (Diseñador principal o de apoyo)

- **Respuesta 200** (PedidoRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí | ej. "SUB-000842" |
| `estado` | enum(BORRADOR / EN_CONFIGURACION / EN_RECOLECCION / EN_REVISION / EN_DISENO / COLA_PRODUCCION / EN_PRODUCCION / LISTO_PARA_ENTREGA / ENTREGADO / CANCELADO) | sí |  |
| `fechaPedido` | fecha-hora ISO | sí |  |
| `fechaCompromiso` | fecha-hora ISO o null | sí |  |
| `observaciones` | texto o null | sí |  |
| `codigoLegado` | texto o null | sí | ej. "P-2026-001" |
| `nombreProyecto` | texto o null | sí |  |
| `deporte` | texto o null | sí | ej. "FÚTBOL" |
| `vendedorExterno` | texto o null | sí |  |
| `disenador` | DisenadorDePedidoRespuesta o null | sí |  |
| `disenador.id` | texto | sí |  |
| `disenador.nombre` | texto | sí | ej. "Angel Rojas" |
| `coDisenador` | DisenadorDePedidoRespuesta o null | sí |  |
| `coDisenador.id` | texto | sí |  |
| `coDisenador.nombre` | texto | sí | ej. "Angel Rojas" |
| `numeroGuia` | texto o null | sí |  |
| `claveEntregadaEn` | fecha-hora ISO o null | sí |  |
| `tela` | TelaDePedidoRespuesta | sí |  |
| `pideRegalo` | booleano | sí |  |
| `banderolaRegaloLargoCm` | número o null | sí | ej. 180 |
| `banderolaRegaloAnchoCm` | número o null | sí | ej. 100 |
| `indicacionesCliente` | texto o null | sí |  |
| `cliente` | ClienteDePedidoRespuesta | sí |  |
| `cliente.id` | texto | sí |  |
| `cliente.tipo` | enum(COLEGIO / PROMOCION / CLUB / EMPRESA / PARTICULAR) | sí |  |
| `cliente.nombreFacturacion` | texto | sí | ej. "Colegio San Agustin S.A.C." |
| `cliente.numeroDocumento` | texto | sí | ej. "20123456789" |
| `contactoCliente` | ContactoDePedidoRespuesta o null | sí |  |
| `contactoCliente.id` | texto | sí |  |
| `contactoCliente.nombreCompleto` | texto | sí | ej. "David Pérez" |
| `contactoCliente.telefono` | texto o null | sí |  |
| `contactoCliente.email` | texto o null | sí |  |
| `responsableInterno` | ResponsableDePedidoRespuesta | sí |  |
| `responsableInterno.id` | texto | sí |  |
| `responsableInterno.nombre` | texto | sí | ej. "Ana Torres" |
| `responsableInterno.email` | texto | sí | ej. "recepcion@sublitex.com" |

- **Errores posibles:** 401.

#### `GET /api/pedidos/{id}`

Detalle del pedido con cliente, contacto, responsable y estado de bloques

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `id`

- **Respuesta 200** (PedidoDetalleRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí | ej. "SUB-000842" |
| `estado` | enum(BORRADOR / EN_CONFIGURACION / EN_RECOLECCION / EN_REVISION / EN_DISENO / COLA_PRODUCCION / EN_PRODUCCION / LISTO_PARA_ENTREGA / ENTREGADO / CANCELADO) | sí |  |
| `fechaPedido` | fecha-hora ISO | sí |  |
| `fechaCompromiso` | fecha-hora ISO o null | sí |  |
| `observaciones` | texto o null | sí |  |
| `codigoLegado` | texto o null | sí | ej. "P-2026-001" |
| `nombreProyecto` | texto o null | sí |  |
| `deporte` | texto o null | sí | ej. "FÚTBOL" |
| `vendedorExterno` | texto o null | sí |  |
| `disenador` | DisenadorDePedidoRespuesta o null | sí |  |
| `disenador.id` | texto | sí |  |
| `disenador.nombre` | texto | sí | ej. "Angel Rojas" |
| `coDisenador` | DisenadorDePedidoRespuesta o null | sí |  |
| `coDisenador.id` | texto | sí |  |
| `coDisenador.nombre` | texto | sí | ej. "Angel Rojas" |
| `numeroGuia` | texto o null | sí |  |
| `claveEntregadaEn` | fecha-hora ISO o null | sí |  |
| `tela` | TelaDePedidoRespuesta | sí |  |
| `pideRegalo` | booleano | sí |  |
| `banderolaRegaloLargoCm` | número o null | sí | ej. 180 |
| `banderolaRegaloAnchoCm` | número o null | sí | ej. 100 |
| `indicacionesCliente` | texto o null | sí |  |
| `cliente` | ClienteDePedidoRespuesta | sí |  |
| `cliente.id` | texto | sí |  |
| `cliente.tipo` | enum(COLEGIO / PROMOCION / CLUB / EMPRESA / PARTICULAR) | sí |  |
| `cliente.nombreFacturacion` | texto | sí | ej. "Colegio San Agustin S.A.C." |
| `cliente.numeroDocumento` | texto | sí | ej. "20123456789" |
| `contactoCliente` | ContactoDePedidoRespuesta o null | sí |  |
| `contactoCliente.id` | texto | sí |  |
| `contactoCliente.nombreCompleto` | texto | sí | ej. "David Pérez" |
| `contactoCliente.telefono` | texto o null | sí |  |
| `contactoCliente.email` | texto o null | sí |  |
| `responsableInterno` | ResponsableDePedidoRespuesta | sí |  |
| `responsableInterno.id` | texto | sí |  |
| `responsableInterno.nombre` | texto | sí | ej. "Ana Torres" |
| `responsableInterno.email` | texto | sí | ej. "recepcion@sublitex.com" |
| `creadoPor` | CreadorDePedidoRespuesta | sí |  |
| `creadoPor.id` | texto | sí |  |
| `creadoPor.nombre` | texto | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `canceladoEn` | fecha-hora ISO o null | sí |  |
| `motivoCancelacion` | texto o null | sí |  |
| `entregadoEn` | fecha-hora ISO o null | sí |  |
| `bloques` | BloqueDePedidoRespuesta[] | sí |  |
| `bloques[].tipo` | enum(DISENO / LISTA / COMERCIAL) | sí |  |
| `bloques[].estado` | enum(ABIERTO / EN_REVISION / CERRADO) | sí |  |
| `bloques[].canalCierre` | enum(RECEPCIONISTA / CLIENTE_ENLACE / SISTEMA) o null | sí |  |
| `bloques[].cerradoEn` | fecha-hora ISO o null | sí |  |

- **Errores posibles:** 401, 404.

#### `PATCH /api/pedidos/{id}`

Actualizar contacto, responsable, fecha de compromiso, observaciones y datos de ficha

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema UpdatePedidoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `contactoClienteId` | texto | no | Contacto del mismo cliente del pedido |
| `responsableInternoId` | texto | no | Recepcionista responsable |
| `fechaCompromiso` | texto | no | Posterior a la fecha del pedido (R-A10); ej. "2026-12-31" |
| `observaciones` | texto | no |  |
| `codigoLegado` | texto | no | Código del control anterior; único; ej. "P-2026-001" |
| `nombreProyecto` | texto | no |  |
| `deporte` | texto | no |  |
| `vendedorExterno` | texto | no |  |
| `disenadorId` | texto o null | no | Usuario DISENO activo; null lo retira |
| `coDisenadorId` | texto o null | no | Usuario DISENO activo distinto del principal; null lo retira |
| `telaValorId` | texto o null | no | Tela principal del pedido (valor del atributo TELA); null la retira. No se cambia con la Lista cerrada |
| `pideRegalo` | booleano | no | El cliente pide el regalo; es todo o nada. No se cambia con la Lista cerrada |
| `banderolaRegaloLargoCm` | número o null | no | Largo en cm de la banderola de regalo; null vuelve al estándar de 180. Solo con regalo |
| `banderolaRegaloAnchoCm` | número o null | no | Ancho en cm de la banderola de regalo; null vuelve al estándar de 100. Solo con regalo |
| `indicacionesCliente` | texto o null | no | Indicaciones del cliente; se pueden cambiar hasta que la confirmación esté firmada |

- **Respuesta 200** (PedidoDetalleRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí | ej. "SUB-000842" |
| `estado` | enum(BORRADOR / EN_CONFIGURACION / EN_RECOLECCION / EN_REVISION / EN_DISENO / COLA_PRODUCCION / EN_PRODUCCION / LISTO_PARA_ENTREGA / ENTREGADO / CANCELADO) | sí |  |
| `fechaPedido` | fecha-hora ISO | sí |  |
| `fechaCompromiso` | fecha-hora ISO o null | sí |  |
| `observaciones` | texto o null | sí |  |
| `codigoLegado` | texto o null | sí | ej. "P-2026-001" |
| `nombreProyecto` | texto o null | sí |  |
| `deporte` | texto o null | sí | ej. "FÚTBOL" |
| `vendedorExterno` | texto o null | sí |  |
| `disenador` | DisenadorDePedidoRespuesta o null | sí |  |
| `disenador.id` | texto | sí |  |
| `disenador.nombre` | texto | sí | ej. "Angel Rojas" |
| `coDisenador` | DisenadorDePedidoRespuesta o null | sí |  |
| `coDisenador.id` | texto | sí |  |
| `coDisenador.nombre` | texto | sí | ej. "Angel Rojas" |
| `numeroGuia` | texto o null | sí |  |
| `claveEntregadaEn` | fecha-hora ISO o null | sí |  |
| `tela` | TelaDePedidoRespuesta | sí |  |
| `pideRegalo` | booleano | sí |  |
| `banderolaRegaloLargoCm` | número o null | sí | ej. 180 |
| `banderolaRegaloAnchoCm` | número o null | sí | ej. 100 |
| `indicacionesCliente` | texto o null | sí |  |
| `cliente` | ClienteDePedidoRespuesta | sí |  |
| `cliente.id` | texto | sí |  |
| `cliente.tipo` | enum(COLEGIO / PROMOCION / CLUB / EMPRESA / PARTICULAR) | sí |  |
| `cliente.nombreFacturacion` | texto | sí | ej. "Colegio San Agustin S.A.C." |
| `cliente.numeroDocumento` | texto | sí | ej. "20123456789" |
| `contactoCliente` | ContactoDePedidoRespuesta o null | sí |  |
| `contactoCliente.id` | texto | sí |  |
| `contactoCliente.nombreCompleto` | texto | sí | ej. "David Pérez" |
| `contactoCliente.telefono` | texto o null | sí |  |
| `contactoCliente.email` | texto o null | sí |  |
| `responsableInterno` | ResponsableDePedidoRespuesta | sí |  |
| `responsableInterno.id` | texto | sí |  |
| `responsableInterno.nombre` | texto | sí | ej. "Ana Torres" |
| `responsableInterno.email` | texto | sí | ej. "recepcion@sublitex.com" |
| `creadoPor` | CreadorDePedidoRespuesta | sí |  |
| `creadoPor.id` | texto | sí |  |
| `creadoPor.nombre` | texto | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `canceladoEn` | fecha-hora ISO o null | sí |  |
| `motivoCancelacion` | texto o null | sí |  |
| `entregadoEn` | fecha-hora ISO o null | sí |  |
| `bloques` | BloqueDePedidoRespuesta[] | sí |  |
| `bloques[].tipo` | enum(DISENO / LISTA / COMERCIAL) | sí |  |
| `bloques[].estado` | enum(ABIERTO / EN_REVISION / CERRADO) | sí |  |
| `bloques[].canalCierre` | enum(RECEPCIONISTA / CLIENTE_ENLACE / SISTEMA) o null | sí |  |
| `bloques[].cerradoEn` | fecha-hora ISO o null | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `PATCH /api/pedidos/{id}/estado`

Avanzar el pedido al siguiente estado; la base valida rol y precondiciones

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema CambiarEstadoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `estado` | enum(BORRADOR / EN_CONFIGURACION / EN_RECOLECCION / EN_REVISION / EN_DISENO / COLA_PRODUCCION / EN_PRODUCCION / LISTO_PARA_ENTREGA / ENTREGADO / CANCELADO) | sí | ej. "EN_CONFIGURACION" |

- **Respuesta 200** (PedidoDetalleRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí | ej. "SUB-000842" |
| `estado` | enum(BORRADOR / EN_CONFIGURACION / EN_RECOLECCION / EN_REVISION / EN_DISENO / COLA_PRODUCCION / EN_PRODUCCION / LISTO_PARA_ENTREGA / ENTREGADO / CANCELADO) | sí |  |
| `fechaPedido` | fecha-hora ISO | sí |  |
| `fechaCompromiso` | fecha-hora ISO o null | sí |  |
| `observaciones` | texto o null | sí |  |
| `codigoLegado` | texto o null | sí | ej. "P-2026-001" |
| `nombreProyecto` | texto o null | sí |  |
| `deporte` | texto o null | sí | ej. "FÚTBOL" |
| `vendedorExterno` | texto o null | sí |  |
| `disenador` | DisenadorDePedidoRespuesta o null | sí |  |
| `disenador.id` | texto | sí |  |
| `disenador.nombre` | texto | sí | ej. "Angel Rojas" |
| `coDisenador` | DisenadorDePedidoRespuesta o null | sí |  |
| `coDisenador.id` | texto | sí |  |
| `coDisenador.nombre` | texto | sí | ej. "Angel Rojas" |
| `numeroGuia` | texto o null | sí |  |
| `claveEntregadaEn` | fecha-hora ISO o null | sí |  |
| `tela` | TelaDePedidoRespuesta | sí |  |
| `pideRegalo` | booleano | sí |  |
| `banderolaRegaloLargoCm` | número o null | sí | ej. 180 |
| `banderolaRegaloAnchoCm` | número o null | sí | ej. 100 |
| `indicacionesCliente` | texto o null | sí |  |
| `cliente` | ClienteDePedidoRespuesta | sí |  |
| `cliente.id` | texto | sí |  |
| `cliente.tipo` | enum(COLEGIO / PROMOCION / CLUB / EMPRESA / PARTICULAR) | sí |  |
| `cliente.nombreFacturacion` | texto | sí | ej. "Colegio San Agustin S.A.C." |
| `cliente.numeroDocumento` | texto | sí | ej. "20123456789" |
| `contactoCliente` | ContactoDePedidoRespuesta o null | sí |  |
| `contactoCliente.id` | texto | sí |  |
| `contactoCliente.nombreCompleto` | texto | sí | ej. "David Pérez" |
| `contactoCliente.telefono` | texto o null | sí |  |
| `contactoCliente.email` | texto o null | sí |  |
| `responsableInterno` | ResponsableDePedidoRespuesta | sí |  |
| `responsableInterno.id` | texto | sí |  |
| `responsableInterno.nombre` | texto | sí | ej. "Ana Torres" |
| `responsableInterno.email` | texto | sí | ej. "recepcion@sublitex.com" |
| `creadoPor` | CreadorDePedidoRespuesta | sí |  |
| `creadoPor.id` | texto | sí |  |
| `creadoPor.nombre` | texto | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `canceladoEn` | fecha-hora ISO o null | sí |  |
| `motivoCancelacion` | texto o null | sí |  |
| `entregadoEn` | fecha-hora ISO o null | sí |  |
| `bloques` | BloqueDePedidoRespuesta[] | sí |  |
| `bloques[].tipo` | enum(DISENO / LISTA / COMERCIAL) | sí |  |
| `bloques[].estado` | enum(ABIERTO / EN_REVISION / CERRADO) | sí |  |
| `bloques[].canalCierre` | enum(RECEPCIONISTA / CLIENTE_ENLACE / SISTEMA) o null | sí |  |
| `bloques[].cerradoEn` | fecha-hora ISO o null | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `POST /api/pedidos/{id}/cancelar`

Cancelar el pedido con motivo (hasta EN_REVISION)

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema CancelarPedidoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `motivo` | texto | sí | ej. "El cliente desistió del pedido" |

- **Respuesta 201** (PedidoDetalleRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí | ej. "SUB-000842" |
| `estado` | enum(BORRADOR / EN_CONFIGURACION / EN_RECOLECCION / EN_REVISION / EN_DISENO / COLA_PRODUCCION / EN_PRODUCCION / LISTO_PARA_ENTREGA / ENTREGADO / CANCELADO) | sí |  |
| `fechaPedido` | fecha-hora ISO | sí |  |
| `fechaCompromiso` | fecha-hora ISO o null | sí |  |
| `observaciones` | texto o null | sí |  |
| `codigoLegado` | texto o null | sí | ej. "P-2026-001" |
| `nombreProyecto` | texto o null | sí |  |
| `deporte` | texto o null | sí | ej. "FÚTBOL" |
| `vendedorExterno` | texto o null | sí |  |
| `disenador` | DisenadorDePedidoRespuesta o null | sí |  |
| `disenador.id` | texto | sí |  |
| `disenador.nombre` | texto | sí | ej. "Angel Rojas" |
| `coDisenador` | DisenadorDePedidoRespuesta o null | sí |  |
| `coDisenador.id` | texto | sí |  |
| `coDisenador.nombre` | texto | sí | ej. "Angel Rojas" |
| `numeroGuia` | texto o null | sí |  |
| `claveEntregadaEn` | fecha-hora ISO o null | sí |  |
| `tela` | TelaDePedidoRespuesta | sí |  |
| `pideRegalo` | booleano | sí |  |
| `banderolaRegaloLargoCm` | número o null | sí | ej. 180 |
| `banderolaRegaloAnchoCm` | número o null | sí | ej. 100 |
| `indicacionesCliente` | texto o null | sí |  |
| `cliente` | ClienteDePedidoRespuesta | sí |  |
| `cliente.id` | texto | sí |  |
| `cliente.tipo` | enum(COLEGIO / PROMOCION / CLUB / EMPRESA / PARTICULAR) | sí |  |
| `cliente.nombreFacturacion` | texto | sí | ej. "Colegio San Agustin S.A.C." |
| `cliente.numeroDocumento` | texto | sí | ej. "20123456789" |
| `contactoCliente` | ContactoDePedidoRespuesta o null | sí |  |
| `contactoCliente.id` | texto | sí |  |
| `contactoCliente.nombreCompleto` | texto | sí | ej. "David Pérez" |
| `contactoCliente.telefono` | texto o null | sí |  |
| `contactoCliente.email` | texto o null | sí |  |
| `responsableInterno` | ResponsableDePedidoRespuesta | sí |  |
| `responsableInterno.id` | texto | sí |  |
| `responsableInterno.nombre` | texto | sí | ej. "Ana Torres" |
| `responsableInterno.email` | texto | sí | ej. "recepcion@sublitex.com" |
| `creadoPor` | CreadorDePedidoRespuesta | sí |  |
| `creadoPor.id` | texto | sí |  |
| `creadoPor.nombre` | texto | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `canceladoEn` | fecha-hora ISO o null | sí |  |
| `motivoCancelacion` | texto o null | sí |  |
| `entregadoEn` | fecha-hora ISO o null | sí |  |
| `bloques` | BloqueDePedidoRespuesta[] | sí |  |
| `bloques[].tipo` | enum(DISENO / LISTA / COMERCIAL) | sí |  |
| `bloques[].estado` | enum(ABIERTO / EN_REVISION / CERRADO) | sí |  |
| `bloques[].canalCierre` | enum(RECEPCIONISTA / CLIENTE_ENLACE / SISTEMA) o null | sí |  |
| `bloques[].cerradoEn` | fecha-hora ISO o null | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `POST /api/pedidos/{id}/entregar`

Marcar el pedido como ENTREGADO; exige Comercial cerrado

- **Quién puede llamarlo:** DESPACHO
- **Parámetros de ruta:** `id`

- **Respuesta 201** (PedidoDetalleRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí | ej. "SUB-000842" |
| `estado` | enum(BORRADOR / EN_CONFIGURACION / EN_RECOLECCION / EN_REVISION / EN_DISENO / COLA_PRODUCCION / EN_PRODUCCION / LISTO_PARA_ENTREGA / ENTREGADO / CANCELADO) | sí |  |
| `fechaPedido` | fecha-hora ISO | sí |  |
| `fechaCompromiso` | fecha-hora ISO o null | sí |  |
| `observaciones` | texto o null | sí |  |
| `codigoLegado` | texto o null | sí | ej. "P-2026-001" |
| `nombreProyecto` | texto o null | sí |  |
| `deporte` | texto o null | sí | ej. "FÚTBOL" |
| `vendedorExterno` | texto o null | sí |  |
| `disenador` | DisenadorDePedidoRespuesta o null | sí |  |
| `disenador.id` | texto | sí |  |
| `disenador.nombre` | texto | sí | ej. "Angel Rojas" |
| `coDisenador` | DisenadorDePedidoRespuesta o null | sí |  |
| `coDisenador.id` | texto | sí |  |
| `coDisenador.nombre` | texto | sí | ej. "Angel Rojas" |
| `numeroGuia` | texto o null | sí |  |
| `claveEntregadaEn` | fecha-hora ISO o null | sí |  |
| `tela` | TelaDePedidoRespuesta | sí |  |
| `pideRegalo` | booleano | sí |  |
| `banderolaRegaloLargoCm` | número o null | sí | ej. 180 |
| `banderolaRegaloAnchoCm` | número o null | sí | ej. 100 |
| `indicacionesCliente` | texto o null | sí |  |
| `cliente` | ClienteDePedidoRespuesta | sí |  |
| `cliente.id` | texto | sí |  |
| `cliente.tipo` | enum(COLEGIO / PROMOCION / CLUB / EMPRESA / PARTICULAR) | sí |  |
| `cliente.nombreFacturacion` | texto | sí | ej. "Colegio San Agustin S.A.C." |
| `cliente.numeroDocumento` | texto | sí | ej. "20123456789" |
| `contactoCliente` | ContactoDePedidoRespuesta o null | sí |  |
| `contactoCliente.id` | texto | sí |  |
| `contactoCliente.nombreCompleto` | texto | sí | ej. "David Pérez" |
| `contactoCliente.telefono` | texto o null | sí |  |
| `contactoCliente.email` | texto o null | sí |  |
| `responsableInterno` | ResponsableDePedidoRespuesta | sí |  |
| `responsableInterno.id` | texto | sí |  |
| `responsableInterno.nombre` | texto | sí | ej. "Ana Torres" |
| `responsableInterno.email` | texto | sí | ej. "recepcion@sublitex.com" |
| `creadoPor` | CreadorDePedidoRespuesta | sí |  |
| `creadoPor.id` | texto | sí |  |
| `creadoPor.nombre` | texto | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `canceladoEn` | fecha-hora ISO o null | sí |  |
| `motivoCancelacion` | texto o null | sí |  |
| `entregadoEn` | fecha-hora ISO o null | sí |  |
| `bloques` | BloqueDePedidoRespuesta[] | sí |  |
| `bloques[].tipo` | enum(DISENO / LISTA / COMERCIAL) | sí |  |
| `bloques[].estado` | enum(ABIERTO / EN_REVISION / CERRADO) | sí |  |
| `bloques[].canalCierre` | enum(RECEPCIONISTA / CLIENTE_ENLACE / SISTEMA) o null | sí |  |
| `bloques[].cerradoEn` | fecha-hora ISO o null | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

### Bloques: cierre, reapertura, versiones y acuses

#### `GET /api/pedidos/{id}/bloques`

Estado de los tres bloques del pedido con sus últimas versiones y acuses

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `id`

- **Respuesta 200** (BloqueRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `tipo` | enum(DISENO / LISTA / COMERCIAL) | sí |  |
| `estado` | enum(ABIERTO / EN_REVISION / CERRADO) | sí |  |
| `canalCierre` | enum(RECEPCIONISTA / CLIENTE_ENLACE / SISTEMA) o null | sí |  |
| `cerradoEn` | fecha-hora ISO o null | sí |  |
| `cerradoPor` | PersonaRespuesta o null | sí | Nulo si cerró el enlace o el sistema |
| `cerradoPor.id` | texto | sí |  |
| `cerradoPor.nombre` | texto | sí |  |
| `reabiertoEn` | fecha-hora ISO o null | sí |  |
| `reabiertoPor` | PersonaRespuesta o null | sí |  |
| `reabiertoPor.id` | texto | sí |  |
| `reabiertoPor.nombre` | texto | sí |  |
| `motivoReapertura` | texto o null | sí |  |
| `versiones` | VersionBloqueRespuesta[] | sí | Las cinco versiones más recientes, de la más nueva a la más antigua |
| `versiones[].id` | texto | sí |  |
| `versiones[].numero` | número | sí | Consecutivo dentro del bloque, desde 1; ej. 1 |
| `versiones[].canalCierre` | enum(RECEPCIONISTA / CLIENTE_ENLACE / SISTEMA) | sí |  |
| `versiones[].cerradoEn` | fecha-hora ISO | sí |  |
| `versiones[].motivoCierre` | texto o null | sí |  |
| `versiones[].acuses` | AcuseRespuesta[] | sí |  |
| `versiones[].acuses[].area` | enum(DISENO / PRODUCCION) | sí |  |
| `versiones[].acuses[].acusadoEn` | fecha-hora ISO | sí |  |

- **Errores posibles:** 401, 404.

#### `POST /api/pedidos/{id}/bloques/{tipo}/cerrar`

Cerrar Diseño o Lista y crear su snapshot de forma atómica

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`, `tipo`
- **Cuerpo** (application/json, esquema CerrarBloqueDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `motivo` | texto | no | ej. "Cierre acordado con el cliente" |

- **Respuesta 201** (CierreBloqueRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `versionId` | texto | sí | ID de la VersionBloque creada |
| `bloques` | BloqueRespuesta[] | sí |  |
| `bloques[].id` | texto | sí |  |
| `bloques[].tipo` | enum(DISENO / LISTA / COMERCIAL) | sí |  |
| `bloques[].estado` | enum(ABIERTO / EN_REVISION / CERRADO) | sí |  |
| `bloques[].canalCierre` | enum(RECEPCIONISTA / CLIENTE_ENLACE / SISTEMA) o null | sí |  |
| `bloques[].cerradoEn` | fecha-hora ISO o null | sí |  |
| `bloques[].cerradoPor` | PersonaRespuesta o null | sí | Nulo si cerró el enlace o el sistema |
| `bloques[].cerradoPor.id` | texto | sí |  |
| `bloques[].cerradoPor.nombre` | texto | sí |  |
| `bloques[].reabiertoEn` | fecha-hora ISO o null | sí |  |
| `bloques[].reabiertoPor` | PersonaRespuesta o null | sí |  |
| `bloques[].reabiertoPor.id` | texto | sí |  |
| `bloques[].reabiertoPor.nombre` | texto | sí |  |
| `bloques[].motivoReapertura` | texto o null | sí |  |
| `bloques[].versiones` | VersionBloqueRespuesta[] | sí | Las cinco versiones más recientes, de la más nueva a la más antigua |
| `bloques[].versiones[].id` | texto | sí |  |
| `bloques[].versiones[].numero` | número | sí | Consecutivo dentro del bloque, desde 1; ej. 1 |
| `bloques[].versiones[].canalCierre` | enum(RECEPCIONISTA / CLIENTE_ENLACE / SISTEMA) | sí |  |
| `bloques[].versiones[].cerradoEn` | fecha-hora ISO | sí |  |
| `bloques[].versiones[].motivoCierre` | texto o null | sí |  |
| `bloques[].versiones[].acuses` | AcuseRespuesta[] | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `POST /api/pedidos/{id}/bloques/{tipo}/reabrir`

Reabrir Diseño o Lista con motivo escrito

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`, `tipo`
- **Cuerpo** (application/json, esquema ReabrirBloqueDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `motivoReapertura` | texto | sí | Motivo obligatorio de la reapertura (R-H13); ej. "Cliente solicita cambio de tallas y agregado de arquero" |

- **Respuesta 201** (BloqueRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `tipo` | enum(DISENO / LISTA / COMERCIAL) | sí |  |
| `estado` | enum(ABIERTO / EN_REVISION / CERRADO) | sí |  |
| `canalCierre` | enum(RECEPCIONISTA / CLIENTE_ENLACE / SISTEMA) o null | sí |  |
| `cerradoEn` | fecha-hora ISO o null | sí |  |
| `cerradoPor` | PersonaRespuesta o null | sí | Nulo si cerró el enlace o el sistema |
| `cerradoPor.id` | texto | sí |  |
| `cerradoPor.nombre` | texto | sí |  |
| `reabiertoEn` | fecha-hora ISO o null | sí |  |
| `reabiertoPor` | PersonaRespuesta o null | sí |  |
| `reabiertoPor.id` | texto | sí |  |
| `reabiertoPor.nombre` | texto | sí |  |
| `motivoReapertura` | texto o null | sí |  |
| `versiones` | VersionBloqueRespuesta[] | sí | Las cinco versiones más recientes, de la más nueva a la más antigua |
| `versiones[].id` | texto | sí |  |
| `versiones[].numero` | número | sí | Consecutivo dentro del bloque, desde 1; ej. 1 |
| `versiones[].canalCierre` | enum(RECEPCIONISTA / CLIENTE_ENLACE / SISTEMA) | sí |  |
| `versiones[].cerradoEn` | fecha-hora ISO | sí |  |
| `versiones[].motivoCierre` | texto o null | sí |  |
| `versiones[].acuses` | AcuseRespuesta[] | sí |  |
| `versiones[].acuses[].area` | enum(DISENO / PRODUCCION) | sí |  |
| `versiones[].acuses[].acusadoEn` | fecha-hora ISO | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `PATCH /api/pedidos/{id}/bloques/versiones/{versionId}/acusar`

Registrar el acuse de recibo de la versión vigente tras una reapertura

- **Quién puede llamarlo:** ADMINISTRADOR, DISENO
- **Parámetros de ruta:** `id`, `versionId`
- **Cuerpo** (application/json, esquema AcusarReciboDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `area` | enum(DISENO / PRODUCCION) | no | Solo Diseño acusa estos cambios. DISENO la deduce de su rol; ADMINISTRADOR debe indicar DISENO |

- **Respuesta 200** (AcusarReciboRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `yaAcusado` | booleano | sí | Verdadero si esa área ya había acusado esta versión |
| `area` | enum(DISENO / PRODUCCION) | sí |  |
| `acuse` | AcuseRespuesta | sí |  |
| `acuse.area` | enum(DISENO / PRODUCCION) | sí |  |
| `acuse.acusadoEn` | fecha-hora ISO | sí |  |

- **Errores posibles:** 400, 401, 403, 404.

#### `GET /api/pedidos/{id}/bloques/versiones-pendientes-acuse`

Versiones vigentes posteriores a una reapertura con áreas sin acusar

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `id`

- **Respuesta 200** (PendientesAcuseRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `pedidoId` | texto | sí |  |
| `alertaTallerActiva` | booleano | sí | Verdadero si el pedido ya tiene partes en nesting |
| `totalPendientes` | número | sí |  |
| `versiones` | VersionPendienteAcuseRespuesta[] | sí |  |
| `versiones[].id` | texto | sí |  |
| `versiones[].bloqueId` | texto | sí |  |
| `versiones[].tipoBloque` | enum(DISENO / LISTA / COMERCIAL) | sí |  |
| `versiones[].numero` | número | sí |  |
| `versiones[].motivoReapertura` | texto o null | sí |  |
| `versiones[].cerradoEn` | fecha-hora ISO | sí |  |
| `versiones[].acuses` | AcuseRespuesta[] | sí |  |
| `versiones[].acuses[].area` | enum(DISENO / PRODUCCION) | sí |  |
| `versiones[].acuses[].acusadoEn` | fecha-hora ISO | sí |  |
| `versiones[].areasPendientes` | enum(DISENO / PRODUCCION)[] | sí |  |

- **Errores posibles:** 401, 404.

#### `GET /api/pedidos/{id}/bloques/{tipo}/comparar`

Diferencias entre dos versiones de un bloque, calculadas bajo demanda

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `id`, `tipo`
- **Parámetros de consulta:** `desde` número (obligatorio); `hasta` número (obligatorio)

- **Respuesta 200** (ComparacionVersionesRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `tipo` | enum(DISENO / LISTA / COMERCIAL) | sí |  |
| `desde` | número | sí |  |
| `hasta` | número | sí |  |
| `agregados` | texto[] | sí |  |
| `eliminados` | texto[] | sí |  |
| `modificados` | CambioSnapshotRespuesta[] | sí |  |
| `modificados[].ruta` | texto | sí | ej. "datos.grupos[id=g1].participantes[id=p1].prendas[id=pr1].numero" |
| `modificados[].antes` | texto o número o booleano o null | sí | Valor en la versión «desde»; ej. "10" |
| `modificados[].despues` | texto o número o booleano o null | sí | Valor en la versión «hasta»; ej. "7" |

- **Errores posibles:** 400, 401, 404.

### Lista: grupos

#### `POST /api/pedidos/{pedidoId}/grupos`

Crea un grupo con producto fijo dentro del pedido

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `pedidoId`
- **Cuerpo** (application/json, esquema CreateGrupoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nombre` | texto | sí | ej. "Camiseta principal" |
| `tipoProductoId` | texto | sí | Producto fijo para todas las prendas del grupo |
| `corteValorId` | texto | sí | Valor activo del atributo CORTE (Recto, Entallado, Princesa); se aplica a todas las prendas del grupo. Falta o valor ajeno: 400 |
| `cantidadContratada` | número (mín 12) | sí | ej. 20. Cada grupo debe contratar al menos 12 prendas (D-35) |
| `politicaNumeracion` | enum(LIBRE / UNICA) | no |  |
| `observaciones` | texto | no |  |
| `justificacionDiferenciaCantidad` | texto | no | Explica una diferencia aceptada entre cantidad contratada y real |

- **Respuesta 201** (GrupoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `nombre` | texto | sí |  |
| `tipoProductoId` | texto | sí |  |
| `tipoProducto` | TipoProductoGrupoRespuesta | sí |  |
| `tipoProducto.id` | texto | sí |  |
| `tipoProducto.codigo` | texto | sí |  |
| `tipoProducto.nombre` | texto | sí |  |
| `tipoProducto.activo` | booleano | sí |  |
| `tipoProducto.cantidadCamisetas` | número | sí |  |
| `tipoProducto.cantidadShorts` | número | sí |  |
| `tipoProducto.cantidadParesMedias` | número | sí |  |
| `tipoProducto.cantidadFaldas` | número | sí |  |
| `cantidadContratada` | número | sí |  |
| `politicaNumeracion` | enum(LIBRE / UNICA) | sí |  |
| `observaciones` | texto o null | sí |  |
| `justificacionDiferenciaCantidad` | texto o null | sí |  |
| `corteValorId` | texto | sí | Valor del atributo CORTE del grupo |
| `corte` | CorteGrupoRespuesta | sí | Corte vigente del grupo |
| `corte.id` | texto | sí |  |
| `corte.codigo` | texto | sí |  |
| `corte.etiqueta` | texto | sí |  |
| `conteo` | ConteoGrupoRespuesta | sí |  |
| `conteo.participantes` | número | sí |  |
| `conteo.prendas` | número | sí |  |
| `participantes` | ParticipanteEnGrupoRespuesta[] | sí |  |
| `participantes[].id` | texto | sí |  |
| `participantes[].grupoId` | texto | sí |  |
| `participantes[].nombrePersona` | texto | sí |  |
| `participantes[].creadoEn` | fecha-hora ISO | sí |  |
| `participantes[].prendas` | PrendaEnGrupoRespuesta[] | sí |  |
| `participantes[].prendas[].id` | texto | sí |  |
| `participantes[].prendas[].participanteId` | texto | sí |  |
| `participantes[].prendas[].grupoId` | texto | sí |  |
| `participantes[].prendas[].tipoProductoId` | texto | sí |  |
| `participantes[].prendas[].tallaId` | texto o null | sí |  |
| `participantes[].prendas[].tallaCodigo` | texto o null | sí |  |
| `participantes[].prendas[].tallaEtiqueta` | texto o null | sí |  |
| `participantes[].prendas[].tallaShortId` | texto o null | sí |  |
| `participantes[].prendas[].tallaShortCodigo` | texto o null | sí |  |
| `participantes[].prendas[].tallaShortEtiqueta` | texto o null | sí |  |
| `participantes[].prendas[].disenoId` | texto o null | sí |  |
| `participantes[].prendas[].disenoNombre` | texto o null | sí |  |
| `participantes[].prendas[].disenoTipoJugador` | enum(JUGADOR / ARQUERO) o null | sí |  |
| `participantes[].prendas[].disenoActivo` | booleano o null | sí |  |
| `participantes[].prendas[].nombreEnPrenda` | texto o null | sí |  |
| `participantes[].prendas[].numero` | texto o null | sí |  |
| `participantes[].prendas[].genero` | enum(HOMBRE / MUJER / NINO / NINA / SIN_ESPECIFICAR) | sí |  |
| `participantes[].prendas[].tipoPrenda` | enum(VENTA / OBSEQUIO / MUESTRA) | sí |  |
| `participantes[].prendas[].esArquero` | booleano | sí |  |
| `participantes[].prendas[].politicaNumeracion` | enum(LIBRE / UNICA) | sí |  |
| `participantes[].prendas[].observaciones` | texto o null | sí |  |
| `participantes[].prendas[].creadoEn` | fecha-hora ISO | sí |  |
| `participantes[].prendas[].excepciones` | ExcepcionEnGrupoRespuesta[] | sí |  |
| `participantes[].prendas[].personalizaciones` | PersonalizacionEnGrupoRespuesta[] | sí |  |

#### `GET /api/pedidos/{pedidoId}/grupos`



- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 200** (GrupoRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `nombre` | texto | sí |  |
| `tipoProductoId` | texto | sí |  |
| `tipoProducto` | TipoProductoGrupoRespuesta | sí |  |
| `tipoProducto.id` | texto | sí |  |
| `tipoProducto.codigo` | texto | sí |  |
| `tipoProducto.nombre` | texto | sí |  |
| `tipoProducto.activo` | booleano | sí |  |
| `tipoProducto.cantidadCamisetas` | número | sí |  |
| `tipoProducto.cantidadShorts` | número | sí |  |
| `tipoProducto.cantidadParesMedias` | número | sí |  |
| `tipoProducto.cantidadFaldas` | número | sí |  |
| `cantidadContratada` | número | sí |  |
| `politicaNumeracion` | enum(LIBRE / UNICA) | sí |  |
| `observaciones` | texto o null | sí |  |
| `justificacionDiferenciaCantidad` | texto o null | sí |  |
| `corteValorId` | texto | sí | Valor del atributo CORTE del grupo |
| `corte` | CorteGrupoRespuesta | sí | Corte vigente del grupo |
| `corte.id` | texto | sí |  |
| `corte.codigo` | texto | sí |  |
| `corte.etiqueta` | texto | sí |  |
| `conteo` | ConteoGrupoRespuesta | sí |  |
| `conteo.participantes` | número | sí |  |
| `conteo.prendas` | número | sí |  |
| `participantes` | ParticipanteEnGrupoRespuesta[] | sí |  |
| `participantes[].id` | texto | sí |  |
| `participantes[].grupoId` | texto | sí |  |
| `participantes[].nombrePersona` | texto | sí |  |
| `participantes[].creadoEn` | fecha-hora ISO | sí |  |
| `participantes[].prendas` | PrendaEnGrupoRespuesta[] | sí |  |
| `participantes[].prendas[].id` | texto | sí |  |
| `participantes[].prendas[].participanteId` | texto | sí |  |
| `participantes[].prendas[].grupoId` | texto | sí |  |
| `participantes[].prendas[].tipoProductoId` | texto | sí |  |
| `participantes[].prendas[].tallaId` | texto o null | sí |  |
| `participantes[].prendas[].tallaCodigo` | texto o null | sí |  |
| `participantes[].prendas[].tallaEtiqueta` | texto o null | sí |  |
| `participantes[].prendas[].tallaShortId` | texto o null | sí |  |
| `participantes[].prendas[].tallaShortCodigo` | texto o null | sí |  |
| `participantes[].prendas[].tallaShortEtiqueta` | texto o null | sí |  |
| `participantes[].prendas[].disenoId` | texto o null | sí |  |
| `participantes[].prendas[].disenoNombre` | texto o null | sí |  |
| `participantes[].prendas[].disenoTipoJugador` | enum(JUGADOR / ARQUERO) o null | sí |  |
| `participantes[].prendas[].disenoActivo` | booleano o null | sí |  |
| `participantes[].prendas[].nombreEnPrenda` | texto o null | sí |  |
| `participantes[].prendas[].numero` | texto o null | sí |  |
| `participantes[].prendas[].genero` | enum(HOMBRE / MUJER / NINO / NINA / SIN_ESPECIFICAR) | sí |  |
| `participantes[].prendas[].tipoPrenda` | enum(VENTA / OBSEQUIO / MUESTRA) | sí |  |
| `participantes[].prendas[].esArquero` | booleano | sí |  |
| `participantes[].prendas[].politicaNumeracion` | enum(LIBRE / UNICA) | sí |  |
| `participantes[].prendas[].observaciones` | texto o null | sí |  |
| `participantes[].prendas[].creadoEn` | fecha-hora ISO | sí |  |
| `participantes[].prendas[].excepciones` | ExcepcionEnGrupoRespuesta[] | sí |  |
| `participantes[].prendas[].personalizaciones` | PersonalizacionEnGrupoRespuesta[] | sí |  |

#### `GET /api/grupos/{id}`



- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `id`

- **Respuesta 200** (GrupoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `nombre` | texto | sí |  |
| `tipoProductoId` | texto | sí |  |
| `tipoProducto` | TipoProductoGrupoRespuesta | sí |  |
| `tipoProducto.id` | texto | sí |  |
| `tipoProducto.codigo` | texto | sí |  |
| `tipoProducto.nombre` | texto | sí |  |
| `tipoProducto.activo` | booleano | sí |  |
| `tipoProducto.cantidadCamisetas` | número | sí |  |
| `tipoProducto.cantidadShorts` | número | sí |  |
| `tipoProducto.cantidadParesMedias` | número | sí |  |
| `tipoProducto.cantidadFaldas` | número | sí |  |
| `cantidadContratada` | número | sí |  |
| `politicaNumeracion` | enum(LIBRE / UNICA) | sí |  |
| `observaciones` | texto o null | sí |  |
| `justificacionDiferenciaCantidad` | texto o null | sí |  |
| `corteValorId` | texto | sí | Valor del atributo CORTE del grupo |
| `corte` | CorteGrupoRespuesta | sí | Corte vigente del grupo |
| `corte.id` | texto | sí |  |
| `corte.codigo` | texto | sí |  |
| `corte.etiqueta` | texto | sí |  |
| `conteo` | ConteoGrupoRespuesta | sí |  |
| `conteo.participantes` | número | sí |  |
| `conteo.prendas` | número | sí |  |
| `participantes` | ParticipanteEnGrupoRespuesta[] | sí |  |
| `participantes[].id` | texto | sí |  |
| `participantes[].grupoId` | texto | sí |  |
| `participantes[].nombrePersona` | texto | sí |  |
| `participantes[].creadoEn` | fecha-hora ISO | sí |  |
| `participantes[].prendas` | PrendaEnGrupoRespuesta[] | sí |  |
| `participantes[].prendas[].id` | texto | sí |  |
| `participantes[].prendas[].participanteId` | texto | sí |  |
| `participantes[].prendas[].grupoId` | texto | sí |  |
| `participantes[].prendas[].tipoProductoId` | texto | sí |  |
| `participantes[].prendas[].tallaId` | texto o null | sí |  |
| `participantes[].prendas[].tallaCodigo` | texto o null | sí |  |
| `participantes[].prendas[].tallaEtiqueta` | texto o null | sí |  |
| `participantes[].prendas[].tallaShortId` | texto o null | sí |  |
| `participantes[].prendas[].tallaShortCodigo` | texto o null | sí |  |
| `participantes[].prendas[].tallaShortEtiqueta` | texto o null | sí |  |
| `participantes[].prendas[].disenoId` | texto o null | sí |  |
| `participantes[].prendas[].disenoNombre` | texto o null | sí |  |
| `participantes[].prendas[].disenoTipoJugador` | enum(JUGADOR / ARQUERO) o null | sí |  |
| `participantes[].prendas[].disenoActivo` | booleano o null | sí |  |
| `participantes[].prendas[].nombreEnPrenda` | texto o null | sí |  |
| `participantes[].prendas[].numero` | texto o null | sí |  |
| `participantes[].prendas[].genero` | enum(HOMBRE / MUJER / NINO / NINA / SIN_ESPECIFICAR) | sí |  |
| `participantes[].prendas[].tipoPrenda` | enum(VENTA / OBSEQUIO / MUESTRA) | sí |  |
| `participantes[].prendas[].esArquero` | booleano | sí |  |
| `participantes[].prendas[].politicaNumeracion` | enum(LIBRE / UNICA) | sí |  |
| `participantes[].prendas[].observaciones` | texto o null | sí |  |
| `participantes[].prendas[].creadoEn` | fecha-hora ISO | sí |  |
| `participantes[].prendas[].excepciones` | ExcepcionEnGrupoRespuesta[] | sí |  |
| `participantes[].prendas[].personalizaciones` | PersonalizacionEnGrupoRespuesta[] | sí |  |

#### `PATCH /api/grupos/{id}`

Actualiza el grupo; el tipo de producto no es modificable

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema UpdateGrupoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nombre` | texto | no |  |
| `cantidadContratada` | número (mín 12) | no | Solo se valida si se envía (D-35) |
| `politicaNumeracion` | enum(LIBRE / UNICA) | no |  |
| `observaciones` | texto o null | no |  |
| `justificacionDiferenciaCantidad` | texto o null | no |  |
| `corteValorId` | texto | no | Nuevo corte del grupo. No admite null: el grupo siempre tiene corte |

- **Respuesta 200** (GrupoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `nombre` | texto | sí |  |
| `tipoProductoId` | texto | sí |  |
| `tipoProducto` | TipoProductoGrupoRespuesta | sí |  |
| `tipoProducto.id` | texto | sí |  |
| `tipoProducto.codigo` | texto | sí |  |
| `tipoProducto.nombre` | texto | sí |  |
| `tipoProducto.activo` | booleano | sí |  |
| `tipoProducto.cantidadCamisetas` | número | sí |  |
| `tipoProducto.cantidadShorts` | número | sí |  |
| `tipoProducto.cantidadParesMedias` | número | sí |  |
| `tipoProducto.cantidadFaldas` | número | sí |  |
| `cantidadContratada` | número | sí |  |
| `politicaNumeracion` | enum(LIBRE / UNICA) | sí |  |
| `observaciones` | texto o null | sí |  |
| `justificacionDiferenciaCantidad` | texto o null | sí |  |
| `corteValorId` | texto | sí | Valor del atributo CORTE del grupo |
| `corte` | CorteGrupoRespuesta | sí | Corte vigente del grupo |
| `corte.id` | texto | sí |  |
| `corte.codigo` | texto | sí |  |
| `corte.etiqueta` | texto | sí |  |
| `conteo` | ConteoGrupoRespuesta | sí |  |
| `conteo.participantes` | número | sí |  |
| `conteo.prendas` | número | sí |  |
| `participantes` | ParticipanteEnGrupoRespuesta[] | sí |  |
| `participantes[].id` | texto | sí |  |
| `participantes[].grupoId` | texto | sí |  |
| `participantes[].nombrePersona` | texto | sí |  |
| `participantes[].creadoEn` | fecha-hora ISO | sí |  |
| `participantes[].prendas` | PrendaEnGrupoRespuesta[] | sí |  |
| `participantes[].prendas[].id` | texto | sí |  |
| `participantes[].prendas[].participanteId` | texto | sí |  |
| `participantes[].prendas[].grupoId` | texto | sí |  |
| `participantes[].prendas[].tipoProductoId` | texto | sí |  |
| `participantes[].prendas[].tallaId` | texto o null | sí |  |
| `participantes[].prendas[].tallaCodigo` | texto o null | sí |  |
| `participantes[].prendas[].tallaEtiqueta` | texto o null | sí |  |
| `participantes[].prendas[].tallaShortId` | texto o null | sí |  |
| `participantes[].prendas[].tallaShortCodigo` | texto o null | sí |  |
| `participantes[].prendas[].tallaShortEtiqueta` | texto o null | sí |  |
| `participantes[].prendas[].disenoId` | texto o null | sí |  |
| `participantes[].prendas[].disenoNombre` | texto o null | sí |  |
| `participantes[].prendas[].disenoTipoJugador` | enum(JUGADOR / ARQUERO) o null | sí |  |
| `participantes[].prendas[].disenoActivo` | booleano o null | sí |  |
| `participantes[].prendas[].nombreEnPrenda` | texto o null | sí |  |
| `participantes[].prendas[].numero` | texto o null | sí |  |
| `participantes[].prendas[].genero` | enum(HOMBRE / MUJER / NINO / NINA / SIN_ESPECIFICAR) | sí |  |
| `participantes[].prendas[].tipoPrenda` | enum(VENTA / OBSEQUIO / MUESTRA) | sí |  |
| `participantes[].prendas[].esArquero` | booleano | sí |  |
| `participantes[].prendas[].politicaNumeracion` | enum(LIBRE / UNICA) | sí |  |
| `participantes[].prendas[].observaciones` | texto o null | sí |  |
| `participantes[].prendas[].creadoEn` | fecha-hora ISO | sí |  |
| `participantes[].prendas[].excepciones` | ExcepcionEnGrupoRespuesta[] | sí |  |
| `participantes[].prendas[].personalizaciones` | PersonalizacionEnGrupoRespuesta[] | sí |  |

#### `DELETE /api/grupos/{id}`



- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`

- **Respuesta 200** (EliminacionGrupoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `eliminado` | booleano | sí | ej. true |

### Lista: participantes

#### `POST /api/grupos/{grupoId}/participantes`



- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `grupoId`
- **Cuerpo** (application/json, esquema CreateParticipanteDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nombrePersona` | texto | sí | ej. "Juan Carlos Pérez" |

- **Respuesta 201** (ParticipanteRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `grupoId` | texto | sí |  |
| `nombrePersona` | texto | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |

#### `GET /api/grupos/{grupoId}/participantes`



- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `grupoId`

- **Respuesta 200** (ParticipanteDetalleRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `grupoId` | texto | sí |  |
| `nombrePersona` | texto | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `grupo` | GrupoDeParticipanteRespuesta o null | sí |  |
| `grupo.id` | texto | sí |  |
| `grupo.pedidoId` | texto | sí |  |
| `grupo.nombre` | texto | sí |  |
| `grupo.tipoProductoId` | texto | sí |  |
| `grupo.tipoProductoCodigo` | texto | sí |  |
| `grupo.tipoProductoNombre` | texto | sí |  |
| `prendas` | PrendaEnGrupoRespuesta[] | sí |  |
| `prendas[].id` | texto | sí |  |
| `prendas[].participanteId` | texto | sí |  |
| `prendas[].grupoId` | texto | sí |  |
| `prendas[].tipoProductoId` | texto | sí |  |
| `prendas[].tallaId` | texto o null | sí |  |
| `prendas[].tallaCodigo` | texto o null | sí |  |
| `prendas[].tallaEtiqueta` | texto o null | sí |  |
| `prendas[].tallaShortId` | texto o null | sí |  |
| `prendas[].tallaShortCodigo` | texto o null | sí |  |
| `prendas[].tallaShortEtiqueta` | texto o null | sí |  |
| `prendas[].disenoId` | texto o null | sí |  |
| `prendas[].disenoNombre` | texto o null | sí |  |
| `prendas[].disenoTipoJugador` | enum(JUGADOR / ARQUERO) o null | sí |  |
| `prendas[].disenoActivo` | booleano o null | sí |  |
| `prendas[].nombreEnPrenda` | texto o null | sí |  |
| `prendas[].numero` | texto o null | sí |  |
| `prendas[].genero` | enum(HOMBRE / MUJER / NINO / NINA / SIN_ESPECIFICAR) | sí |  |
| `prendas[].tipoPrenda` | enum(VENTA / OBSEQUIO / MUESTRA) | sí |  |
| `prendas[].esArquero` | booleano | sí |  |
| `prendas[].politicaNumeracion` | enum(LIBRE / UNICA) | sí |  |
| `prendas[].observaciones` | texto o null | sí |  |
| `prendas[].creadoEn` | fecha-hora ISO | sí |  |
| `prendas[].excepciones` | ExcepcionEnGrupoRespuesta[] | sí |  |
| `prendas[].excepciones[].id` | texto | sí |  |
| `prendas[].excepciones[].prendaId` | texto | sí |  |
| `prendas[].excepciones[].atributoId` | texto | sí |  |
| `prendas[].excepciones[].atributoCodigo` | texto | sí |  |
| `prendas[].excepciones[].atributoNombre` | texto | sí |  |
| `prendas[].excepciones[].valorAtributoId` | texto | sí |  |
| `prendas[].excepciones[].valorCodigo` | texto | sí |  |
| `prendas[].excepciones[].valorEtiqueta` | texto | sí |  |
| `prendas[].excepciones[].motivo` | texto o null | sí |  |
| `prendas[].excepciones[].creadoEn` | fecha-hora ISO | sí |  |
| `prendas[].personalizaciones` | PersonalizacionEnGrupoRespuesta[] | sí |  |
| `prendas[].personalizaciones[].id` | texto | sí |  |
| `prendas[].personalizaciones[].prendaId` | texto | sí |  |
| `prendas[].personalizaciones[].ubicacionId` | texto | sí |  |
| `prendas[].personalizaciones[].ubicacionCodigo` | texto | sí |  |
| `prendas[].personalizaciones[].ubicacionNombre` | texto | sí |  |
| `prendas[].personalizaciones[].contenido` | texto | sí |  |
| `prendas[].personalizaciones[].creadoEn` | fecha-hora ISO | sí |  |

#### `GET /api/participantes/{id}`



- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `id`

- **Respuesta 200** (ParticipanteDetalleRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `grupoId` | texto | sí |  |
| `nombrePersona` | texto | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `grupo` | GrupoDeParticipanteRespuesta o null | sí |  |
| `grupo.id` | texto | sí |  |
| `grupo.pedidoId` | texto | sí |  |
| `grupo.nombre` | texto | sí |  |
| `grupo.tipoProductoId` | texto | sí |  |
| `grupo.tipoProductoCodigo` | texto | sí |  |
| `grupo.tipoProductoNombre` | texto | sí |  |
| `prendas` | PrendaEnGrupoRespuesta[] | sí |  |
| `prendas[].id` | texto | sí |  |
| `prendas[].participanteId` | texto | sí |  |
| `prendas[].grupoId` | texto | sí |  |
| `prendas[].tipoProductoId` | texto | sí |  |
| `prendas[].tallaId` | texto o null | sí |  |
| `prendas[].tallaCodigo` | texto o null | sí |  |
| `prendas[].tallaEtiqueta` | texto o null | sí |  |
| `prendas[].tallaShortId` | texto o null | sí |  |
| `prendas[].tallaShortCodigo` | texto o null | sí |  |
| `prendas[].tallaShortEtiqueta` | texto o null | sí |  |
| `prendas[].disenoId` | texto o null | sí |  |
| `prendas[].disenoNombre` | texto o null | sí |  |
| `prendas[].disenoTipoJugador` | enum(JUGADOR / ARQUERO) o null | sí |  |
| `prendas[].disenoActivo` | booleano o null | sí |  |
| `prendas[].nombreEnPrenda` | texto o null | sí |  |
| `prendas[].numero` | texto o null | sí |  |
| `prendas[].genero` | enum(HOMBRE / MUJER / NINO / NINA / SIN_ESPECIFICAR) | sí |  |
| `prendas[].tipoPrenda` | enum(VENTA / OBSEQUIO / MUESTRA) | sí |  |
| `prendas[].esArquero` | booleano | sí |  |
| `prendas[].politicaNumeracion` | enum(LIBRE / UNICA) | sí |  |
| `prendas[].observaciones` | texto o null | sí |  |
| `prendas[].creadoEn` | fecha-hora ISO | sí |  |
| `prendas[].excepciones` | ExcepcionEnGrupoRespuesta[] | sí |  |
| `prendas[].excepciones[].id` | texto | sí |  |
| `prendas[].excepciones[].prendaId` | texto | sí |  |
| `prendas[].excepciones[].atributoId` | texto | sí |  |
| `prendas[].excepciones[].atributoCodigo` | texto | sí |  |
| `prendas[].excepciones[].atributoNombre` | texto | sí |  |
| `prendas[].excepciones[].valorAtributoId` | texto | sí |  |
| `prendas[].excepciones[].valorCodigo` | texto | sí |  |
| `prendas[].excepciones[].valorEtiqueta` | texto | sí |  |
| `prendas[].excepciones[].motivo` | texto o null | sí |  |
| `prendas[].excepciones[].creadoEn` | fecha-hora ISO | sí |  |
| `prendas[].personalizaciones` | PersonalizacionEnGrupoRespuesta[] | sí |  |
| `prendas[].personalizaciones[].id` | texto | sí |  |
| `prendas[].personalizaciones[].prendaId` | texto | sí |  |
| `prendas[].personalizaciones[].ubicacionId` | texto | sí |  |
| `prendas[].personalizaciones[].ubicacionCodigo` | texto | sí |  |
| `prendas[].personalizaciones[].ubicacionNombre` | texto | sí |  |
| `prendas[].personalizaciones[].contenido` | texto | sí |  |
| `prendas[].personalizaciones[].creadoEn` | fecha-hora ISO | sí |  |

#### `PATCH /api/participantes/{id}`



- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema UpdateParticipanteDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nombrePersona` | texto | sí | Nombre de la persona; es distinto del nombre impreso en la prenda.; ej. "Juan Carlos Pérez" |

- **Respuesta 200** (ParticipanteRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `grupoId` | texto | sí |  |
| `nombrePersona` | texto | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |

#### `DELETE /api/participantes/{id}`

Elimina participante y prendas mientras Lista esté abierta

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`

- **Respuesta 200** (EliminacionParticipanteRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `eliminado` | booleano | sí | ej. true |

### Lista: prendas

#### `POST /api/prendas`



- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Cuerpo** (application/json, esquema CreatePrendaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `participanteId` | texto | sí |  |
| `grupoId` | texto | sí |  |
| `tallaId` | texto | no |  |
| `tallaShortId` | texto | no |  |
| `numero` | texto | no |  |
| `genero` | enum(HOMBRE / MUJER / NINO / NINA / SIN_ESPECIFICAR) | no |  |
| `tipoPrenda` | enum(VENTA / OBSEQUIO / MUESTRA) | no |  |
| `disenoId` | texto | no |  |
| `nombreEnPrenda` | texto | no |  |
| `esArquero` | booleano | no |  |
| `observaciones` | texto (máx 500) | no |  |

- **Respuesta 201** (PrendaDetalleRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `participanteId` | texto | sí |  |
| `grupoId` | texto | sí |  |
| `tipoProductoId` | texto | sí |  |
| `tallaId` | texto o null | sí |  |
| `tallaCodigo` | texto o null | sí |  |
| `tallaEtiqueta` | texto o null | sí |  |
| `tallaShortId` | texto o null | sí |  |
| `tallaShortCodigo` | texto o null | sí |  |
| `tallaShortEtiqueta` | texto o null | sí |  |
| `disenoId` | texto o null | sí |  |
| `disenoNombre` | texto o null | sí |  |
| `disenoTipoJugador` | enum(JUGADOR / ARQUERO) o null | sí |  |
| `disenoActivo` | booleano o null | sí |  |
| `nombreEnPrenda` | texto o null | sí |  |
| `numero` | texto o null | sí |  |
| `genero` | enum(HOMBRE / MUJER / NINO / NINA / SIN_ESPECIFICAR) | sí |  |
| `tipoPrenda` | enum(VENTA / OBSEQUIO / MUESTRA) | sí |  |
| `esArquero` | booleano | sí |  |
| `politicaNumeracion` | enum(LIBRE / UNICA) | sí |  |
| `observaciones` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `excepciones` | ExcepcionEnGrupoRespuesta[] | sí |  |
| `excepciones[].id` | texto | sí |  |
| `excepciones[].prendaId` | texto | sí |  |
| `excepciones[].atributoId` | texto | sí |  |
| `excepciones[].atributoCodigo` | texto | sí |  |
| `excepciones[].atributoNombre` | texto | sí |  |
| `excepciones[].valorAtributoId` | texto | sí |  |
| `excepciones[].valorCodigo` | texto | sí |  |
| `excepciones[].valorEtiqueta` | texto | sí |  |
| `excepciones[].motivo` | texto o null | sí |  |
| `excepciones[].creadoEn` | fecha-hora ISO | sí |  |
| `personalizaciones` | PersonalizacionEnGrupoRespuesta[] | sí |  |
| `personalizaciones[].id` | texto | sí |  |
| `personalizaciones[].prendaId` | texto | sí |  |
| `personalizaciones[].ubicacionId` | texto | sí |  |
| `personalizaciones[].ubicacionCodigo` | texto | sí |  |
| `personalizaciones[].ubicacionNombre` | texto | sí |  |
| `personalizaciones[].contenido` | texto | sí |  |
| `personalizaciones[].creadoEn` | fecha-hora ISO | sí |  |
| `participante` | ParticipanteDePrendaRespuesta | sí |  |
| `participante.id` | texto | sí |  |
| `participante.nombrePersona` | texto | sí |  |
| `grupo` | GrupoDePrendaRespuesta | sí |  |
| `grupo.id` | texto | sí |  |
| `grupo.pedidoId` | texto | sí |  |
| `grupo.nombre` | texto | sí |  |
| `grupo.cantidadContratada` | número | sí |  |
| `grupo.tipoProductoId` | texto | sí |  |
| `grupo.tipoProductoCodigo` | texto | sí |  |
| `grupo.tipoProductoNombre` | texto | sí |  |

#### `GET /api/prendas/{id}`



- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `id`

- **Respuesta 200** (PrendaDetalleRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `participanteId` | texto | sí |  |
| `grupoId` | texto | sí |  |
| `tipoProductoId` | texto | sí |  |
| `tallaId` | texto o null | sí |  |
| `tallaCodigo` | texto o null | sí |  |
| `tallaEtiqueta` | texto o null | sí |  |
| `tallaShortId` | texto o null | sí |  |
| `tallaShortCodigo` | texto o null | sí |  |
| `tallaShortEtiqueta` | texto o null | sí |  |
| `disenoId` | texto o null | sí |  |
| `disenoNombre` | texto o null | sí |  |
| `disenoTipoJugador` | enum(JUGADOR / ARQUERO) o null | sí |  |
| `disenoActivo` | booleano o null | sí |  |
| `nombreEnPrenda` | texto o null | sí |  |
| `numero` | texto o null | sí |  |
| `genero` | enum(HOMBRE / MUJER / NINO / NINA / SIN_ESPECIFICAR) | sí |  |
| `tipoPrenda` | enum(VENTA / OBSEQUIO / MUESTRA) | sí |  |
| `esArquero` | booleano | sí |  |
| `politicaNumeracion` | enum(LIBRE / UNICA) | sí |  |
| `observaciones` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `excepciones` | ExcepcionEnGrupoRespuesta[] | sí |  |
| `excepciones[].id` | texto | sí |  |
| `excepciones[].prendaId` | texto | sí |  |
| `excepciones[].atributoId` | texto | sí |  |
| `excepciones[].atributoCodigo` | texto | sí |  |
| `excepciones[].atributoNombre` | texto | sí |  |
| `excepciones[].valorAtributoId` | texto | sí |  |
| `excepciones[].valorCodigo` | texto | sí |  |
| `excepciones[].valorEtiqueta` | texto | sí |  |
| `excepciones[].motivo` | texto o null | sí |  |
| `excepciones[].creadoEn` | fecha-hora ISO | sí |  |
| `personalizaciones` | PersonalizacionEnGrupoRespuesta[] | sí |  |
| `personalizaciones[].id` | texto | sí |  |
| `personalizaciones[].prendaId` | texto | sí |  |
| `personalizaciones[].ubicacionId` | texto | sí |  |
| `personalizaciones[].ubicacionCodigo` | texto | sí |  |
| `personalizaciones[].ubicacionNombre` | texto | sí |  |
| `personalizaciones[].contenido` | texto | sí |  |
| `personalizaciones[].creadoEn` | fecha-hora ISO | sí |  |
| `participante` | ParticipanteDePrendaRespuesta | sí |  |
| `participante.id` | texto | sí |  |
| `participante.nombrePersona` | texto | sí |  |
| `grupo` | GrupoDePrendaRespuesta | sí |  |
| `grupo.id` | texto | sí |  |
| `grupo.pedidoId` | texto | sí |  |
| `grupo.nombre` | texto | sí |  |
| `grupo.cantidadContratada` | número | sí |  |
| `grupo.tipoProductoId` | texto | sí |  |
| `grupo.tipoProductoCodigo` | texto | sí |  |
| `grupo.tipoProductoNombre` | texto | sí |  |

#### `PATCH /api/prendas/{id}`



- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema UpdateFichaMinimaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `tallaId` | texto | no |  |
| `tallaShortId` | texto | no |  |
| `numero` | texto | no |  |
| `genero` | enum(HOMBRE / MUJER / NINO / NINA / SIN_ESPECIFICAR) | no |  |
| `nombreEnPrenda` | texto | no |  |
| `disenoId` | texto | no |  |
| `tipoPrenda` | enum(VENTA / OBSEQUIO / MUESTRA) | no |  |
| `esArquero` | booleano | no |  |
| `observaciones` | texto (máx 500) | no |  |

- **Respuesta 200** (PrendaDetalleRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `participanteId` | texto | sí |  |
| `grupoId` | texto | sí |  |
| `tipoProductoId` | texto | sí |  |
| `tallaId` | texto o null | sí |  |
| `tallaCodigo` | texto o null | sí |  |
| `tallaEtiqueta` | texto o null | sí |  |
| `tallaShortId` | texto o null | sí |  |
| `tallaShortCodigo` | texto o null | sí |  |
| `tallaShortEtiqueta` | texto o null | sí |  |
| `disenoId` | texto o null | sí |  |
| `disenoNombre` | texto o null | sí |  |
| `disenoTipoJugador` | enum(JUGADOR / ARQUERO) o null | sí |  |
| `disenoActivo` | booleano o null | sí |  |
| `nombreEnPrenda` | texto o null | sí |  |
| `numero` | texto o null | sí |  |
| `genero` | enum(HOMBRE / MUJER / NINO / NINA / SIN_ESPECIFICAR) | sí |  |
| `tipoPrenda` | enum(VENTA / OBSEQUIO / MUESTRA) | sí |  |
| `esArquero` | booleano | sí |  |
| `politicaNumeracion` | enum(LIBRE / UNICA) | sí |  |
| `observaciones` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `excepciones` | ExcepcionEnGrupoRespuesta[] | sí |  |
| `excepciones[].id` | texto | sí |  |
| `excepciones[].prendaId` | texto | sí |  |
| `excepciones[].atributoId` | texto | sí |  |
| `excepciones[].atributoCodigo` | texto | sí |  |
| `excepciones[].atributoNombre` | texto | sí |  |
| `excepciones[].valorAtributoId` | texto | sí |  |
| `excepciones[].valorCodigo` | texto | sí |  |
| `excepciones[].valorEtiqueta` | texto | sí |  |
| `excepciones[].motivo` | texto o null | sí |  |
| `excepciones[].creadoEn` | fecha-hora ISO | sí |  |
| `personalizaciones` | PersonalizacionEnGrupoRespuesta[] | sí |  |
| `personalizaciones[].id` | texto | sí |  |
| `personalizaciones[].prendaId` | texto | sí |  |
| `personalizaciones[].ubicacionId` | texto | sí |  |
| `personalizaciones[].ubicacionCodigo` | texto | sí |  |
| `personalizaciones[].ubicacionNombre` | texto | sí |  |
| `personalizaciones[].contenido` | texto | sí |  |
| `personalizaciones[].creadoEn` | fecha-hora ISO | sí |  |
| `participante` | ParticipanteDePrendaRespuesta | sí |  |
| `participante.id` | texto | sí |  |
| `participante.nombrePersona` | texto | sí |  |
| `grupo` | GrupoDePrendaRespuesta | sí |  |
| `grupo.id` | texto | sí |  |
| `grupo.pedidoId` | texto | sí |  |
| `grupo.nombre` | texto | sí |  |
| `grupo.cantidadContratada` | número | sí |  |
| `grupo.tipoProductoId` | texto | sí |  |
| `grupo.tipoProductoCodigo` | texto | sí |  |
| `grupo.tipoProductoNombre` | texto | sí |  |

#### `DELETE /api/prendas/{id}`



- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`

- **Respuesta 200** (EliminacionPrendaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `eliminado` | booleano | sí | ej. true |

#### `POST /api/grupos/{grupoId}/prendas/carga-masiva`



- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `grupoId`
- **Cuerpo** (application/json, esquema CargaMasivaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `filas` | CargaMasivaFilaDto[] | sí |  |
| `filas[].nombre` | texto | sí |  |
| `filas[].apodo` | texto | no |  |
| `filas[].talla` | texto | no |  |
| `filas[].tallaShort` | texto | no |  |
| `filas[].numero` | texto | no |  |
| `filas[].genero` | enum(HOMBRE / MUJER / NINO / NINA / SIN_ESPECIFICAR) | no |  |
| `filas[].tipoPrenda` | enum(VENTA / OBSEQUIO / MUESTRA) | no |  |
| `filas[].disenoId` | texto | no |  |
| `filas[].esArquero` | booleano | no |  |
| `filas[].observaciones` | texto (máx 500) | no |  |

- **Respuesta 201** (CargaMasivaPrendasRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `grupoId` | texto | sí |  |
| `creados` | PrendaCreadaMasivamenteRespuesta[] | sí |  |
| `creados[].participanteId` | texto | sí |  |
| `creados[].prendaId` | texto | sí |  |

#### `GET /api/pedidos/{pedidoId}/diagnostico-cierre-lista`



- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 200** (DiagnosticoCierreListaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `pedidoId` | texto | sí |  |
| `pedidoCodigo` | texto | sí |  |
| `aptoParaCierre` | booleano | sí |  |
| `alertasBloqueantes` | AlertaCierreListaRespuesta[] | sí |  |
| `alertasBloqueantes[].codigo` | texto | sí |  |
| `alertasBloqueantes[].grupoId` | texto | sí |  |
| `alertasBloqueantes[].participanteId` | texto | no |  |
| `alertasBloqueantes[].prendaId` | texto | no |  |
| `avisos` | AvisoCierreListaRespuesta[] | sí | Avisos que no impiden cerrar la Lista |
| `avisos[].codigo` | texto | sí | ej. REGALO_PENDIENTE |
| `avisos[].mensaje` | texto | sí |  |

#### `GET /api/pedidos/{pedidoId}/resumen-produccion`



- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 200** (ResumenProduccionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `pedidoId` | texto | sí |  |
| `totalPrendas` | número | sí |  |
| `camisetas` | número | sí |  |
| `shorts` | número | sí |  |
| `paresMedias` | número | sí |  |
| `faldas` | número | sí |  |
| `regalo` | ResumenRegaloRespuesta | sí |  |
| `regalo.pideRegalo` | booleano | sí |  |
| `regalo.banderolaLargoCm` | número o null | sí | Largo de la banderola de regalo en cm; null si el pedido no pide regalo; ej. 180 |
| `regalo.banderolaAnchoCm` | número o null | sí | Ancho de la banderola de regalo en cm; null si el pedido no pide regalo; ej. 100 |
| `regalo.prendasQueSuman` | número | sí | Camisetas sueltas, shorts y faldas de venta que suman para la docena del regalo |
| `regalo.camisetasQueCorresponden` | número | sí | Camisetas de regalo que corresponden: una por cada 12 prendas que suman |
| `regalo.camisetasRegistradas` | número | sí | Camisetas de obsequio registradas en la Lista |

#### `GET /api/prendas/{id}/valores-efectivos`



- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `id`

- **Respuesta 200** (ValoresEfectivosPrendaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `prendaId` | texto | sí |  |
| `valores` | ValorEfectivoPrendaRespuesta[] | sí |  |
| `valores[].atributoId` | texto | sí |  |
| `valores[].atributoCodigo` | texto | sí |  |
| `valores[].atributoNombre` | texto | sí |  |
| `valores[].valorAtributoId` | texto | sí |  |
| `valores[].valorCodigo` | texto | sí |  |
| `valores[].valorEtiqueta` | texto | sí |  |
| `valores[].fuente` | enum(DISENO / GRUPO / EXCEPCION) | sí | GRUPO es el corte del grupo; una excepción de prenda lo reemplaza |

### Lista: excepciones de prenda

#### `POST /api/excepciones-prenda`



- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Cuerpo** (application/json, esquema CreateExcepcionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `prendaId` | texto | sí |  |
| `atributoId` | texto | sí |  |
| `valorAtributoId` | texto | sí |  |
| `motivo` | texto | no |  |

- **Respuesta 201** (ExcepcionPrendaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `prendaId` | texto | sí |  |
| `atributoId` | texto | sí |  |
| `atributoCodigo` | texto | sí |  |
| `atributoNombre` | texto | sí |  |
| `valorAtributoId` | texto | sí |  |
| `valorCodigo` | texto | sí |  |
| `valorEtiqueta` | texto | sí |  |
| `motivo` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `prenda` | PrendaDeExcepcionRespuesta o null | sí |  |
| `prenda.id` | texto | sí |  |
| `prenda.grupoId` | texto | sí |  |
| `prenda.participanteId` | texto | sí |  |

#### `PATCH /api/excepciones-prenda/{id}`



- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema ActualizarExcepcionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `valorAtributoId` | texto | no |  |
| `motivo` | texto | no |  |

- **Respuesta 200** (ExcepcionPrendaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `prendaId` | texto | sí |  |
| `atributoId` | texto | sí |  |
| `atributoCodigo` | texto | sí |  |
| `atributoNombre` | texto | sí |  |
| `valorAtributoId` | texto | sí |  |
| `valorCodigo` | texto | sí |  |
| `valorEtiqueta` | texto | sí |  |
| `motivo` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `prenda` | PrendaDeExcepcionRespuesta o null | sí |  |
| `prenda.id` | texto | sí |  |
| `prenda.grupoId` | texto | sí |  |
| `prenda.participanteId` | texto | sí |  |

#### `DELETE /api/excepciones-prenda/{id}`



- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`

- **Respuesta 200** (EliminacionExcepcionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `eliminado` | booleano | sí | ej. true |

#### `GET /api/pedidos/{pedidoId}/excepciones/resumen`



- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 200** (ExcepcionPrendaRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `prendaId` | texto | sí |  |
| `atributoId` | texto | sí |  |
| `atributoCodigo` | texto | sí |  |
| `atributoNombre` | texto | sí |  |
| `valorAtributoId` | texto | sí |  |
| `valorCodigo` | texto | sí |  |
| `valorEtiqueta` | texto | sí |  |
| `motivo` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `prenda` | PrendaDeExcepcionRespuesta o null | sí |  |
| `prenda.id` | texto | sí |  |
| `prenda.grupoId` | texto | sí |  |
| `prenda.participanteId` | texto | sí |  |

### Lista: personalizaciones

#### `POST /api/personalizaciones`



- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Cuerpo** (application/json, esquema CreatePersonalizacionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `prendaId` | texto | sí |  |
| `ubicacionId` | texto | sí |  |
| `contenido` | texto | sí |  |

- **Respuesta 201** (PersonalizacionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `prendaId` | texto | sí |  |
| `ubicacionId` | texto | sí |  |
| `ubicacionCodigo` | texto | sí |  |
| `ubicacionNombre` | texto | sí |  |
| `contenido` | texto | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |

#### `POST /api/grupos/{grupoId}/personalizaciones`



- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `grupoId`
- **Cuerpo** (application/json, esquema AplicarPersonalizacionGrupoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `ubicacionId` | texto | sí |  |
| `contenido` | texto | sí |  |
| `disenoId` | texto | no |  |
| `reemplazar` | booleano | no |  |

- **Respuesta 201** (AplicacionPersonalizacionGrupoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `grupoId` | texto | sí |  |
| `ubicacionId` | texto | sí |  |
| `creadas` | número | sí | Prendas que no tenían la ubicación y la recibieron |
| `actualizadas` | número | sí | Prendas cuyo contenido se reemplazó; solo con reemplazar |
| `omitidas` | número | sí | Prendas que se dejaron como estaban |

#### `PATCH /api/personalizaciones/{id}`



- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema ActualizarPersonalizacionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `ubicacionId` | texto | no |  |
| `contenido` | texto | no |  |

- **Respuesta 200** (PersonalizacionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `prendaId` | texto | sí |  |
| `ubicacionId` | texto | sí |  |
| `ubicacionCodigo` | texto | sí |  |
| `ubicacionNombre` | texto | sí |  |
| `contenido` | texto | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |

#### `DELETE /api/personalizaciones/{id}`



- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`

- **Respuesta 200** (EliminacionPersonalizacionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `eliminado` | booleano | sí | ej. true |

### Lista: enlace del cliente

#### `POST /api/pedidos/{pedidoId}/enlace-cliente`

Crea o renueva el único enlace del pedido por siete días

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 201** (EnlaceClienteCreadoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `pedidoId` | texto | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `expiraEn` | fecha-hora ISO | sí |  |
| `token` | texto | sí | Token visible únicamente al crear o renovar el enlace |
| `url` | texto | sí |  |

#### `PATCH /api/pedidos/{pedidoId}/enlace-cliente/revocar`



- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 200** (RevocacionEnlaceClienteRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `pedidoId` | texto | sí |  |
| `revocados` | número | sí |  |

#### `GET /api/publico/lista/{token}`

Obtiene la Lista completa autorizada por el enlace

- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`

- **Respuesta 200** (ListaPortalClienteRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `expiraEn` | fecha-hora ISO | sí |  |
| `pedido` | PedidoPortalClienteRespuesta | sí |  |
| `pedido.id` | texto | sí |  |
| `pedido.codigo` | texto | sí |  |
| `pedido.estado` | texto | sí |  |
| `grupos` | GrupoPortalRespuesta[] | sí |  |
| `grupos[].id` | texto | sí |  |
| `grupos[].nombre` | texto | sí |  |
| `grupos[].tipoProductoId` | texto | sí |  |
| `grupos[].tipoProductoCodigo` | texto | sí |  |
| `grupos[].tipoProductoNombre` | texto | sí |  |
| `grupos[].cantidadContratada` | número | sí |  |
| `grupos[].politicaNumeracion` | enum(LIBRE / UNICA) | sí |  |
| `grupos[].observaciones` | texto o null | sí |  |
| `grupos[].participantes` | ParticipantePortalRespuesta[] | sí |  |
| `grupos[].participantes[].id` | texto | sí |  |
| `grupos[].participantes[].grupoId` | texto | sí |  |
| `grupos[].participantes[].nombrePersona` | texto | sí |  |
| `grupos[].participantes[].prendas` | PrendaPortalRespuesta[] | sí |  |
| `disenos` | DisenoPortalRespuesta[] | sí | Diseños activos del pedido, para elegir uno al agregar una prenda |
| `disenos[].id` | texto | sí |  |
| `disenos[].nombre` | texto | sí |  |
| `disenos[].tipoJugador` | enum(JUGADOR / ARQUERO) | sí |  |
| `disenos[].versionAprobadaId` | texto o null | sí | `null` si aún no tiene versión aprobada |
| `disenos[].tiposProductoIds` | texto[] | sí | Tipos de producto donde el diseño puede usarse |

#### `GET /api/publico/lista/{token}/catalogos/tallas`

Tallas activas de los productos del pedido, autorizadas por el enlace

- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`
- **Parámetros de consulta:** `tipoProductoId` (opcional). Solo se devuelven tallas de los tipos de producto que usan los grupos del pedido; con un producto ajeno la lista llega vacía.

- **Respuesta 200** (`TallaRespuesta[]`):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `tipoProductoId` | texto | sí |  |
| `codigo` | texto | sí |  |
| `etiqueta` | texto | sí |  |
| `orden` | número | sí |  |
| `activo` | booleano | sí | Siempre `true` |

- **Errores posibles:** 404 (token inexistente), 410 (enlace vencido o revocado, o pedido sin edición).

#### `GET /api/publico/lista/{token}/catalogos/ubicaciones`

Ubicaciones de personalización activas, autorizadas por el enlace

- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`

- **Respuesta 200** (`UbicacionRespuesta[]`):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí |  |
| `nombre` | texto | sí |  |
| `orden` | número | sí |  |
| `activo` | booleano | sí | Siempre `true` |
| `tiposProductoIds` | texto[] | sí | Tipos de producto donde la ubicación es compatible |

- **Errores posibles:** 404, 410.

#### `GET /api/publico/lista/{token}/catalogos/atributos`

Atributos activos con sus valores activos, autorizados por el enlace

- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`

- **Respuesta 200** (`AtributoRespuesta[]`):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí |  |
| `nombre` | texto | sí |  |
| `obligatorio` | booleano | sí |  |
| `criticoProduccion` | booleano | sí |  |
| `orden` | número | sí |  |
| `activo` | booleano | sí | Siempre `true` |
| `valores` | ValorAtributoRespuesta[] | sí | Solo valores activos |
| `valores[].id` | texto | sí |  |
| `valores[].atributoId` | texto | sí |  |
| `valores[].codigo` | texto | sí |  |
| `valores[].etiqueta` | texto | sí |  |
| `valores[].orden` | número | sí |  |
| `valores[].activo` | booleano | sí | Siempre `true` |

- **Errores posibles:** 404, 410.

#### `GET /api/publico/lista/{token}/disenos`

Diseños activos del pedido, autorizados por el enlace

- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`

- **Respuesta 200** (`DisenoPortalRespuesta[]`): los mismos campos que `disenos[]` de `GET /api/publico/lista/{token}`.

- **Errores posibles:** 404, 410.

Estas cuatro lecturas se verificaron el 2026-10-28 con un enlace real (200 vigente, 404 token falso, 410 tras revocar). El filtro de tallas por producto del pedido solo está cubierto por prueba unitaria.

#### `GET /api/publico/lista/{token}/disenos/versiones/{versionId}/imagen`



- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`, `versionId`

- **Respuesta 200** (ImagenMockupPortalRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `url` | texto | sí |  |
| `expiraEnSegundos` | número | sí |  |

#### `POST /api/publico/lista/{token}/confirmar`



- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`

- **Respuesta 201** (ConfirmacionListaPortalRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `pedido` | PedidoPortalClienteRespuesta | sí |  |
| `pedido.id` | texto | sí |  |
| `pedido.codigo` | texto | sí |  |
| `pedido.estado` | texto | sí |  |
| `bloque` | texto | sí | ej. "LISTA" |
| `estado` | texto | sí | ej. "CERRADO" |
| `canal` | texto | sí | ej. "CLIENTE_ENLACE" |
| `versionId` | texto | sí |  |

#### `POST /api/publico/lista/{token}/grupos/{grupoId}/participantes`



- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`, `grupoId`
- **Cuerpo** (application/json, esquema CreateParticipanteDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nombrePersona` | texto | sí | ej. "Juan Carlos Pérez" |

- **Respuesta 201** (ParticipantePortalRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `grupoId` | texto | sí |  |
| `nombrePersona` | texto | sí |  |
| `prendas` | PrendaPortalRespuesta[] | sí |  |
| `prendas[].id` | texto | sí |  |
| `prendas[].participanteId` | texto | sí |  |
| `prendas[].grupoId` | texto | sí |  |
| `prendas[].tipoProductoId` | texto | sí |  |
| `prendas[].tallaId` | texto o null | sí |  |
| `prendas[].tallaCodigo` | texto o null | sí |  |
| `prendas[].tallaShortId` | texto o null | sí |  |
| `prendas[].tallaShortCodigo` | texto o null | sí |  |
| `prendas[].disenoId` | texto o null | sí |  |
| `prendas[].disenoNombre` | texto o null | sí |  |
| `prendas[].disenoTipoJugador` | enum(JUGADOR / ARQUERO) o null | sí |  |
| `prendas[].versionAprobadaId` | texto o null | sí |  |
| `prendas[].nombreEnPrenda` | texto o null | sí |  |
| `prendas[].numero` | texto o null | sí |  |
| `prendas[].genero` | enum(HOMBRE / MUJER / NINO / NINA / SIN_ESPECIFICAR) | sí |  |
| `prendas[].tipoPrenda` | enum(VENTA / OBSEQUIO / MUESTRA) | sí |  |
| `prendas[].esArquero` | booleano | sí |  |
| `prendas[].politicaNumeracion` | enum(LIBRE / UNICA) | sí |  |
| `prendas[].excepciones` | ExcepcionPortalRespuesta[] | sí |  |
| `prendas[].excepciones[].id` | texto | sí |  |
| `prendas[].excepciones[].prendaId` | texto | sí |  |
| `prendas[].excepciones[].atributoId` | texto | sí |  |
| `prendas[].excepciones[].valorAtributoId` | texto | sí |  |
| `prendas[].excepciones[].motivo` | texto o null | sí |  |
| `prendas[].excepciones[].atributoCodigo` | texto | no |  |
| `prendas[].excepciones[].atributoNombre` | texto | no |  |
| `prendas[].excepciones[].valorCodigo` | texto | no |  |
| `prendas[].excepciones[].valorEtiqueta` | texto | no |  |
| `prendas[].personalizaciones` | PersonalizacionPortalRespuesta[] | sí |  |
| `prendas[].personalizaciones[].id` | texto | sí |  |
| `prendas[].personalizaciones[].prendaId` | texto | sí |  |
| `prendas[].personalizaciones[].ubicacionId` | texto | sí |  |
| `prendas[].personalizaciones[].contenido` | texto | sí |  |
| `prendas[].personalizaciones[].ubicacionCodigo` | texto | no |  |
| `prendas[].personalizaciones[].ubicacionNombre` | texto | no |  |

#### `PATCH /api/publico/lista/{token}/participantes/{id}`



- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`, `id`
- **Cuerpo** (application/json, esquema UpdateParticipanteDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nombrePersona` | texto | sí | Nombre de la persona; es distinto del nombre impreso en la prenda.; ej. "Juan Carlos Pérez" |

- **Respuesta 200** (ParticipantePortalRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `grupoId` | texto | sí |  |
| `nombrePersona` | texto | sí |  |
| `prendas` | PrendaPortalRespuesta[] | sí |  |
| `prendas[].id` | texto | sí |  |
| `prendas[].participanteId` | texto | sí |  |
| `prendas[].grupoId` | texto | sí |  |
| `prendas[].tipoProductoId` | texto | sí |  |
| `prendas[].tallaId` | texto o null | sí |  |
| `prendas[].tallaCodigo` | texto o null | sí |  |
| `prendas[].tallaShortId` | texto o null | sí |  |
| `prendas[].tallaShortCodigo` | texto o null | sí |  |
| `prendas[].disenoId` | texto o null | sí |  |
| `prendas[].disenoNombre` | texto o null | sí |  |
| `prendas[].disenoTipoJugador` | enum(JUGADOR / ARQUERO) o null | sí |  |
| `prendas[].versionAprobadaId` | texto o null | sí |  |
| `prendas[].nombreEnPrenda` | texto o null | sí |  |
| `prendas[].numero` | texto o null | sí |  |
| `prendas[].genero` | enum(HOMBRE / MUJER / NINO / NINA / SIN_ESPECIFICAR) | sí |  |
| `prendas[].tipoPrenda` | enum(VENTA / OBSEQUIO / MUESTRA) | sí |  |
| `prendas[].esArquero` | booleano | sí |  |
| `prendas[].politicaNumeracion` | enum(LIBRE / UNICA) | sí |  |
| `prendas[].excepciones` | ExcepcionPortalRespuesta[] | sí |  |
| `prendas[].excepciones[].id` | texto | sí |  |
| `prendas[].excepciones[].prendaId` | texto | sí |  |
| `prendas[].excepciones[].atributoId` | texto | sí |  |
| `prendas[].excepciones[].valorAtributoId` | texto | sí |  |
| `prendas[].excepciones[].motivo` | texto o null | sí |  |
| `prendas[].excepciones[].atributoCodigo` | texto | no |  |
| `prendas[].excepciones[].atributoNombre` | texto | no |  |
| `prendas[].excepciones[].valorCodigo` | texto | no |  |
| `prendas[].excepciones[].valorEtiqueta` | texto | no |  |
| `prendas[].personalizaciones` | PersonalizacionPortalRespuesta[] | sí |  |
| `prendas[].personalizaciones[].id` | texto | sí |  |
| `prendas[].personalizaciones[].prendaId` | texto | sí |  |
| `prendas[].personalizaciones[].ubicacionId` | texto | sí |  |
| `prendas[].personalizaciones[].contenido` | texto | sí |  |
| `prendas[].personalizaciones[].ubicacionCodigo` | texto | no |  |
| `prendas[].personalizaciones[].ubicacionNombre` | texto | no |  |

#### `DELETE /api/publico/lista/{token}/participantes/{id}`



- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`, `id`

- **Respuesta 200** (EliminacionPortalRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `eliminado` | booleano | sí | ej. true |

#### `POST /api/publico/lista/{token}/prendas`



- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`
- **Cuerpo** (application/json, esquema CreatePrendaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `participanteId` | texto | sí |  |
| `grupoId` | texto | sí |  |
| `tallaId` | texto | no |  |
| `tallaShortId` | texto | no |  |
| `numero` | texto | no |  |
| `genero` | enum(HOMBRE / MUJER / NINO / NINA / SIN_ESPECIFICAR) | no |  |
| `tipoPrenda` | enum(VENTA / OBSEQUIO / MUESTRA) | no |  |
| `disenoId` | texto | no |  |
| `nombreEnPrenda` | texto | no |  |
| `esArquero` | booleano | no |  |
| `observaciones` | texto (máx 500) | no |  |

- **Respuesta 201** (PrendaPortalRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `participanteId` | texto | sí |  |
| `grupoId` | texto | sí |  |
| `tipoProductoId` | texto | sí |  |
| `tallaId` | texto o null | sí |  |
| `tallaCodigo` | texto o null | sí |  |
| `tallaShortId` | texto o null | sí |  |
| `tallaShortCodigo` | texto o null | sí |  |
| `disenoId` | texto o null | sí |  |
| `disenoNombre` | texto o null | sí |  |
| `disenoTipoJugador` | enum(JUGADOR / ARQUERO) o null | sí |  |
| `versionAprobadaId` | texto o null | sí |  |
| `nombreEnPrenda` | texto o null | sí |  |
| `numero` | texto o null | sí |  |
| `genero` | enum(HOMBRE / MUJER / NINO / NINA / SIN_ESPECIFICAR) | sí |  |
| `tipoPrenda` | enum(VENTA / OBSEQUIO / MUESTRA) | sí |  |
| `esArquero` | booleano | sí |  |
| `politicaNumeracion` | enum(LIBRE / UNICA) | sí |  |
| `excepciones` | ExcepcionPortalRespuesta[] | sí |  |
| `excepciones[].id` | texto | sí |  |
| `excepciones[].prendaId` | texto | sí |  |
| `excepciones[].atributoId` | texto | sí |  |
| `excepciones[].valorAtributoId` | texto | sí |  |
| `excepciones[].motivo` | texto o null | sí |  |
| `excepciones[].atributoCodigo` | texto | no |  |
| `excepciones[].atributoNombre` | texto | no |  |
| `excepciones[].valorCodigo` | texto | no |  |
| `excepciones[].valorEtiqueta` | texto | no |  |
| `personalizaciones` | PersonalizacionPortalRespuesta[] | sí |  |
| `personalizaciones[].id` | texto | sí |  |
| `personalizaciones[].prendaId` | texto | sí |  |
| `personalizaciones[].ubicacionId` | texto | sí |  |
| `personalizaciones[].contenido` | texto | sí |  |
| `personalizaciones[].ubicacionCodigo` | texto | no |  |
| `personalizaciones[].ubicacionNombre` | texto | no |  |

#### `PATCH /api/publico/lista/{token}/prendas/{id}`



- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`, `id`
- **Cuerpo** (application/json, esquema UpdateFichaMinimaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `tallaId` | texto | no |  |
| `tallaShortId` | texto | no |  |
| `numero` | texto | no |  |
| `genero` | enum(HOMBRE / MUJER / NINO / NINA / SIN_ESPECIFICAR) | no |  |
| `nombreEnPrenda` | texto | no |  |
| `disenoId` | texto | no |  |
| `tipoPrenda` | enum(VENTA / OBSEQUIO / MUESTRA) | no |  |
| `esArquero` | booleano | no |  |
| `observaciones` | texto (máx 500) | no |  |

- **Respuesta 200** (PrendaPortalRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `participanteId` | texto | sí |  |
| `grupoId` | texto | sí |  |
| `tipoProductoId` | texto | sí |  |
| `tallaId` | texto o null | sí |  |
| `tallaCodigo` | texto o null | sí |  |
| `tallaShortId` | texto o null | sí |  |
| `tallaShortCodigo` | texto o null | sí |  |
| `disenoId` | texto o null | sí |  |
| `disenoNombre` | texto o null | sí |  |
| `disenoTipoJugador` | enum(JUGADOR / ARQUERO) o null | sí |  |
| `versionAprobadaId` | texto o null | sí |  |
| `nombreEnPrenda` | texto o null | sí |  |
| `numero` | texto o null | sí |  |
| `genero` | enum(HOMBRE / MUJER / NINO / NINA / SIN_ESPECIFICAR) | sí |  |
| `tipoPrenda` | enum(VENTA / OBSEQUIO / MUESTRA) | sí |  |
| `esArquero` | booleano | sí |  |
| `politicaNumeracion` | enum(LIBRE / UNICA) | sí |  |
| `excepciones` | ExcepcionPortalRespuesta[] | sí |  |
| `excepciones[].id` | texto | sí |  |
| `excepciones[].prendaId` | texto | sí |  |
| `excepciones[].atributoId` | texto | sí |  |
| `excepciones[].valorAtributoId` | texto | sí |  |
| `excepciones[].motivo` | texto o null | sí |  |
| `excepciones[].atributoCodigo` | texto | no |  |
| `excepciones[].atributoNombre` | texto | no |  |
| `excepciones[].valorCodigo` | texto | no |  |
| `excepciones[].valorEtiqueta` | texto | no |  |
| `personalizaciones` | PersonalizacionPortalRespuesta[] | sí |  |
| `personalizaciones[].id` | texto | sí |  |
| `personalizaciones[].prendaId` | texto | sí |  |
| `personalizaciones[].ubicacionId` | texto | sí |  |
| `personalizaciones[].contenido` | texto | sí |  |
| `personalizaciones[].ubicacionCodigo` | texto | no |  |
| `personalizaciones[].ubicacionNombre` | texto | no |  |

#### `DELETE /api/publico/lista/{token}/prendas/{id}`



- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`, `id`

- **Respuesta 200** (EliminacionPortalRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `eliminado` | booleano | sí | ej. true |

#### `POST /api/publico/lista/{token}/excepciones`



- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`
- **Cuerpo** (application/json, esquema CreateExcepcionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `prendaId` | texto | sí |  |
| `atributoId` | texto | sí |  |
| `valorAtributoId` | texto | sí |  |
| `motivo` | texto | no |  |

- **Respuesta 201** (ExcepcionPortalRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `prendaId` | texto | sí |  |
| `atributoId` | texto | sí |  |
| `valorAtributoId` | texto | sí |  |
| `motivo` | texto o null | sí |  |
| `atributoCodigo` | texto | no |  |
| `atributoNombre` | texto | no |  |
| `valorCodigo` | texto | no |  |
| `valorEtiqueta` | texto | no |  |

#### `PATCH /api/publico/lista/{token}/excepciones/{id}`



- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`, `id`
- **Cuerpo** (application/json, esquema ActualizarExcepcionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `valorAtributoId` | texto | no |  |
| `motivo` | texto | no |  |

- **Respuesta 200** (ExcepcionPortalRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `prendaId` | texto | sí |  |
| `atributoId` | texto | sí |  |
| `valorAtributoId` | texto | sí |  |
| `motivo` | texto o null | sí |  |
| `atributoCodigo` | texto | no |  |
| `atributoNombre` | texto | no |  |
| `valorCodigo` | texto | no |  |
| `valorEtiqueta` | texto | no |  |

#### `DELETE /api/publico/lista/{token}/excepciones/{id}`



- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`, `id`

- **Respuesta 200** (EliminacionPortalRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `eliminado` | booleano | sí | ej. true |

#### `POST /api/publico/lista/{token}/personalizaciones`



- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`
- **Cuerpo** (application/json, esquema CreatePersonalizacionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `prendaId` | texto | sí |  |
| `ubicacionId` | texto | sí |  |
| `contenido` | texto | sí |  |

- **Respuesta 201** (PersonalizacionPortalRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `prendaId` | texto | sí |  |
| `ubicacionId` | texto | sí |  |
| `contenido` | texto | sí |  |
| `ubicacionCodigo` | texto | no |  |
| `ubicacionNombre` | texto | no |  |

#### `PATCH /api/publico/lista/{token}/personalizaciones/{id}`



- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`, `id`
- **Cuerpo** (application/json, esquema ActualizarPersonalizacionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `ubicacionId` | texto | no |  |
| `contenido` | texto | no |  |

- **Respuesta 200** (PersonalizacionPortalRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `prendaId` | texto | sí |  |
| `ubicacionId` | texto | sí |  |
| `contenido` | texto | sí |  |
| `ubicacionCodigo` | texto | no |  |
| `ubicacionNombre` | texto | no |  |

#### `DELETE /api/publico/lista/{token}/personalizaciones/{id}`



- **Quién puede llamarlo:** Público: se autoriza con el token del enlace, sin JWT
- **Parámetros de ruta:** `token`, `id`

- **Respuesta 200** (EliminacionPortalRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `eliminado` | booleano | sí | ej. true |

### Lista: documentos fuente

#### `POST /api/pedidos/{pedidoId}/documentos-fuente`

Sube un documento fuente a almacenamiento privado y conserva su historial

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 201** (DocumentoFuenteRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `tipo` | enum(PDF / EXCEL / IMAGEN / OTRO) | sí |  |
| `nombreOriginal` | texto | sí |  |
| `mimeType` | texto o null | sí |  |
| `nota` | texto o null | sí |  |
| `guardadoPorNombre` | texto o null | sí |  |
| `guardadoEn` | fecha-hora ISO | sí |  |

#### `GET /api/pedidos/{pedidoId}/documentos-fuente`



- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 200** (DocumentoFuenteRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `tipo` | enum(PDF / EXCEL / IMAGEN / OTRO) | sí |  |
| `nombreOriginal` | texto | sí |  |
| `mimeType` | texto o null | sí |  |
| `nota` | texto o null | sí |  |
| `guardadoPorNombre` | texto o null | sí |  |
| `guardadoEn` | fecha-hora ISO | sí |  |

#### `GET /api/pedidos/{pedidoId}/documentos-fuente/{id}/descarga`



- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `pedidoId`, `id`

- **Respuesta 200** (DescargaDocumentoFuenteRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `url` | texto | sí |  |
| `expiraEnSegundos` | número | sí | ej. 300 |

### Diseño, versiones, colores y configuración

#### `POST /api/pedidos/{pedidoId}/disenos`



- **Quién puede llamarlo:** ADMINISTRADOR, DISENO
- **Parámetros de ruta:** `pedidoId`
- **Cuerpo** (application/json, esquema CrearDisenoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nombre` | texto | sí |  |
| `tipoJugador` | objeto | sí |  |
| `tipoProductoIds` | texto[] | sí |  |

- **Respuesta 201** (DisenoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `nombre` | texto | sí |  |
| `tipoJugador` | enum(JUGADOR / ARQUERO) | sí |  |
| `activo` | booleano | sí |  |
| `versionAprobadaId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `productosCompatibles` | ProductoCompatibleDisenoRespuesta[] | sí |  |
| `productosCompatibles[].tipoProductoId` | texto | sí |  |
| `productosCompatibles[].codigo` | texto | sí |  |
| `productosCompatibles[].nombre` | texto | sí |  |
| `productosCompatibles[].activo` | booleano | sí |  |
| `configuracion` | ConfiguracionDisenoRespuesta o null | sí |  |
| `configuracion.id` | texto | sí |  |
| `configuracion.valores` | ValorConfiguracionDisenoRespuesta[] | sí |  |
| `configuracion.valores[].id` | texto | sí |  |
| `configuracion.valores[].atributoId` | texto | sí |  |
| `configuracion.valores[].atributoCodigo` | texto | sí |  |
| `configuracion.valores[].atributoNombre` | texto | sí |  |
| `configuracion.valores[].valorAtributoId` | texto | sí |  |
| `configuracion.valores[].valorCodigo` | texto | sí |  |
| `configuracion.valores[].valorEtiqueta` | texto | sí |  |
| `versiones` | VersionDisenoRespuesta[] | sí |  |
| `versiones[].id` | texto | sí |  |
| `versiones[].disenoId` | texto | sí |  |
| `versiones[].numero` | número | sí |  |
| `versiones[].estado` | enum(BORRADOR / PROPUESTO / APROBADO / RECHAZADO) | sí |  |
| `versiones[].creadoEn` | fecha-hora ISO | sí |  |
| `versiones[].propuestoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].aprobadoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].canalAprobacion` | enum(WHATSAPP) o null | sí |  |
| `versiones[].rechazadoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].motivoRechazo` | texto o null | sí |  |
| `versiones[].congeladaEn` | fecha-hora ISO o null | sí |  |
| `versiones[].colores` | ColorVersionDisenoRespuesta[] | sí |  |
| `versiones[].colores[].id` | texto | sí |  |
| `versiones[].colores[].colorPedidoId` | texto | sí |  |
| `versiones[].colores[].nombre` | texto | sí |  |
| `versiones[].colores[].codigoHex` | texto o null | sí |  |
| `versiones[].colores[].referenciaFisica` | texto o null | sí |  |
| `versiones[].colores[].cmykC` | número o null | sí |  |
| `versiones[].colores[].cmykM` | número o null | sí |  |
| `versiones[].colores[].cmykY` | número o null | sí |  |
| `versiones[].colores[].cmykK` | número o null | sí |  |
| `versiones[].colores[].rol` | enum(BASE / DETALLE / CUELLO / MANGA / SHORT / OTRO) | sí |  |
| `versiones[].colores[].rolDetalle` | texto o null | sí |  |
| `versiones[].colores[].orden` | número | sí |  |

#### `GET /api/pedidos/{pedidoId}/disenos`



- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 200** (DisenoRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `nombre` | texto | sí |  |
| `tipoJugador` | enum(JUGADOR / ARQUERO) | sí |  |
| `activo` | booleano | sí |  |
| `versionAprobadaId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `productosCompatibles` | ProductoCompatibleDisenoRespuesta[] | sí |  |
| `productosCompatibles[].tipoProductoId` | texto | sí |  |
| `productosCompatibles[].codigo` | texto | sí |  |
| `productosCompatibles[].nombre` | texto | sí |  |
| `productosCompatibles[].activo` | booleano | sí |  |
| `configuracion` | ConfiguracionDisenoRespuesta o null | sí |  |
| `configuracion.id` | texto | sí |  |
| `configuracion.valores` | ValorConfiguracionDisenoRespuesta[] | sí |  |
| `configuracion.valores[].id` | texto | sí |  |
| `configuracion.valores[].atributoId` | texto | sí |  |
| `configuracion.valores[].atributoCodigo` | texto | sí |  |
| `configuracion.valores[].atributoNombre` | texto | sí |  |
| `configuracion.valores[].valorAtributoId` | texto | sí |  |
| `configuracion.valores[].valorCodigo` | texto | sí |  |
| `configuracion.valores[].valorEtiqueta` | texto | sí |  |
| `versiones` | VersionDisenoRespuesta[] | sí |  |
| `versiones[].id` | texto | sí |  |
| `versiones[].disenoId` | texto | sí |  |
| `versiones[].numero` | número | sí |  |
| `versiones[].estado` | enum(BORRADOR / PROPUESTO / APROBADO / RECHAZADO) | sí |  |
| `versiones[].creadoEn` | fecha-hora ISO | sí |  |
| `versiones[].propuestoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].aprobadoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].canalAprobacion` | enum(WHATSAPP) o null | sí |  |
| `versiones[].rechazadoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].motivoRechazo` | texto o null | sí |  |
| `versiones[].congeladaEn` | fecha-hora ISO o null | sí |  |
| `versiones[].colores` | ColorVersionDisenoRespuesta[] | sí |  |
| `versiones[].colores[].id` | texto | sí |  |
| `versiones[].colores[].colorPedidoId` | texto | sí |  |
| `versiones[].colores[].nombre` | texto | sí |  |
| `versiones[].colores[].codigoHex` | texto o null | sí |  |
| `versiones[].colores[].referenciaFisica` | texto o null | sí |  |
| `versiones[].colores[].cmykC` | número o null | sí |  |
| `versiones[].colores[].cmykM` | número o null | sí |  |
| `versiones[].colores[].cmykY` | número o null | sí |  |
| `versiones[].colores[].cmykK` | número o null | sí |  |
| `versiones[].colores[].rol` | enum(BASE / DETALLE / CUELLO / MANGA / SHORT / OTRO) | sí |  |
| `versiones[].colores[].rolDetalle` | texto o null | sí |  |
| `versiones[].colores[].orden` | número | sí |  |

#### `GET /api/disenos/{id}`



- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `id`

- **Respuesta 200** (DisenoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `nombre` | texto | sí |  |
| `tipoJugador` | enum(JUGADOR / ARQUERO) | sí |  |
| `activo` | booleano | sí |  |
| `versionAprobadaId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `productosCompatibles` | ProductoCompatibleDisenoRespuesta[] | sí |  |
| `productosCompatibles[].tipoProductoId` | texto | sí |  |
| `productosCompatibles[].codigo` | texto | sí |  |
| `productosCompatibles[].nombre` | texto | sí |  |
| `productosCompatibles[].activo` | booleano | sí |  |
| `configuracion` | ConfiguracionDisenoRespuesta o null | sí |  |
| `configuracion.id` | texto | sí |  |
| `configuracion.valores` | ValorConfiguracionDisenoRespuesta[] | sí |  |
| `configuracion.valores[].id` | texto | sí |  |
| `configuracion.valores[].atributoId` | texto | sí |  |
| `configuracion.valores[].atributoCodigo` | texto | sí |  |
| `configuracion.valores[].atributoNombre` | texto | sí |  |
| `configuracion.valores[].valorAtributoId` | texto | sí |  |
| `configuracion.valores[].valorCodigo` | texto | sí |  |
| `configuracion.valores[].valorEtiqueta` | texto | sí |  |
| `versiones` | VersionDisenoRespuesta[] | sí |  |
| `versiones[].id` | texto | sí |  |
| `versiones[].disenoId` | texto | sí |  |
| `versiones[].numero` | número | sí |  |
| `versiones[].estado` | enum(BORRADOR / PROPUESTO / APROBADO / RECHAZADO) | sí |  |
| `versiones[].creadoEn` | fecha-hora ISO | sí |  |
| `versiones[].propuestoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].aprobadoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].canalAprobacion` | enum(WHATSAPP) o null | sí |  |
| `versiones[].rechazadoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].motivoRechazo` | texto o null | sí |  |
| `versiones[].congeladaEn` | fecha-hora ISO o null | sí |  |
| `versiones[].colores` | ColorVersionDisenoRespuesta[] | sí |  |
| `versiones[].colores[].id` | texto | sí |  |
| `versiones[].colores[].colorPedidoId` | texto | sí |  |
| `versiones[].colores[].nombre` | texto | sí |  |
| `versiones[].colores[].codigoHex` | texto o null | sí |  |
| `versiones[].colores[].referenciaFisica` | texto o null | sí |  |
| `versiones[].colores[].cmykC` | número o null | sí |  |
| `versiones[].colores[].cmykM` | número o null | sí |  |
| `versiones[].colores[].cmykY` | número o null | sí |  |
| `versiones[].colores[].cmykK` | número o null | sí |  |
| `versiones[].colores[].rol` | enum(BASE / DETALLE / CUELLO / MANGA / SHORT / OTRO) | sí |  |
| `versiones[].colores[].rolDetalle` | texto o null | sí |  |
| `versiones[].colores[].orden` | número | sí |  |

#### `PATCH /api/disenos/{id}`



- **Quién puede llamarlo:** ADMINISTRADOR, DISENO
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema ActualizarDisenoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nombre` | texto | no |  |
| `activo` | booleano | no |  |

- **Respuesta 200** (DisenoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `nombre` | texto | sí |  |
| `tipoJugador` | enum(JUGADOR / ARQUERO) | sí |  |
| `activo` | booleano | sí |  |
| `versionAprobadaId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `productosCompatibles` | ProductoCompatibleDisenoRespuesta[] | sí |  |
| `productosCompatibles[].tipoProductoId` | texto | sí |  |
| `productosCompatibles[].codigo` | texto | sí |  |
| `productosCompatibles[].nombre` | texto | sí |  |
| `productosCompatibles[].activo` | booleano | sí |  |
| `configuracion` | ConfiguracionDisenoRespuesta o null | sí |  |
| `configuracion.id` | texto | sí |  |
| `configuracion.valores` | ValorConfiguracionDisenoRespuesta[] | sí |  |
| `configuracion.valores[].id` | texto | sí |  |
| `configuracion.valores[].atributoId` | texto | sí |  |
| `configuracion.valores[].atributoCodigo` | texto | sí |  |
| `configuracion.valores[].atributoNombre` | texto | sí |  |
| `configuracion.valores[].valorAtributoId` | texto | sí |  |
| `configuracion.valores[].valorCodigo` | texto | sí |  |
| `configuracion.valores[].valorEtiqueta` | texto | sí |  |
| `versiones` | VersionDisenoRespuesta[] | sí |  |
| `versiones[].id` | texto | sí |  |
| `versiones[].disenoId` | texto | sí |  |
| `versiones[].numero` | número | sí |  |
| `versiones[].estado` | enum(BORRADOR / PROPUESTO / APROBADO / RECHAZADO) | sí |  |
| `versiones[].creadoEn` | fecha-hora ISO | sí |  |
| `versiones[].propuestoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].aprobadoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].canalAprobacion` | enum(WHATSAPP) o null | sí |  |
| `versiones[].rechazadoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].motivoRechazo` | texto o null | sí |  |
| `versiones[].congeladaEn` | fecha-hora ISO o null | sí |  |
| `versiones[].colores` | ColorVersionDisenoRespuesta[] | sí |  |
| `versiones[].colores[].id` | texto | sí |  |
| `versiones[].colores[].colorPedidoId` | texto | sí |  |
| `versiones[].colores[].nombre` | texto | sí |  |
| `versiones[].colores[].codigoHex` | texto o null | sí |  |
| `versiones[].colores[].referenciaFisica` | texto o null | sí |  |
| `versiones[].colores[].cmykC` | número o null | sí |  |
| `versiones[].colores[].cmykM` | número o null | sí |  |
| `versiones[].colores[].cmykY` | número o null | sí |  |
| `versiones[].colores[].cmykK` | número o null | sí |  |
| `versiones[].colores[].rol` | enum(BASE / DETALLE / CUELLO / MANGA / SHORT / OTRO) | sí |  |
| `versiones[].colores[].rolDetalle` | texto o null | sí |  |
| `versiones[].colores[].orden` | número | sí |  |

#### `PATCH /api/disenos/{id}/productos`



- **Quién puede llamarlo:** ADMINISTRADOR, DISENO
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema ProductosCompatiblesDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `tipoProductoIds` | texto[] | sí |  |

- **Respuesta 200** (DisenoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `nombre` | texto | sí |  |
| `tipoJugador` | enum(JUGADOR / ARQUERO) | sí |  |
| `activo` | booleano | sí |  |
| `versionAprobadaId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `productosCompatibles` | ProductoCompatibleDisenoRespuesta[] | sí |  |
| `productosCompatibles[].tipoProductoId` | texto | sí |  |
| `productosCompatibles[].codigo` | texto | sí |  |
| `productosCompatibles[].nombre` | texto | sí |  |
| `productosCompatibles[].activo` | booleano | sí |  |
| `configuracion` | ConfiguracionDisenoRespuesta o null | sí |  |
| `configuracion.id` | texto | sí |  |
| `configuracion.valores` | ValorConfiguracionDisenoRespuesta[] | sí |  |
| `configuracion.valores[].id` | texto | sí |  |
| `configuracion.valores[].atributoId` | texto | sí |  |
| `configuracion.valores[].atributoCodigo` | texto | sí |  |
| `configuracion.valores[].atributoNombre` | texto | sí |  |
| `configuracion.valores[].valorAtributoId` | texto | sí |  |
| `configuracion.valores[].valorCodigo` | texto | sí |  |
| `configuracion.valores[].valorEtiqueta` | texto | sí |  |
| `versiones` | VersionDisenoRespuesta[] | sí |  |
| `versiones[].id` | texto | sí |  |
| `versiones[].disenoId` | texto | sí |  |
| `versiones[].numero` | número | sí |  |
| `versiones[].estado` | enum(BORRADOR / PROPUESTO / APROBADO / RECHAZADO) | sí |  |
| `versiones[].creadoEn` | fecha-hora ISO | sí |  |
| `versiones[].propuestoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].aprobadoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].canalAprobacion` | enum(WHATSAPP) o null | sí |  |
| `versiones[].rechazadoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].motivoRechazo` | texto o null | sí |  |
| `versiones[].congeladaEn` | fecha-hora ISO o null | sí |  |
| `versiones[].colores` | ColorVersionDisenoRespuesta[] | sí |  |
| `versiones[].colores[].id` | texto | sí |  |
| `versiones[].colores[].colorPedidoId` | texto | sí |  |
| `versiones[].colores[].nombre` | texto | sí |  |
| `versiones[].colores[].codigoHex` | texto o null | sí |  |
| `versiones[].colores[].referenciaFisica` | texto o null | sí |  |
| `versiones[].colores[].cmykC` | número o null | sí |  |
| `versiones[].colores[].cmykM` | número o null | sí |  |
| `versiones[].colores[].cmykY` | número o null | sí |  |
| `versiones[].colores[].cmykK` | número o null | sí |  |
| `versiones[].colores[].rol` | enum(BASE / DETALLE / CUELLO / MANGA / SHORT / OTRO) | sí |  |
| `versiones[].colores[].rolDetalle` | texto o null | sí |  |
| `versiones[].colores[].orden` | número | sí |  |

#### `PATCH /api/disenos/{id}/configuracion`

El atributo `CORTE` no se configura aquí (400): el corte es del grupo (D-46).

- **Quién puede llamarlo:** ADMINISTRADOR, DISENO
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema GuardarConfiguracionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `valores` | ValorConfiguracionDto[] | sí |  |
| `valores[].atributoId` | texto | sí |  |
| `valores[].valorAtributoId` | texto | sí |  |

- **Respuesta 200** (DisenoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `nombre` | texto | sí |  |
| `tipoJugador` | enum(JUGADOR / ARQUERO) | sí |  |
| `activo` | booleano | sí |  |
| `versionAprobadaId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `productosCompatibles` | ProductoCompatibleDisenoRespuesta[] | sí |  |
| `productosCompatibles[].tipoProductoId` | texto | sí |  |
| `productosCompatibles[].codigo` | texto | sí |  |
| `productosCompatibles[].nombre` | texto | sí |  |
| `productosCompatibles[].activo` | booleano | sí |  |
| `configuracion` | ConfiguracionDisenoRespuesta o null | sí |  |
| `configuracion.id` | texto | sí |  |
| `configuracion.valores` | ValorConfiguracionDisenoRespuesta[] | sí |  |
| `configuracion.valores[].id` | texto | sí |  |
| `configuracion.valores[].atributoId` | texto | sí |  |
| `configuracion.valores[].atributoCodigo` | texto | sí |  |
| `configuracion.valores[].atributoNombre` | texto | sí |  |
| `configuracion.valores[].valorAtributoId` | texto | sí |  |
| `configuracion.valores[].valorCodigo` | texto | sí |  |
| `configuracion.valores[].valorEtiqueta` | texto | sí |  |
| `versiones` | VersionDisenoRespuesta[] | sí |  |
| `versiones[].id` | texto | sí |  |
| `versiones[].disenoId` | texto | sí |  |
| `versiones[].numero` | número | sí |  |
| `versiones[].estado` | enum(BORRADOR / PROPUESTO / APROBADO / RECHAZADO) | sí |  |
| `versiones[].creadoEn` | fecha-hora ISO | sí |  |
| `versiones[].propuestoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].aprobadoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].canalAprobacion` | enum(WHATSAPP) o null | sí |  |
| `versiones[].rechazadoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].motivoRechazo` | texto o null | sí |  |
| `versiones[].congeladaEn` | fecha-hora ISO o null | sí |  |
| `versiones[].colores` | ColorVersionDisenoRespuesta[] | sí |  |
| `versiones[].colores[].id` | texto | sí |  |
| `versiones[].colores[].colorPedidoId` | texto | sí |  |
| `versiones[].colores[].nombre` | texto | sí |  |
| `versiones[].colores[].codigoHex` | texto o null | sí |  |
| `versiones[].colores[].referenciaFisica` | texto o null | sí |  |
| `versiones[].colores[].cmykC` | número o null | sí |  |
| `versiones[].colores[].cmykM` | número o null | sí |  |
| `versiones[].colores[].cmykY` | número o null | sí |  |
| `versiones[].colores[].cmykK` | número o null | sí |  |
| `versiones[].colores[].rol` | enum(BASE / DETALLE / CUELLO / MANGA / SHORT / OTRO) | sí |  |
| `versiones[].colores[].rolDetalle` | texto o null | sí |  |
| `versiones[].colores[].orden` | número | sí |  |

#### `POST /api/disenos/{id}/versiones`

Crea una versión visual y guarda su imagen en un bucket privado

- **Quién puede llamarlo:** ADMINISTRADOR, DISENO
- **Parámetros de ruta:** `id`

- **Respuesta 201** (VersionDisenoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `disenoId` | texto | sí |  |
| `numero` | número | sí |  |
| `estado` | enum(BORRADOR / PROPUESTO / APROBADO / RECHAZADO) | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `propuestoEn` | fecha-hora ISO o null | sí |  |
| `aprobadoEn` | fecha-hora ISO o null | sí |  |
| `canalAprobacion` | enum(WHATSAPP) o null | sí |  |
| `rechazadoEn` | fecha-hora ISO o null | sí |  |
| `motivoRechazo` | texto o null | sí |  |
| `congeladaEn` | fecha-hora ISO o null | sí |  |
| `colores` | ColorVersionDisenoRespuesta[] | sí |  |
| `colores[].id` | texto | sí |  |
| `colores[].colorPedidoId` | texto | sí |  |
| `colores[].nombre` | texto | sí |  |
| `colores[].codigoHex` | texto o null | sí |  |
| `colores[].referenciaFisica` | texto o null | sí |  |
| `colores[].cmykC` | número o null | sí |  |
| `colores[].cmykM` | número o null | sí |  |
| `colores[].cmykY` | número o null | sí |  |
| `colores[].cmykK` | número o null | sí |  |
| `colores[].rol` | enum(BASE / DETALLE / CUELLO / MANGA / SHORT / OTRO) | sí |  |
| `colores[].rolDetalle` | texto o null | sí |  |
| `colores[].orden` | número | sí |  |

#### `PATCH /api/disenos/versiones/{id}/imagen`



- **Quién puede llamarlo:** ADMINISTRADOR, DISENO
- **Parámetros de ruta:** `id`

- **Respuesta 200** (VersionDisenoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `disenoId` | texto | sí |  |
| `numero` | número | sí |  |
| `estado` | enum(BORRADOR / PROPUESTO / APROBADO / RECHAZADO) | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `propuestoEn` | fecha-hora ISO o null | sí |  |
| `aprobadoEn` | fecha-hora ISO o null | sí |  |
| `canalAprobacion` | enum(WHATSAPP) o null | sí |  |
| `rechazadoEn` | fecha-hora ISO o null | sí |  |
| `motivoRechazo` | texto o null | sí |  |
| `congeladaEn` | fecha-hora ISO o null | sí |  |
| `colores` | ColorVersionDisenoRespuesta[] | sí |  |
| `colores[].id` | texto | sí |  |
| `colores[].colorPedidoId` | texto | sí |  |
| `colores[].nombre` | texto | sí |  |
| `colores[].codigoHex` | texto o null | sí |  |
| `colores[].referenciaFisica` | texto o null | sí |  |
| `colores[].cmykC` | número o null | sí |  |
| `colores[].cmykM` | número o null | sí |  |
| `colores[].cmykY` | número o null | sí |  |
| `colores[].cmykK` | número o null | sí |  |
| `colores[].rol` | enum(BASE / DETALLE / CUELLO / MANGA / SHORT / OTRO) | sí |  |
| `colores[].rolDetalle` | texto o null | sí |  |
| `colores[].orden` | número | sí |  |

#### `GET /api/disenos/versiones/{id}/imagen`



- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `id`

- **Respuesta 200** (EnlaceImagenDisenoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `url` | texto | sí |  |
| `expiraEnSegundos` | número | sí | ej. 300 |

#### `PATCH /api/disenos/versiones/{id}/proponer`



- **Quién puede llamarlo:** ADMINISTRADOR, DISENO
- **Parámetros de ruta:** `id`

- **Respuesta 200** (VersionDisenoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `disenoId` | texto | sí |  |
| `numero` | número | sí |  |
| `estado` | enum(BORRADOR / PROPUESTO / APROBADO / RECHAZADO) | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `propuestoEn` | fecha-hora ISO o null | sí |  |
| `aprobadoEn` | fecha-hora ISO o null | sí |  |
| `canalAprobacion` | enum(WHATSAPP) o null | sí |  |
| `rechazadoEn` | fecha-hora ISO o null | sí |  |
| `motivoRechazo` | texto o null | sí |  |
| `congeladaEn` | fecha-hora ISO o null | sí |  |
| `colores` | ColorVersionDisenoRespuesta[] | sí |  |
| `colores[].id` | texto | sí |  |
| `colores[].colorPedidoId` | texto | sí |  |
| `colores[].nombre` | texto | sí |  |
| `colores[].codigoHex` | texto o null | sí |  |
| `colores[].referenciaFisica` | texto o null | sí |  |
| `colores[].cmykC` | número o null | sí |  |
| `colores[].cmykM` | número o null | sí |  |
| `colores[].cmykY` | número o null | sí |  |
| `colores[].cmykK` | número o null | sí |  |
| `colores[].rol` | enum(BASE / DETALLE / CUELLO / MANGA / SHORT / OTRO) | sí |  |
| `colores[].rolDetalle` | texto o null | sí |  |
| `colores[].orden` | número | sí |  |

#### `PATCH /api/disenos/versiones/{id}/aprobar`



- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`

- **Respuesta 200** (DisenoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `nombre` | texto | sí |  |
| `tipoJugador` | enum(JUGADOR / ARQUERO) | sí |  |
| `activo` | booleano | sí |  |
| `versionAprobadaId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `productosCompatibles` | ProductoCompatibleDisenoRespuesta[] | sí |  |
| `productosCompatibles[].tipoProductoId` | texto | sí |  |
| `productosCompatibles[].codigo` | texto | sí |  |
| `productosCompatibles[].nombre` | texto | sí |  |
| `productosCompatibles[].activo` | booleano | sí |  |
| `configuracion` | ConfiguracionDisenoRespuesta o null | sí |  |
| `configuracion.id` | texto | sí |  |
| `configuracion.valores` | ValorConfiguracionDisenoRespuesta[] | sí |  |
| `configuracion.valores[].id` | texto | sí |  |
| `configuracion.valores[].atributoId` | texto | sí |  |
| `configuracion.valores[].atributoCodigo` | texto | sí |  |
| `configuracion.valores[].atributoNombre` | texto | sí |  |
| `configuracion.valores[].valorAtributoId` | texto | sí |  |
| `configuracion.valores[].valorCodigo` | texto | sí |  |
| `configuracion.valores[].valorEtiqueta` | texto | sí |  |
| `versiones` | VersionDisenoRespuesta[] | sí |  |
| `versiones[].id` | texto | sí |  |
| `versiones[].disenoId` | texto | sí |  |
| `versiones[].numero` | número | sí |  |
| `versiones[].estado` | enum(BORRADOR / PROPUESTO / APROBADO / RECHAZADO) | sí |  |
| `versiones[].creadoEn` | fecha-hora ISO | sí |  |
| `versiones[].propuestoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].aprobadoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].canalAprobacion` | enum(WHATSAPP) o null | sí |  |
| `versiones[].rechazadoEn` | fecha-hora ISO o null | sí |  |
| `versiones[].motivoRechazo` | texto o null | sí |  |
| `versiones[].congeladaEn` | fecha-hora ISO o null | sí |  |
| `versiones[].colores` | ColorVersionDisenoRespuesta[] | sí |  |
| `versiones[].colores[].id` | texto | sí |  |
| `versiones[].colores[].colorPedidoId` | texto | sí |  |
| `versiones[].colores[].nombre` | texto | sí |  |
| `versiones[].colores[].codigoHex` | texto o null | sí |  |
| `versiones[].colores[].referenciaFisica` | texto o null | sí |  |
| `versiones[].colores[].cmykC` | número o null | sí |  |
| `versiones[].colores[].cmykM` | número o null | sí |  |
| `versiones[].colores[].cmykY` | número o null | sí |  |
| `versiones[].colores[].cmykK` | número o null | sí |  |
| `versiones[].colores[].rol` | enum(BASE / DETALLE / CUELLO / MANGA / SHORT / OTRO) | sí |  |
| `versiones[].colores[].rolDetalle` | texto o null | sí |  |
| `versiones[].colores[].orden` | número | sí |  |

#### `PATCH /api/disenos/versiones/{id}/rechazar`



- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema RechazarVersionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `motivo` | texto | no |  |

- **Respuesta 200** (VersionDisenoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `disenoId` | texto | sí |  |
| `numero` | número | sí |  |
| `estado` | enum(BORRADOR / PROPUESTO / APROBADO / RECHAZADO) | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `propuestoEn` | fecha-hora ISO o null | sí |  |
| `aprobadoEn` | fecha-hora ISO o null | sí |  |
| `canalAprobacion` | enum(WHATSAPP) o null | sí |  |
| `rechazadoEn` | fecha-hora ISO o null | sí |  |
| `motivoRechazo` | texto o null | sí |  |
| `congeladaEn` | fecha-hora ISO o null | sí |  |
| `colores` | ColorVersionDisenoRespuesta[] | sí |  |
| `colores[].id` | texto | sí |  |
| `colores[].colorPedidoId` | texto | sí |  |
| `colores[].nombre` | texto | sí |  |
| `colores[].codigoHex` | texto o null | sí |  |
| `colores[].referenciaFisica` | texto o null | sí |  |
| `colores[].cmykC` | número o null | sí |  |
| `colores[].cmykM` | número o null | sí |  |
| `colores[].cmykY` | número o null | sí |  |
| `colores[].cmykK` | número o null | sí |  |
| `colores[].rol` | enum(BASE / DETALLE / CUELLO / MANGA / SHORT / OTRO) | sí |  |
| `colores[].rolDetalle` | texto o null | sí |  |
| `colores[].orden` | número | sí |  |

#### `POST /api/pedidos/{pedidoId}/colores`



- **Quién puede llamarlo:** ADMINISTRADOR, DISENO
- **Parámetros de ruta:** `pedidoId`
- **Cuerpo** (application/json, esquema CrearColorPedidoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nombre` | texto | sí |  |
| `codigoHex` | texto | no |  |
| `referenciaFisica` | texto | no |  |
| `cmykC` | número (mín 0, máx 100) | no |  |
| `cmykM` | número (mín 0, máx 100) | no |  |
| `cmykY` | número (mín 0, máx 100) | no |  |
| `cmykK` | número (mín 0, máx 100) | no |  |

- **Respuesta 201** (ColorPedidoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `nombre` | texto | sí |  |
| `codigoHex` | texto o null | sí |  |
| `referenciaFisica` | texto o null | sí |  |
| `cmykC` | número o null | sí |  |
| `cmykM` | número o null | sí |  |
| `cmykY` | número o null | sí |  |
| `cmykK` | número o null | sí |  |

#### `GET /api/pedidos/{pedidoId}/colores`



- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 200** (ColorPedidoRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `nombre` | texto | sí |  |
| `codigoHex` | texto o null | sí |  |
| `referenciaFisica` | texto o null | sí |  |
| `cmykC` | número o null | sí |  |
| `cmykM` | número o null | sí |  |
| `cmykY` | número o null | sí |  |
| `cmykK` | número o null | sí |  |

#### `PATCH /api/colores/{id}`



- **Quién puede llamarlo:** ADMINISTRADOR, DISENO
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema ActualizarColorPedidoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nombre` | texto | no |  |
| `codigoHex` | texto | no |  |
| `referenciaFisica` | texto | no |  |
| `cmykC` | número (mín 0, máx 100) | no |  |
| `cmykM` | número (mín 0, máx 100) | no |  |
| `cmykY` | número (mín 0, máx 100) | no |  |
| `cmykK` | número (mín 0, máx 100) | no |  |

- **Respuesta 200** (ColorPedidoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `nombre` | texto | sí |  |
| `codigoHex` | texto o null | sí |  |
| `referenciaFisica` | texto o null | sí |  |
| `cmykC` | número o null | sí |  |
| `cmykM` | número o null | sí |  |
| `cmykY` | número o null | sí |  |
| `cmykK` | número o null | sí |  |

#### `POST /api/disenos/versiones/{id}/colores`



- **Quién puede llamarlo:** ADMINISTRADOR, DISENO
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema VincularColorVersionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `colorPedidoId` | texto | sí |  |
| `rol` | objeto | sí |  |
| `rolDetalle` | texto | no |  |
| `orden` | número (mín 0) | no |  |

- **Respuesta 201** (ColorVersionDisenoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `colorPedidoId` | texto | sí |  |
| `nombre` | texto | sí |  |
| `codigoHex` | texto o null | sí |  |
| `referenciaFisica` | texto o null | sí |  |
| `cmykC` | número o null | sí |  |
| `cmykM` | número o null | sí |  |
| `cmykY` | número o null | sí |  |
| `cmykK` | número o null | sí |  |
| `rol` | enum(BASE / DETALLE / CUELLO / MANGA / SHORT / OTRO) | sí |  |
| `rolDetalle` | texto o null | sí |  |
| `orden` | número | sí |  |

#### `PATCH /api/disenos/versiones/colores/{id}`



- **Quién puede llamarlo:** ADMINISTRADOR, DISENO
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema ActualizarColorVersionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nombreCongelado` | texto | no |  |
| `codigoHexCongelado` | texto | no |  |
| `referenciaFisicaCongelada` | texto | no |  |
| `cmykCCongelado` | número (mín 0, máx 100) | no |  |
| `cmykMCongelado` | número (mín 0, máx 100) | no |  |
| `cmykYCongelado` | número (mín 0, máx 100) | no |  |
| `cmykKCongelado` | número (mín 0, máx 100) | no |  |

- **Respuesta 200** (ColorVersionDisenoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `colorPedidoId` | texto | sí |  |
| `nombre` | texto | sí |  |
| `codigoHex` | texto o null | sí |  |
| `referenciaFisica` | texto o null | sí |  |
| `cmykC` | número o null | sí |  |
| `cmykM` | número o null | sí |  |
| `cmykY` | número o null | sí |  |
| `cmykK` | número o null | sí |  |
| `rol` | enum(BASE / DETALLE / CUELLO / MANGA / SHORT / OTRO) | sí |  |
| `rolDetalle` | texto o null | sí |  |
| `orden` | número | sí |  |

#### `DELETE /api/disenos/versiones/colores/{id}`



- **Quién puede llamarlo:** ADMINISTRADOR, DISENO
- **Parámetros de ruta:** `id`

- **Respuesta 200** (EliminacionColorVersionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `eliminado` | booleano | sí | ej. true |

#### `GET /api/pedidos/{pedidoId}/diagnostico-cierre-diseno`



- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 200** (DiagnosticoCierreDisenoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `pedidoId` | texto | sí |  |
| `aptoParaCierre` | booleano | sí |  |
| `faltantes` | FaltanteCierreDisenoRespuesta[] | sí |  |
| `faltantes[].disenoId` | texto | sí |  |
| `faltantes[].motivo` | texto | sí |  |

### Comercial: confirmación del pedido

#### `GET /api/confirmaciones/{id}`

Detalle de una confirmación

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA, DESPACHO
- **Parámetros de ruta:** `id`

- **Respuesta 200** (ConfirmacionPedidoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `version` | número | sí |  |
| `estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `tipo` | enum(PROFORMA / CONFIRMACION) | sí | La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma |
| `numeroCotizacion` | número o null | sí | Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número |
| `cierreDiseno` | SnapshotProformaRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | SnapshotProformaRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `subtotal` | texto | sí | ej. 1000.00 |
| `porcentajeAdelanto` | texto | sí | ej. 50.00 |
| `montoAdelantoRequerido` | texto | sí | ej. 500.00 |
| `adelantoExigido` | texto | sí | Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto; ej. 500.00 |
| `canalFirma` | enum(CAPTURA / BOTON) o null | sí |  |
| `firmadoPorNombre` | texto o null | sí | Cliente que aceptó la confirmación |
| `firmadoPorTelefono` | texto o null | sí | Teléfono del cliente que aceptó la confirmación |
| `firmadoPorDni` | texto o null | sí | DNI de 8 dígitos del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen |
| `reemplazaAId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `emitidaEn` | fecha-hora ISO o null | sí |  |
| `confirmadaEn` | fecha-hora ISO o null | sí |  |
| `tienePdf` | booleano | sí | Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION |
| `tienePdfFirmado` | booleano | sí | Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true |
| `items` | ProformaItemRespuesta[] | sí |  |
| `items[].id` | texto | sí |  |
| `items[].proformaId` | texto | sí |  |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | sí |  |
| `items[].cantidad` | número | sí |  |
| `items[].precioUnitario` | texto | sí | ej. 25.00 |
| `items[].subtotal` | texto | sí | ej. 250.00 |
| `items[].tarifaId` | texto o null | sí |  |
| `items[].valorTarifaCongelado` | texto o null | sí | ej. 25.00 |
| `items[].orden` | número | sí |  |
| `items[].desglose` | DesgloseItemRespuesta[] o null | sí | Detalle bajo la línea: tallas de un producto o productos de un recargo de talla |
| `items[].desglose[].etiqueta` | texto | sí | ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |

- **Errores posibles:** 401, 403, 404.

#### `PATCH /api/confirmaciones/{id}`

Editar ítems o porcentaje de adelanto mientras la confirmación está en BORRADOR

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA, DESPACHO
- **Parámetros de ruta:** `id`

- **Cuerpo** (application/json, esquema ActualizarProformaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `items` | ItemProformaDto[] | no | Reemplaza todos los ítems del borrador |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | no | Texto del ítem; si se indica una tarifa y se omite, se usa el concepto de la tarifa |
| `items[].cantidad` | número | sí | ej. 20 |
| `items[].precioUnitario` | número | no | Obligatorio si no se indica tarifa; ej. 45.5 |
| `items[].tarifaId` | texto | no | Tarifa vigente aplicada; su valor queda congelado en el ítem |
| `items[].desglose` | DesgloseItemDto[] | no | Detalle que el documento muestra bajo la línea (tallas de un producto o productos de un recargo) |
| `items[].desglose[].etiqueta` | texto | sí | Talla o producto al que corresponde la cantidad; ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |
| `porcentajeAdelanto` | número | no |  |

- **Respuesta 200** (ConfirmacionPedidoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `version` | número | sí |  |
| `estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `tipo` | enum(PROFORMA / CONFIRMACION) | sí | La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma |
| `numeroCotizacion` | número o null | sí | Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número |
| `cierreDiseno` | SnapshotProformaRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | SnapshotProformaRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `subtotal` | texto | sí | ej. 1000.00 |
| `porcentajeAdelanto` | texto | sí | ej. 50.00 |
| `montoAdelantoRequerido` | texto | sí | ej. 500.00 |
| `adelantoExigido` | texto | sí | Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto; ej. 500.00 |
| `canalFirma` | enum(CAPTURA / BOTON) o null | sí |  |
| `firmadoPorNombre` | texto o null | sí | Cliente que aceptó la confirmación |
| `firmadoPorTelefono` | texto o null | sí | Teléfono del cliente que aceptó la confirmación |
| `firmadoPorDni` | texto o null | sí | DNI de 8 dígitos del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen |
| `reemplazaAId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `emitidaEn` | fecha-hora ISO o null | sí |  |
| `confirmadaEn` | fecha-hora ISO o null | sí |  |
| `tienePdf` | booleano | sí | Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION |
| `tienePdfFirmado` | booleano | sí | Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true |
| `items` | ProformaItemRespuesta[] | sí |  |
| `items[].id` | texto | sí |  |
| `items[].proformaId` | texto | sí |  |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | sí |  |
| `items[].cantidad` | número | sí |  |
| `items[].precioUnitario` | texto | sí | ej. 25.00 |
| `items[].subtotal` | texto | sí | ej. 250.00 |
| `items[].tarifaId` | texto o null | sí |  |
| `items[].valorTarifaCongelado` | texto o null | sí | ej. 25.00 |
| `items[].orden` | número | sí |  |
| `items[].desglose` | DesgloseItemRespuesta[] o null | sí | Detalle bajo la línea: tallas de un producto o productos de un recargo de talla |
| `items[].desglose[].etiqueta` | texto | sí | ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `POST /api/confirmaciones/{id}/anular`

Anular una confirmación en BORRADOR, GENERADA o ENVIADA

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`

- **Cuerpo** (application/json, esquema MotivoProformaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `motivo` | texto | no | ej. El cliente pidió otra cantidad |

- **Respuesta 201** (ConfirmacionPedidoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `version` | número | sí |  |
| `estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `tipo` | enum(PROFORMA / CONFIRMACION) | sí | La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma |
| `numeroCotizacion` | número o null | sí | Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número |
| `cierreDiseno` | SnapshotProformaRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | SnapshotProformaRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `subtotal` | texto | sí | ej. 1000.00 |
| `porcentajeAdelanto` | texto | sí | ej. 50.00 |
| `montoAdelantoRequerido` | texto | sí | ej. 500.00 |
| `adelantoExigido` | texto | sí | Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto; ej. 500.00 |
| `canalFirma` | enum(CAPTURA / BOTON) o null | sí |  |
| `firmadoPorNombre` | texto o null | sí | Cliente que aceptó la confirmación |
| `firmadoPorTelefono` | texto o null | sí | Teléfono del cliente que aceptó la confirmación |
| `firmadoPorDni` | texto o null | sí | DNI de 8 dígitos del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen |
| `reemplazaAId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `emitidaEn` | fecha-hora ISO o null | sí |  |
| `confirmadaEn` | fecha-hora ISO o null | sí |  |
| `tienePdf` | booleano | sí | Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION |
| `tienePdfFirmado` | booleano | sí | Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true |
| `items` | ProformaItemRespuesta[] | sí |  |
| `items[].id` | texto | sí |  |
| `items[].proformaId` | texto | sí |  |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | sí |  |
| `items[].cantidad` | número | sí |  |
| `items[].precioUnitario` | texto | sí | ej. 25.00 |
| `items[].subtotal` | texto | sí | ej. 250.00 |
| `items[].tarifaId` | texto o null | sí |  |
| `items[].valorTarifaCongelado` | texto o null | sí | ej. 25.00 |
| `items[].orden` | número | sí |  |
| `items[].desglose` | DesgloseItemRespuesta[] o null | sí | Detalle bajo la línea: tallas de un producto o productos de un recargo de talla |
| `items[].desglose[].etiqueta` | texto | sí | ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |

- **Errores posibles:** 401, 403, 404, 409.

#### `GET /api/confirmaciones/{id}/documento`

Datos del documento de la confirmación para dibujar el PDF: los vigentes en BORRADOR y los congelados al emitir

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA, DESPACHO
- **Parámetros de ruta:** `id`

- **Respuesta 200** (DocumentoConfirmacionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `titulo` | texto | sí | ej. CONFIRMACIÓN PEDIDO - SAN JOSÉ |
| `codigoPedido` | texto | sí |  |
| `nombreProyecto` | texto o null | sí |  |
| `version` | número | sí |  |
| `fecha` | texto | sí | ej. 2026-11-07 |
| `fechaEntrega` | texto o null | sí | ej. 2026-12-06 |
| `cliente` | ClienteDocumentoRespuesta | sí |  |
| `cliente.nombre` | texto | sí |  |
| `cliente.documento` | texto | sí |  |
| `cantidad` | CantidadConfirmacionRespuesta | sí |  |
| `cantidad.texto` | texto | sí | ej. 23 x Camiseta + short + 1 x Camiseta + short de arquero manga corta |
| `cantidad.detalle` | DetalleCantidadRespuesta[] | sí |  |
| `cantidad.detalle[].descripcion` | texto | sí | ej. Camiseta + short de arquero manga corta |
| `cantidad.detalle[].cantidad` | número | sí | ej. 1 |
| `precios` | PreciosConfirmacionRespuesta | sí |  |
| `precios.lineas` | LineaConfirmacionRespuesta[] | sí |  |
| `precios.lineas[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `precios.lineas[].descripcion` | texto | sí | ej. Camiseta + short |
| `precios.lineas[].cantidad` | número | sí | ej. 24 |
| `precios.lineas[].precioUnitario` | texto | sí | ej. 45.00 |
| `precios.lineas[].subtotal` | texto | sí | ej. 1080.00 |
| `precios.lineas[].desglose` | DesgloseItemRespuesta[] | sí |  |
| `precios.lineas[].desglose[].etiqueta` | texto | sí | ej. XL |
| `precios.lineas[].desglose[].cantidad` | número | sí | ej. 6 |
| `precios.total` | texto | sí | ej. 1415.00 |
| `precios.porcentajeAdelanto` | texto | sí | ej. 50.00 |
| `precios.inicial` | texto | sí | ej. 707.50 |
| `precios.saldo` | texto | sí | ej. 707.50 |
| `detalles` | DetallesConfirmacionRespuesta | sí |  |
| `detalles.tela` | texto o null | sí | ej. Win Fresh |
| `detalles.cuello` | texto o null | sí | ej. Redondo/V |
| `detalles.corte` | texto o null | sí | ej. Varón/Entallado; null si el cierre de la Lista no registró el corte |
| `detalles.diseno` | texto | sí | ej. Diseño según modelo aprobado por Whatsapp |
| `entrega` | EntregaConfirmacionRespuesta | sí |  |
| `entrega.modalidad` | texto o null | sí |  |
| `entrega.persona` | texto o null | sí |  |
| `entrega.telefono` | texto o null | sí |  |
| `entrega.lugar` | texto o null | sí |  |
| `entrega.provincia` | texto o null | sí |  |
| `entrega.distrito` | texto o null | sí |  |
| `indicacionesCliente` | texto o null | sí |  |
| `observaciones` | texto o null | sí |  |
| `listaNominal` | BloqueNominalRespuesta[] | sí |  |
| `listaNominal[].disenoId` | texto o null | sí |  |
| `listaNominal[].disenoNombre` | texto | sí | ej. Diseño 1 |
| `listaNominal[].filas` | FilaNominalRespuesta[] | sí |  |
| `listaNominal[].filas[].talla` | texto | sí | ej. M |
| `listaNominal[].filas[].nombre` | texto | sí | ej. WENDY |
| `listaNominal[].filas[].numero` | texto | sí | ej. 10 |
| `listaNominal[].filas[].prenda` | texto | sí | ej. CAMISETA (Profesor) |
| `listaNominal[].filas[].genero` | enum(DAMA / CABALLERO) o null | sí |  |
| `grupos` | GrupoConfirmacionRespuesta[] | sí | Un bloque por grupo, con su corte, su diseño y su lista nominal. Vacío en las confirmaciones congeladas antes de existir este campo: en ese caso usar `listaNominal` |
| `grupos[].grupoId` | texto o null | sí |  |
| `grupos[].nombre` | texto | sí | ej. Mujeres |
| `grupos[].producto` | objeto | sí | `codigo` y `nombre` |
| `grupos[].corte` | objeto o null | sí | `codigo` y `etiqueta`; null si el cierre de la Lista no lo registró (mostrar «no registrado») |
| `grupos[].disenos` | DisenoGrupoRespuesta[] | sí | Normalmente uno por grupo |
| `grupos[].disenos[].disenoId` | texto | sí |  |
| `grupos[].disenos[].nombre` | texto | sí |  |
| `grupos[].disenos[].versionId` | texto o null | sí | Versión aprobada. Con este id se pide el enlace temporal de la imagen: `GET /api/disenos/versiones/:id/imagen`. El enlace caduca, no se guarda en el documento |
| `grupos[].disenos[].versionNumero` | número o null | sí |  |
| `grupos[].filas` | FilaNominalRespuesta[] | sí | Mismas columnas que `listaNominal[].filas` |
| `firma` | FirmaConfirmacionRespuesta o null | sí | Quién firmó; `null` mientras no esté firmada. Se lee en vivo de la confirmación, no del documento congelado |
| `firma.nombre` | texto o null | sí | Cliente que aceptó; null si la firma fue una captura sin nombre |
| `firma.dni` | texto o null | sí | DNI de 8 dígitos; null en las firmas anteriores al 2026-11-10 o por captura |
| `firma.firmadaEn` | fecha ISO | sí |  |
| `estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `emitidaEn` | fecha-hora ISO o null | sí |  |

- **Errores posibles:** 401, 403, 404.

#### `POST /api/confirmaciones/{id}/emitir`

Emitir el borrador adjuntando su PDF (campo pdf, solo PDF, 10 MB); congela el documento y deja la confirmación en GENERADA. No exige datos de entrega

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA, DESPACHO
- **Parámetros de ruta:** `id`

- **Cuerpo** (multipart/form-data, esquema None):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `pdf` | archivo | sí | PDF generado por el frontend; es obligatorio |

- **Respuesta 201** (ConfirmacionPedidoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `version` | número | sí |  |
| `estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `tipo` | enum(PROFORMA / CONFIRMACION) | sí | La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma |
| `numeroCotizacion` | número o null | sí | Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número |
| `cierreDiseno` | SnapshotProformaRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | SnapshotProformaRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `subtotal` | texto | sí | ej. 1000.00 |
| `porcentajeAdelanto` | texto | sí | ej. 50.00 |
| `montoAdelantoRequerido` | texto | sí | ej. 500.00 |
| `adelantoExigido` | texto | sí | Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto; ej. 500.00 |
| `canalFirma` | enum(CAPTURA / BOTON) o null | sí |  |
| `firmadoPorNombre` | texto o null | sí | Cliente que aceptó la confirmación |
| `firmadoPorTelefono` | texto o null | sí | Teléfono del cliente que aceptó la confirmación |
| `firmadoPorDni` | texto o null | sí | DNI de 8 dígitos del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen |
| `reemplazaAId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `emitidaEn` | fecha-hora ISO o null | sí |  |
| `confirmadaEn` | fecha-hora ISO o null | sí |  |
| `tienePdf` | booleano | sí | Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION |
| `tienePdfFirmado` | booleano | sí | Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true |
| `items` | ProformaItemRespuesta[] | sí |  |
| `items[].id` | texto | sí |  |
| `items[].proformaId` | texto | sí |  |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | sí |  |
| `items[].cantidad` | número | sí |  |
| `items[].precioUnitario` | texto | sí | ej. 25.00 |
| `items[].subtotal` | texto | sí | ej. 250.00 |
| `items[].tarifaId` | texto o null | sí |  |
| `items[].valorTarifaCongelado` | texto o null | sí | ej. 25.00 |
| `items[].orden` | número | sí |  |
| `items[].desglose` | DesgloseItemRespuesta[] o null | sí | Detalle bajo la línea: tallas de un producto o productos de un recargo de talla |
| `items[].desglose[].etiqueta` | texto | sí | ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `POST /api/confirmaciones/{id}/firmar`

Registrar la firma del cliente: con una captura (campo archivo) o con el botón (JSON con metodo BOTON, nombre y teléfono del cliente que aceptó). Solo Recepción y Administrador

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`

- **Cuerpo** (multipart/form-data, esquema FirmarConfirmacionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `metodo` | enum(BOTON) | no | BOTON cuando no se adjunta captura: la vendedora confirma lo que dijo el cliente |
| `nombre` | texto | no | Nombre del cliente que aceptó; obligatorio con el botón |
| `telefono` | texto | no | Teléfono del cliente que aceptó; obligatorio con el botón |

- **Respuesta 201** (ConfirmacionPedidoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `version` | número | sí |  |
| `estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `tipo` | enum(PROFORMA / CONFIRMACION) | sí | La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma |
| `numeroCotizacion` | número o null | sí | Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número |
| `cierreDiseno` | SnapshotProformaRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | SnapshotProformaRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `subtotal` | texto | sí | ej. 1000.00 |
| `porcentajeAdelanto` | texto | sí | ej. 50.00 |
| `montoAdelantoRequerido` | texto | sí | ej. 500.00 |
| `adelantoExigido` | texto | sí | Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto; ej. 500.00 |
| `canalFirma` | enum(CAPTURA / BOTON) o null | sí |  |
| `firmadoPorNombre` | texto o null | sí | Cliente que aceptó la confirmación |
| `firmadoPorTelefono` | texto o null | sí | Teléfono del cliente que aceptó la confirmación |
| `firmadoPorDni` | texto o null | sí | DNI de 8 dígitos del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen |
| `reemplazaAId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `emitidaEn` | fecha-hora ISO o null | sí |  |
| `confirmadaEn` | fecha-hora ISO o null | sí |  |
| `tienePdf` | booleano | sí | Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION |
| `tienePdfFirmado` | booleano | sí | Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true |
| `items` | ProformaItemRespuesta[] | sí |  |
| `items[].id` | texto | sí |  |
| `items[].proformaId` | texto | sí |  |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | sí |  |
| `items[].cantidad` | número | sí |  |
| `items[].precioUnitario` | texto | sí | ej. 25.00 |
| `items[].subtotal` | texto | sí | ej. 250.00 |
| `items[].tarifaId` | texto o null | sí |  |
| `items[].valorTarifaCongelado` | texto o null | sí | ej. 25.00 |
| `items[].orden` | número | sí |  |
| `items[].desglose` | DesgloseItemRespuesta[] o null | sí | Detalle bajo la línea: tallas de un producto o productos de un recargo de talla |
| `items[].desglose[].etiqueta` | texto | sí | ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |

- **Errores posibles:** 400, 401, 403, 404, 409.


#### `POST /api/confirmaciones/{id}/pdf-firmado`

Sube el PDF de una confirmación firmada con nombre y DNI. Solo Recepción y Administrador. Cuerpo `multipart/form-data` con el campo `pdf` (solo PDF, 10 MB). Responde con la misma `ConfirmacionPedidoRespuesta` que `firmar`, con `tienePdfFirmado: true`.

- Solo admite confirmaciones `FIRMADA` con canal `BOTON`. Una firmada por captura ya guarda su archivo.
- Se admite **una sola vez**: la segunda subida responde 409.
- Errores: 400 si falta el PDF o no es PDF, 403 sin rol, 404 si no existe, 409 si no está firmada con el botón o ya tiene su PDF firmado.
- Se descarga con `GET /api/confirmaciones/{id}/pdf?firmada=true`.

#### `GET /api/confirmaciones/{id}/pdf`

Enlace temporal de descarga del PDF emitido o de la captura de la firma

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA, DESPACHO
- **Parámetros de ruta:** `id`
- **Parámetros de consulta:** `firmada` texto

- **Respuesta 200** (EnlaceArchivoComercialRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `url` | texto | sí |  |
| `expiraEnSegundos` | número | sí |  |

- **Errores posibles:** 401, 403, 404.

#### `POST /api/confirmaciones/{id}/rechazar`

Marcar la confirmación GENERADA o ENVIADA como RECHAZADA por el cliente

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`

- **Cuerpo** (application/json, esquema MotivoProformaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `motivo` | texto | no | ej. El cliente pidió otra cantidad |

- **Respuesta 201** (ConfirmacionPedidoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `version` | número | sí |  |
| `estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `tipo` | enum(PROFORMA / CONFIRMACION) | sí | La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma |
| `numeroCotizacion` | número o null | sí | Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número |
| `cierreDiseno` | SnapshotProformaRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | SnapshotProformaRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `subtotal` | texto | sí | ej. 1000.00 |
| `porcentajeAdelanto` | texto | sí | ej. 50.00 |
| `montoAdelantoRequerido` | texto | sí | ej. 500.00 |
| `adelantoExigido` | texto | sí | Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto; ej. 500.00 |
| `canalFirma` | enum(CAPTURA / BOTON) o null | sí |  |
| `firmadoPorNombre` | texto o null | sí | Cliente que aceptó la confirmación |
| `firmadoPorTelefono` | texto o null | sí | Teléfono del cliente que aceptó la confirmación |
| `firmadoPorDni` | texto o null | sí | DNI de 8 dígitos del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen |
| `reemplazaAId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `emitidaEn` | fecha-hora ISO o null | sí |  |
| `confirmadaEn` | fecha-hora ISO o null | sí |  |
| `tienePdf` | booleano | sí | Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION |
| `tienePdfFirmado` | booleano | sí | Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true |
| `items` | ProformaItemRespuesta[] | sí |  |
| `items[].id` | texto | sí |  |
| `items[].proformaId` | texto | sí |  |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | sí |  |
| `items[].cantidad` | número | sí |  |
| `items[].precioUnitario` | texto | sí | ej. 25.00 |
| `items[].subtotal` | texto | sí | ej. 250.00 |
| `items[].tarifaId` | texto o null | sí |  |
| `items[].valorTarifaCongelado` | texto o null | sí | ej. 25.00 |
| `items[].orden` | número | sí |  |
| `items[].desglose` | DesgloseItemRespuesta[] o null | sí | Detalle bajo la línea: tallas de un producto o productos de un recargo de talla |
| `items[].desglose[].etiqueta` | texto | sí | ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |

- **Errores posibles:** 401, 403, 404, 409.

#### `GET /api/pedidos/{pedidoId}/confirmaciones`

Confirmaciones del pedido, la más reciente primero, con sus ítems

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA, DESPACHO
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 200** (ConfirmacionPedidoRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `version` | número | sí |  |
| `estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `tipo` | enum(PROFORMA / CONFIRMACION) | sí | La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma |
| `numeroCotizacion` | número o null | sí | Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número |
| `cierreDiseno` | SnapshotProformaRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | SnapshotProformaRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `subtotal` | texto | sí | ej. 1000.00 |
| `porcentajeAdelanto` | texto | sí | ej. 50.00 |
| `montoAdelantoRequerido` | texto | sí | ej. 500.00 |
| `adelantoExigido` | texto | sí | Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto; ej. 500.00 |
| `canalFirma` | enum(CAPTURA / BOTON) o null | sí |  |
| `firmadoPorNombre` | texto o null | sí | Cliente que aceptó la confirmación |
| `firmadoPorTelefono` | texto o null | sí | Teléfono del cliente que aceptó la confirmación |
| `firmadoPorDni` | texto o null | sí | DNI de 8 dígitos del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen |
| `reemplazaAId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `emitidaEn` | fecha-hora ISO o null | sí |  |
| `confirmadaEn` | fecha-hora ISO o null | sí |  |
| `tienePdf` | booleano | sí | Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION |
| `tienePdfFirmado` | booleano | sí | Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true |
| `items` | ProformaItemRespuesta[] | sí |  |
| `items[].id` | texto | sí |  |
| `items[].proformaId` | texto | sí |  |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | sí |  |
| `items[].cantidad` | número | sí |  |
| `items[].precioUnitario` | texto | sí | ej. 25.00 |
| `items[].subtotal` | texto | sí | ej. 250.00 |
| `items[].tarifaId` | texto o null | sí |  |
| `items[].valorTarifaCongelado` | texto o null | sí | ej. 25.00 |
| `items[].orden` | número | sí |  |
| `items[].desglose` | DesgloseItemRespuesta[] o null | sí | Detalle bajo la línea: tallas de un producto o productos de un recargo de talla |
| `items[].desglose[].etiqueta` | texto | sí | ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |

- **Errores posibles:** 401, 403.

#### `POST /api/pedidos/{pedidoId}/confirmaciones`

Crear un borrador de la confirmación contra los cierres vigentes de Diseño y Lista

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA, DESPACHO
- **Parámetros de ruta:** `pedidoId`

- **Cuerpo** (application/json, esquema CrearProformaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `items` | ItemProformaDto[] | sí |  |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | no | Texto del ítem; si se indica una tarifa y se omite, se usa el concepto de la tarifa |
| `items[].cantidad` | número | sí | ej. 20 |
| `items[].precioUnitario` | número | no | Obligatorio si no se indica tarifa; ej. 45.5 |
| `items[].tarifaId` | texto | no | Tarifa vigente aplicada; su valor queda congelado en el ítem |
| `items[].desglose` | DesgloseItemDto[] | no | Detalle que el documento muestra bajo la línea (tallas de un producto o productos de un recargo) |
| `items[].desglose[].etiqueta` | texto | sí | Talla o producto al que corresponde la cantidad; ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |
| `porcentajeAdelanto` | número | no |  |
| `reemplazaAId` | texto | no | Proforma del mismo pedido a la que reemplaza al emitirse |

- **Respuesta 201** (ConfirmacionPedidoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `version` | número | sí |  |
| `estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `tipo` | enum(PROFORMA / CONFIRMACION) | sí | La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma |
| `numeroCotizacion` | número o null | sí | Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número |
| `cierreDiseno` | SnapshotProformaRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | SnapshotProformaRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `subtotal` | texto | sí | ej. 1000.00 |
| `porcentajeAdelanto` | texto | sí | ej. 50.00 |
| `montoAdelantoRequerido` | texto | sí | ej. 500.00 |
| `adelantoExigido` | texto | sí | Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto; ej. 500.00 |
| `canalFirma` | enum(CAPTURA / BOTON) o null | sí |  |
| `firmadoPorNombre` | texto o null | sí | Cliente que aceptó la confirmación |
| `firmadoPorTelefono` | texto o null | sí | Teléfono del cliente que aceptó la confirmación |
| `firmadoPorDni` | texto o null | sí | DNI de 8 dígitos del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen |
| `reemplazaAId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `emitidaEn` | fecha-hora ISO o null | sí |  |
| `confirmadaEn` | fecha-hora ISO o null | sí |  |
| `tienePdf` | booleano | sí | Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION |
| `tienePdfFirmado` | booleano | sí | Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true |
| `items` | ProformaItemRespuesta[] | sí |  |
| `items[].id` | texto | sí |  |
| `items[].proformaId` | texto | sí |  |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | sí |  |
| `items[].cantidad` | número | sí |  |
| `items[].precioUnitario` | texto | sí | ej. 25.00 |
| `items[].subtotal` | texto | sí | ej. 250.00 |
| `items[].tarifaId` | texto o null | sí |  |
| `items[].valorTarifaCongelado` | texto o null | sí | ej. 25.00 |
| `items[].orden` | número | sí |  |
| `items[].desglose` | DesgloseItemRespuesta[] o null | sí | Detalle bajo la línea: tallas de un producto o productos de un recargo de talla |
| `items[].desglose[].etiqueta` | texto | sí | ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `POST /api/pedidos/{pedidoId}/confirmaciones/automatica`

Calcular el borrador de la confirmación desde los cierres vigentes con las tarifas vigentes

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA, DESPACHO
- **Parámetros de ruta:** `pedidoId`

- **Cuerpo** (application/json, esquema CrearProformaAutomaticaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `porcentajeAdelanto` | número | no |  |
| `reemplazaAId` | texto | no | Proforma del mismo pedido a la que reemplaza al emitirse |

- **Respuesta 201** (ConfirmacionPedidoAutomaticaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `confirmacion` | ConfirmacionPedidoRespuesta | sí |  |
| `confirmacion.id` | texto | sí |  |
| `confirmacion.pedidoId` | texto | sí |  |
| `confirmacion.version` | número | sí |  |
| `confirmacion.estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `confirmacion.tipo` | enum(PROFORMA / CONFIRMACION) | sí | La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma |
| `confirmacion.numeroCotizacion` | número o null | sí | Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número |
| `confirmacion.cierreDiseno` | SnapshotProformaRespuesta | sí |  |
| `confirmacion.cierreDiseno.id` | texto | sí |  |
| `confirmacion.cierreDiseno.numero` | número | sí |  |
| `confirmacion.cierreLista` | SnapshotProformaRespuesta | sí |  |
| `confirmacion.cierreLista.id` | texto | sí |  |
| `confirmacion.cierreLista.numero` | número | sí |  |
| `confirmacion.subtotal` | texto | sí | ej. 1000.00 |
| `confirmacion.porcentajeAdelanto` | texto | sí | ej. 50.00 |
| `confirmacion.montoAdelantoRequerido` | texto | sí | ej. 500.00 |
| `confirmacion.adelantoExigido` | texto | sí | Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto; ej. 500.00 |
| `confirmacion.canalFirma` | enum(CAPTURA / BOTON) o null | sí |  |
| `confirmacion.firmadoPorNombre` | texto o null | sí | Cliente que aceptó la confirmación |
| `confirmacion.firmadoPorTelefono` | texto o null | sí | Teléfono del cliente que aceptó la confirmación |
| `confirmacion.firmadoPorDni` | texto o null | sí | DNI de 8 dígitos del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen |
| `confirmacion.reemplazaAId` | texto o null | sí |  |
| `confirmacion.creadoEn` | fecha-hora ISO | sí |  |
| `confirmacion.emitidaEn` | fecha-hora ISO o null | sí |  |
| `confirmacion.confirmadaEn` | fecha-hora ISO o null | sí |  |
| `confirmacion.tienePdf` | booleano | sí | Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION |
| `confirmacion.tienePdfFirmado` | booleano | sí | Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true |
| `confirmacion.items` | ProformaItemRespuesta[] | sí |  |
| `confirmacion.items[].id` | texto | sí |  |
| `confirmacion.items[].proformaId` | texto | sí |  |
| `confirmacion.items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `confirmacion.items[].descripcion` | texto | sí |  |
| `confirmacion.items[].cantidad` | número | sí |  |
| `confirmacion.items[].precioUnitario` | texto | sí | ej. 25.00 |
| `confirmacion.items[].subtotal` | texto | sí | ej. 250.00 |
| `confirmacion.items[].tarifaId` | texto o null | sí |  |
| `confirmacion.items[].valorTarifaCongelado` | texto o null | sí | ej. 25.00 |
| `confirmacion.items[].orden` | número | sí |  |
| `confirmacion.items[].desglose` | DesgloseItemRespuesta[] o null | sí | Detalle bajo la línea: tallas de un producto o productos de un recargo de talla |
| `confirmacion.items[].desglose[].etiqueta` | texto | sí | ej. XL |
| `confirmacion.items[].desglose[].cantidad` | número | sí | ej. 6 |
| `advertencias` | texto[] | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

### Comercial: proformas y pagos

#### `GET /api/pedidos/{pedidoId}/proformas`

Proformas del pedido, la más reciente primero, con sus ítems

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 200** (ProformaRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `version` | número | sí |  |
| `estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `tipo` | enum(PROFORMA / CONFIRMACION) | sí | La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma |
| `numeroCotizacion` | número o null | sí | Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número |
| `cierreDiseno` | SnapshotProformaRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | SnapshotProformaRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `subtotal` | texto | sí | ej. "1000.00" |
| `porcentajeAdelanto` | texto | sí | ej. "50.00" |
| `montoAdelantoRequerido` | texto | sí | ej. "500.00" |
| `adelantoExigido` | texto | sí | Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto; ej. 500.00 |
| `canalFirma` | enum(CAPTURA / BOTON) o null | sí |  |
| `firmadoPorNombre` | texto o null | sí | Cliente que aceptó la confirmación |
| `firmadoPorTelefono` | texto o null | sí | Teléfono del cliente que aceptó la confirmación |
| `firmadoPorDni` | texto o null | sí | DNI de 8 dígitos del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen |
| `reemplazaAId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `emitidaEn` | fecha-hora ISO o null | sí |  |
| `confirmadaEn` | fecha-hora ISO o null | sí |  |
| `tienePdf` | booleano | sí | Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION |
| `tienePdfFirmado` | booleano | sí | Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true |
| `items` | ProformaItemRespuesta[] | sí |  |
| `items[].id` | texto | sí |  |
| `items[].proformaId` | texto | sí |  |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | sí |  |
| `items[].cantidad` | número | sí |  |
| `items[].precioUnitario` | texto | sí | ej. "25.00" |
| `items[].subtotal` | texto | sí | ej. "250.00" |
| `items[].tarifaId` | texto o null | sí |  |
| `items[].valorTarifaCongelado` | texto o null | sí | ej. "25.00" |
| `items[].orden` | número | sí |  |
| `items[].desglose` | DesgloseItemRespuesta[] o null | sí | Detalle bajo la línea: tallas de un producto o productos de un recargo de talla |
| `items[].desglose[].etiqueta` | texto | sí | ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |

- **Errores posibles:** 401, 403.

#### `POST /api/pedidos/{pedidoId}/proformas`

Crear un borrador contra los cierres vigentes de Diseño y Lista

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `pedidoId`
- **Cuerpo** (application/json, esquema CrearProformaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `items` | ItemProformaDto[] | sí |  |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | no | Texto del ítem; si se indica una tarifa y se omite, se usa el concepto de la tarifa |
| `items[].cantidad` | número (mín 1) | sí | ej. 20 |
| `items[].precioUnitario` | número (mín 0) | no | Obligatorio si no se indica tarifa; ej. 45.5 |
| `items[].tarifaId` | texto | no | Tarifa vigente aplicada; su valor queda congelado en el ítem |
| `items[].desglose` | DesgloseItemDto[] | no | Detalle que el documento muestra bajo la línea (tallas de un producto o productos de un recargo) |
| `items[].desglose[].etiqueta` | texto | sí | Talla o producto al que corresponde la cantidad; ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |
| `porcentajeAdelanto` | número (mín 50, máx 100) | no | El adelanto no puede ser menor que el 50 % (D-34) |
| `reemplazaAId` | texto | no | Proforma del mismo pedido a la que reemplaza al emitirse |

- **Respuesta 201** (ProformaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `version` | número | sí |  |
| `estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `tipo` | enum(PROFORMA / CONFIRMACION) | sí | La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma |
| `numeroCotizacion` | número o null | sí | Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número |
| `cierreDiseno` | SnapshotProformaRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | SnapshotProformaRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `subtotal` | texto | sí | ej. "1000.00" |
| `porcentajeAdelanto` | texto | sí | ej. "50.00" |
| `montoAdelantoRequerido` | texto | sí | ej. "500.00" |
| `adelantoExigido` | texto | sí | Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto; ej. 500.00 |
| `canalFirma` | enum(CAPTURA / BOTON) o null | sí |  |
| `firmadoPorNombre` | texto o null | sí | Cliente que aceptó la confirmación |
| `firmadoPorTelefono` | texto o null | sí | Teléfono del cliente que aceptó la confirmación |
| `firmadoPorDni` | texto o null | sí | DNI de 8 dígitos del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen |
| `reemplazaAId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `emitidaEn` | fecha-hora ISO o null | sí |  |
| `confirmadaEn` | fecha-hora ISO o null | sí |  |
| `tienePdf` | booleano | sí | Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION |
| `tienePdfFirmado` | booleano | sí | Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true |
| `items` | ProformaItemRespuesta[] | sí |  |
| `items[].id` | texto | sí |  |
| `items[].proformaId` | texto | sí |  |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | sí |  |
| `items[].cantidad` | número | sí |  |
| `items[].precioUnitario` | texto | sí | ej. "25.00" |
| `items[].subtotal` | texto | sí | ej. "250.00" |
| `items[].tarifaId` | texto o null | sí |  |
| `items[].valorTarifaCongelado` | texto o null | sí | ej. "25.00" |
| `items[].orden` | número | sí |  |
| `items[].desglose` | DesgloseItemRespuesta[] o null | sí | Detalle bajo la línea: tallas de un producto o productos de un recargo de talla |
| `items[].desglose[].etiqueta` | texto | sí | ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `POST /api/pedidos/{pedidoId}/proformas/automatica`

Calcular un borrador desde los cierres vigentes: producto de cada grupo y recargos de talla, tela y cuello con las tarifas vigentes

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `pedidoId`
- **Cuerpo** (application/json, esquema CrearProformaAutomaticaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `porcentajeAdelanto` | número (mín 50, máx 100) | no | El adelanto no puede ser menor que el 50 % (D-34) |
| `reemplazaAId` | texto | no | Proforma del mismo pedido a la que reemplaza al emitirse |

- **Respuesta 201** (ProformaAutomaticaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `proforma` | ProformaRespuesta | sí |  |
| `proforma.id` | texto | sí |  |
| `proforma.pedidoId` | texto | sí |  |
| `proforma.version` | número | sí |  |
| `proforma.estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `proforma.tipo` | enum(PROFORMA / CONFIRMACION) | sí | La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma |
| `proforma.numeroCotizacion` | número o null | sí | Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número |
| `proforma.cierreDiseno` | SnapshotProformaRespuesta | sí |  |
| `proforma.cierreDiseno.id` | texto | sí |  |
| `proforma.cierreDiseno.numero` | número | sí |  |
| `proforma.cierreLista` | SnapshotProformaRespuesta | sí |  |
| `proforma.cierreLista.id` | texto | sí |  |
| `proforma.cierreLista.numero` | número | sí |  |
| `proforma.subtotal` | texto | sí | ej. "1000.00" |
| `proforma.porcentajeAdelanto` | texto | sí | ej. "50.00" |
| `proforma.montoAdelantoRequerido` | texto | sí | ej. "500.00" |
| `proforma.adelantoExigido` | texto | sí | Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto; ej. 500.00 |
| `proforma.canalFirma` | enum(CAPTURA / BOTON) o null | sí |  |
| `proforma.firmadoPorNombre` | texto o null | sí | Cliente que aceptó la confirmación |
| `proforma.firmadoPorTelefono` | texto o null | sí | Teléfono del cliente que aceptó la confirmación |
| `proforma.firmadoPorDni` | texto o null | sí | DNI de 8 dígitos del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen |
| `proforma.reemplazaAId` | texto o null | sí |  |
| `proforma.creadoEn` | fecha-hora ISO | sí |  |
| `proforma.emitidaEn` | fecha-hora ISO o null | sí |  |
| `proforma.confirmadaEn` | fecha-hora ISO o null | sí |  |
| `proforma.tienePdf` | booleano | sí | Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION |
| `proforma.tienePdfFirmado` | booleano | sí | Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true |
| `proforma.items` | ProformaItemRespuesta[] | sí |  |
| `proforma.items[].id` | texto | sí |  |
| `proforma.items[].proformaId` | texto | sí |  |
| `proforma.items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `proforma.items[].descripcion` | texto | sí |  |
| `proforma.items[].cantidad` | número | sí |  |
| `proforma.items[].precioUnitario` | texto | sí | ej. "25.00" |
| `proforma.items[].subtotal` | texto | sí | ej. "250.00" |
| `proforma.items[].tarifaId` | texto o null | sí |  |
| `proforma.items[].valorTarifaCongelado` | texto o null | sí | ej. "25.00" |
| `proforma.items[].orden` | número | sí |  |
| `proforma.items[].desglose` | DesgloseItemRespuesta[] o null | sí | Detalle bajo la línea: tallas de un producto o productos de un recargo de talla |
| `proforma.items[].desglose[].etiqueta` | texto | sí | ej. XL |
| `proforma.items[].desglose[].cantidad` | número | sí | ej. 6 |
| `advertencias` | texto[] | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `GET /api/proformas/{id}`

Detalle de una proforma

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`

- **Respuesta 200** (ProformaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `version` | número | sí |  |
| `estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `tipo` | enum(PROFORMA / CONFIRMACION) | sí | La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma |
| `numeroCotizacion` | número o null | sí | Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número |
| `cierreDiseno` | SnapshotProformaRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | SnapshotProformaRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `subtotal` | texto | sí | ej. "1000.00" |
| `porcentajeAdelanto` | texto | sí | ej. "50.00" |
| `montoAdelantoRequerido` | texto | sí | ej. "500.00" |
| `adelantoExigido` | texto | sí | Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto; ej. 500.00 |
| `canalFirma` | enum(CAPTURA / BOTON) o null | sí |  |
| `firmadoPorNombre` | texto o null | sí | Cliente que aceptó la confirmación |
| `firmadoPorTelefono` | texto o null | sí | Teléfono del cliente que aceptó la confirmación |
| `firmadoPorDni` | texto o null | sí | DNI de 8 dígitos del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen |
| `reemplazaAId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `emitidaEn` | fecha-hora ISO o null | sí |  |
| `confirmadaEn` | fecha-hora ISO o null | sí |  |
| `tienePdf` | booleano | sí | Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION |
| `tienePdfFirmado` | booleano | sí | Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true |
| `items` | ProformaItemRespuesta[] | sí |  |
| `items[].id` | texto | sí |  |
| `items[].proformaId` | texto | sí |  |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | sí |  |
| `items[].cantidad` | número | sí |  |
| `items[].precioUnitario` | texto | sí | ej. "25.00" |
| `items[].subtotal` | texto | sí | ej. "250.00" |
| `items[].tarifaId` | texto o null | sí |  |
| `items[].valorTarifaCongelado` | texto o null | sí | ej. "25.00" |
| `items[].orden` | número | sí |  |
| `items[].desglose` | DesgloseItemRespuesta[] o null | sí | Detalle bajo la línea: tallas de un producto o productos de un recargo de talla |
| `items[].desglose[].etiqueta` | texto | sí | ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |

- **Errores posibles:** 401, 403, 404.

#### `PATCH /api/proformas/{id}`

Editar ítems o porcentaje de adelanto mientras la proforma está en BORRADOR

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema ActualizarProformaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `items` | ItemProformaDto[] | no | Reemplaza todos los ítems del borrador |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | no | Texto del ítem; si se indica una tarifa y se omite, se usa el concepto de la tarifa |
| `items[].cantidad` | número (mín 1) | sí | ej. 20 |
| `items[].precioUnitario` | número (mín 0) | no | Obligatorio si no se indica tarifa; ej. 45.5 |
| `items[].tarifaId` | texto | no | Tarifa vigente aplicada; su valor queda congelado en el ítem |
| `items[].desglose` | DesgloseItemDto[] | no | Detalle que el documento muestra bajo la línea (tallas de un producto o productos de un recargo) |
| `items[].desglose[].etiqueta` | texto | sí | Talla o producto al que corresponde la cantidad; ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |
| `porcentajeAdelanto` | número (mín 50, máx 100) | no | El adelanto no puede ser menor que el 50 % (D-34) |

- **Respuesta 200** (ProformaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `version` | número | sí |  |
| `estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `tipo` | enum(PROFORMA / CONFIRMACION) | sí | La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma |
| `numeroCotizacion` | número o null | sí | Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número |
| `cierreDiseno` | SnapshotProformaRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | SnapshotProformaRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `subtotal` | texto | sí | ej. "1000.00" |
| `porcentajeAdelanto` | texto | sí | ej. "50.00" |
| `montoAdelantoRequerido` | texto | sí | ej. "500.00" |
| `adelantoExigido` | texto | sí | Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto; ej. 500.00 |
| `canalFirma` | enum(CAPTURA / BOTON) o null | sí |  |
| `firmadoPorNombre` | texto o null | sí | Cliente que aceptó la confirmación |
| `firmadoPorTelefono` | texto o null | sí | Teléfono del cliente que aceptó la confirmación |
| `firmadoPorDni` | texto o null | sí | DNI de 8 dígitos del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen |
| `reemplazaAId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `emitidaEn` | fecha-hora ISO o null | sí |  |
| `confirmadaEn` | fecha-hora ISO o null | sí |  |
| `tienePdf` | booleano | sí | Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION |
| `tienePdfFirmado` | booleano | sí | Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true |
| `items` | ProformaItemRespuesta[] | sí |  |
| `items[].id` | texto | sí |  |
| `items[].proformaId` | texto | sí |  |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | sí |  |
| `items[].cantidad` | número | sí |  |
| `items[].precioUnitario` | texto | sí | ej. "25.00" |
| `items[].subtotal` | texto | sí | ej. "250.00" |
| `items[].tarifaId` | texto o null | sí |  |
| `items[].valorTarifaCongelado` | texto o null | sí | ej. "25.00" |
| `items[].orden` | número | sí |  |
| `items[].desglose` | DesgloseItemRespuesta[] o null | sí | Detalle bajo la línea: tallas de un producto o productos de un recargo de talla |
| `items[].desglose[].etiqueta` | texto | sí | ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `POST /api/proformas/{id}/emitir`

Emitir el borrador: genera el PDF y deja la proforma en GENERADA

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`

- **Respuesta 201** (ProformaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `version` | número | sí |  |
| `estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `tipo` | enum(PROFORMA / CONFIRMACION) | sí | La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma |
| `numeroCotizacion` | número o null | sí | Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número |
| `cierreDiseno` | SnapshotProformaRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | SnapshotProformaRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `subtotal` | texto | sí | ej. "1000.00" |
| `porcentajeAdelanto` | texto | sí | ej. "50.00" |
| `montoAdelantoRequerido` | texto | sí | ej. "500.00" |
| `adelantoExigido` | texto | sí | Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto; ej. 500.00 |
| `canalFirma` | enum(CAPTURA / BOTON) o null | sí |  |
| `firmadoPorNombre` | texto o null | sí | Cliente que aceptó la confirmación |
| `firmadoPorTelefono` | texto o null | sí | Teléfono del cliente que aceptó la confirmación |
| `firmadoPorDni` | texto o null | sí | DNI de 8 dígitos del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen |
| `reemplazaAId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `emitidaEn` | fecha-hora ISO o null | sí |  |
| `confirmadaEn` | fecha-hora ISO o null | sí |  |
| `tienePdf` | booleano | sí | Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION |
| `tienePdfFirmado` | booleano | sí | Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true |
| `items` | ProformaItemRespuesta[] | sí |  |
| `items[].id` | texto | sí |  |
| `items[].proformaId` | texto | sí |  |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | sí |  |
| `items[].cantidad` | número | sí |  |
| `items[].precioUnitario` | texto | sí | ej. "25.00" |
| `items[].subtotal` | texto | sí | ej. "250.00" |
| `items[].tarifaId` | texto o null | sí |  |
| `items[].valorTarifaCongelado` | texto o null | sí | ej. "25.00" |
| `items[].orden` | número | sí |  |
| `items[].desglose` | DesgloseItemRespuesta[] o null | sí | Detalle bajo la línea: tallas de un producto o productos de un recargo de talla |
| `items[].desglose[].etiqueta` | texto | sí | ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `POST /api/proformas/{id}/enviar`

Marcar la proforma GENERADA como ENVIADA al cliente

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`

- **Respuesta 201** (ProformaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `version` | número | sí |  |
| `estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `tipo` | enum(PROFORMA / CONFIRMACION) | sí | La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma |
| `numeroCotizacion` | número o null | sí | Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número |
| `cierreDiseno` | SnapshotProformaRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | SnapshotProformaRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `subtotal` | texto | sí | ej. "1000.00" |
| `porcentajeAdelanto` | texto | sí | ej. "50.00" |
| `montoAdelantoRequerido` | texto | sí | ej. "500.00" |
| `adelantoExigido` | texto | sí | Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto; ej. 500.00 |
| `canalFirma` | enum(CAPTURA / BOTON) o null | sí |  |
| `firmadoPorNombre` | texto o null | sí | Cliente que aceptó la confirmación |
| `firmadoPorTelefono` | texto o null | sí | Teléfono del cliente que aceptó la confirmación |
| `firmadoPorDni` | texto o null | sí | DNI de 8 dígitos del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen |
| `reemplazaAId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `emitidaEn` | fecha-hora ISO o null | sí |  |
| `confirmadaEn` | fecha-hora ISO o null | sí |  |
| `tienePdf` | booleano | sí | Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION |
| `tienePdfFirmado` | booleano | sí | Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true |
| `items` | ProformaItemRespuesta[] | sí |  |
| `items[].id` | texto | sí |  |
| `items[].proformaId` | texto | sí |  |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | sí |  |
| `items[].cantidad` | número | sí |  |
| `items[].precioUnitario` | texto | sí | ej. "25.00" |
| `items[].subtotal` | texto | sí | ej. "250.00" |
| `items[].tarifaId` | texto o null | sí |  |
| `items[].valorTarifaCongelado` | texto o null | sí | ej. "25.00" |
| `items[].orden` | número | sí |  |
| `items[].desglose` | DesgloseItemRespuesta[] o null | sí | Detalle bajo la línea: tallas de un producto o productos de un recargo de talla |
| `items[].desglose[].etiqueta` | texto | sí | ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |

- **Errores posibles:** 401, 403, 404, 409.

#### `POST /api/proformas/{id}/rechazar`

Marcar la proforma ENVIADA como RECHAZADA por el cliente

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema MotivoProformaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `motivo` | texto | no | ej. "El cliente pidió otra cantidad" |

- **Respuesta 201** (ProformaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `version` | número | sí |  |
| `estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `tipo` | enum(PROFORMA / CONFIRMACION) | sí | La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma |
| `numeroCotizacion` | número o null | sí | Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número |
| `cierreDiseno` | SnapshotProformaRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | SnapshotProformaRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `subtotal` | texto | sí | ej. "1000.00" |
| `porcentajeAdelanto` | texto | sí | ej. "50.00" |
| `montoAdelantoRequerido` | texto | sí | ej. "500.00" |
| `adelantoExigido` | texto | sí | Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto; ej. 500.00 |
| `canalFirma` | enum(CAPTURA / BOTON) o null | sí |  |
| `firmadoPorNombre` | texto o null | sí | Cliente que aceptó la confirmación |
| `firmadoPorTelefono` | texto o null | sí | Teléfono del cliente que aceptó la confirmación |
| `firmadoPorDni` | texto o null | sí | DNI de 8 dígitos del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen |
| `reemplazaAId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `emitidaEn` | fecha-hora ISO o null | sí |  |
| `confirmadaEn` | fecha-hora ISO o null | sí |  |
| `tienePdf` | booleano | sí | Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION |
| `tienePdfFirmado` | booleano | sí | Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true |
| `items` | ProformaItemRespuesta[] | sí |  |
| `items[].id` | texto | sí |  |
| `items[].proformaId` | texto | sí |  |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | sí |  |
| `items[].cantidad` | número | sí |  |
| `items[].precioUnitario` | texto | sí | ej. "25.00" |
| `items[].subtotal` | texto | sí | ej. "250.00" |
| `items[].tarifaId` | texto o null | sí |  |
| `items[].valorTarifaCongelado` | texto o null | sí | ej. "25.00" |
| `items[].orden` | número | sí |  |
| `items[].desglose` | DesgloseItemRespuesta[] o null | sí | Detalle bajo la línea: tallas de un producto o productos de un recargo de talla |
| `items[].desglose[].etiqueta` | texto | sí | ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |

- **Errores posibles:** 401, 403, 404, 409.

#### `POST /api/proformas/{id}/anular`

Anular una proforma en BORRADOR, GENERADA o ENVIADA

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema MotivoProformaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `motivo` | texto | no | ej. "El cliente pidió otra cantidad" |

- **Respuesta 201** (ProformaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `version` | número | sí |  |
| `estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `tipo` | enum(PROFORMA / CONFIRMACION) | sí | La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma |
| `numeroCotizacion` | número o null | sí | Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número |
| `cierreDiseno` | SnapshotProformaRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | SnapshotProformaRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `subtotal` | texto | sí | ej. "1000.00" |
| `porcentajeAdelanto` | texto | sí | ej. "50.00" |
| `montoAdelantoRequerido` | texto | sí | ej. "500.00" |
| `adelantoExigido` | texto | sí | Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto; ej. 500.00 |
| `canalFirma` | enum(CAPTURA / BOTON) o null | sí |  |
| `firmadoPorNombre` | texto o null | sí | Cliente que aceptó la confirmación |
| `firmadoPorTelefono` | texto o null | sí | Teléfono del cliente que aceptó la confirmación |
| `firmadoPorDni` | texto o null | sí | DNI de 8 dígitos del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen |
| `reemplazaAId` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `emitidaEn` | fecha-hora ISO o null | sí |  |
| `confirmadaEn` | fecha-hora ISO o null | sí |  |
| `tienePdf` | booleano | sí | Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION |
| `tienePdfFirmado` | booleano | sí | Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true |
| `items` | ProformaItemRespuesta[] | sí |  |
| `items[].id` | texto | sí |  |
| `items[].proformaId` | texto | sí |  |
| `items[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `items[].descripcion` | texto | sí |  |
| `items[].cantidad` | número | sí |  |
| `items[].precioUnitario` | texto | sí | ej. "25.00" |
| `items[].subtotal` | texto | sí | ej. "250.00" |
| `items[].tarifaId` | texto o null | sí |  |
| `items[].valorTarifaCongelado` | texto o null | sí | ej. "25.00" |
| `items[].orden` | número | sí |  |
| `items[].desglose` | DesgloseItemRespuesta[] o null | sí | Detalle bajo la línea: tallas de un producto o productos de un recargo de talla |
| `items[].desglose[].etiqueta` | texto | sí | ej. XL |
| `items[].desglose[].cantidad` | número | sí | ej. 6 |

- **Errores posibles:** 401, 403, 404, 409.

#### `GET /api/proformas/{id}/pdf`

Enlace temporal de descarga del PDF emitido o del firmado

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`
- **Parámetros de consulta:** `firmada` texto (true para el PDF firmado)

- **Respuesta 200** (EnlaceArchivoComercialRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `url` | texto | sí |  |
| `expiraEnSegundos` | número | sí |  |

- **Errores posibles:** 401, 403, 404.

#### `GET /api/pedidos/{pedidoId}/comercial`

Resumen comercial: proforma activa, pagado, saldo, adelanto y cierre de Comercial

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 200** (ResumenComercialRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `pedidoId` | texto | sí |  |
| `estadoPedido` | texto | sí |  |
| `confirmacionActiva` | ProformaActivaRespuesta | sí | Confirmación firmada o en curso: es el documento contra el que se registran los pagos |
| `proformaActiva` | ProformaActivaRespuesta o null | sí |  |
| `proformaActiva.id` | texto | sí |  |
| `proformaActiva.version` | número | sí |  |
| `proformaActiva.estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `proformaActiva.subtotal` | texto | sí |  |
| `proformaActiva.porcentajeAdelanto` | texto | sí |  |
| `proformaActiva.montoAdelantoRequerido` | texto | sí |  |
| `pagado` | texto | sí |  |
| `saldo` | texto o null | sí |  |
| `adelantoCompleto` | booleano | sí |  |
| `comercialCerrado` | booleano | sí |  |

- **Errores posibles:** 401, 403, 404.

#### `GET /api/pedidos/{pedidoId}/pagos`

Pagos del pedido en orden cronológico

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 200** (PagoRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `proformaId` | texto | sí |  |
| `proformaVersion` | número o null | sí |  |
| `monto` | texto | sí |  |
| `medio` | enum(EFECTIVO / TRANSFERENCIA / YAPE / PLIN / TARJETA / OTRO) | sí |  |
| `numeroOperacion` | texto o null | sí |  |
| `fechaPago` | fecha-hora ISO | sí |  |
| `notas` | texto o null | sí |  |
| `anulaAPagoId` | texto o null | sí |  |
| `motivoAnulacion` | texto o null | sí |  |
| `registradoPorNombre` | texto | sí |  |
| `tieneComprobante` | booleano | sí | Verdadero si el pago tiene comprobante; se descarga con GET /api/pedidos/:pedidoId/pagos/:id/comprobante |
| `anulado` | booleano | sí |  |
| `anulacion` | AnulacionPagoRespuesta o null | sí |  |
| `anulacion.id` | texto | sí |  |
| `anulacion.motivo` | texto o null | sí |  |
| `anulacion.fechaPago` | fecha-hora ISO | sí |  |
| `anulacion.registradoPorNombre` | texto | sí |  |

- **Errores posibles:** 401, 403, 404.

#### `POST /api/pedidos/{pedidoId}/pagos`

Registrar un pago contra la proforma firmada; el comprobante (campo comprobante) es opcional

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `pedidoId`
- **Cuerpo** (multipart/form-data, esquema RegistrarPagoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `monto` | número (mín 0.01) | sí | ej. 500 |
| `medio` | enum(EFECTIVO / TRANSFERENCIA / YAPE / PLIN / TARJETA / OTRO) | sí |  |
| `numeroOperacion` | texto | no | ej. "OP-889977" |
| `fechaPago` | fecha-hora ISO | no | Por defecto, el momento del registro |
| `notas` | texto | no |  |

- **Respuesta 201** (PagoConResumenRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `pago` | PagoRespuesta | sí |  |
| `pago.id` | texto | sí |  |
| `pago.pedidoId` | texto | sí |  |
| `pago.proformaId` | texto | sí |  |
| `pago.proformaVersion` | número o null | sí |  |
| `pago.monto` | texto | sí |  |
| `pago.medio` | enum(EFECTIVO / TRANSFERENCIA / YAPE / PLIN / TARJETA / OTRO) | sí |  |
| `pago.numeroOperacion` | texto o null | sí |  |
| `pago.fechaPago` | fecha-hora ISO | sí |  |
| `pago.notas` | texto o null | sí |  |
| `pago.anulaAPagoId` | texto o null | sí |  |
| `pago.motivoAnulacion` | texto o null | sí |  |
| `pago.registradoPorNombre` | texto | sí |  |
| `pago.tieneComprobante` | booleano | sí | Verdadero si el pago tiene comprobante; se descarga con GET /api/pedidos/:pedidoId/pagos/:id/comprobante |
| `pago.anulado` | booleano | sí |  |
| `pago.anulacion` | AnulacionPagoRespuesta o null | sí |  |
| `pago.anulacion.id` | texto | sí |  |
| `pago.anulacion.motivo` | texto o null | sí |  |
| `pago.anulacion.fechaPago` | fecha-hora ISO | sí |  |
| `pago.anulacion.registradoPorNombre` | texto | sí |  |
| `resumen` | ResumenComercialRespuesta | sí |  |
| `resumen.pedidoId` | texto | sí |  |
| `resumen.estadoPedido` | texto | sí |  |
| `resumen.confirmacionActiva` | ProformaActivaRespuesta | sí | Confirmación firmada o en curso: es el documento contra el que se registran los pagos |
| `resumen.proformaActiva` | ProformaActivaRespuesta o null | sí |  |
| `resumen.proformaActiva.id` | texto | sí |  |
| `resumen.proformaActiva.version` | número | sí |  |
| `resumen.proformaActiva.estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `resumen.proformaActiva.subtotal` | texto | sí |  |
| `resumen.proformaActiva.porcentajeAdelanto` | texto | sí |  |
| `resumen.proformaActiva.montoAdelantoRequerido` | texto | sí |  |
| `resumen.pagado` | texto | sí |  |
| `resumen.saldo` | texto o null | sí |  |
| `resumen.adelantoCompleto` | booleano | sí |  |
| `resumen.comercialCerrado` | booleano | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `POST /api/pedidos/{pedidoId}/pagos/{id}/anular`

Anular un pago con una contrapartida negativa y un motivo escrito; el pago original no se modifica

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `pedidoId`, `id`
- **Cuerpo** (application/json, esquema AnularPagoDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `motivo` | texto | sí | Motivo escrito de la anulación; ej. "Monto digitado por error" |

- **Respuesta 201** (PagoConResumenRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `pago` | PagoRespuesta | sí |  |
| `pago.id` | texto | sí |  |
| `pago.pedidoId` | texto | sí |  |
| `pago.proformaId` | texto | sí |  |
| `pago.proformaVersion` | número o null | sí |  |
| `pago.monto` | texto | sí |  |
| `pago.medio` | enum(EFECTIVO / TRANSFERENCIA / YAPE / PLIN / TARJETA / OTRO) | sí |  |
| `pago.numeroOperacion` | texto o null | sí |  |
| `pago.fechaPago` | fecha-hora ISO | sí |  |
| `pago.notas` | texto o null | sí |  |
| `pago.anulaAPagoId` | texto o null | sí |  |
| `pago.motivoAnulacion` | texto o null | sí |  |
| `pago.registradoPorNombre` | texto | sí |  |
| `pago.tieneComprobante` | booleano | sí | Verdadero si el pago tiene comprobante; se descarga con GET /api/pedidos/:pedidoId/pagos/:id/comprobante |
| `pago.anulado` | booleano | sí |  |
| `pago.anulacion` | AnulacionPagoRespuesta o null | sí |  |
| `pago.anulacion.id` | texto | sí |  |
| `pago.anulacion.motivo` | texto o null | sí |  |
| `pago.anulacion.fechaPago` | fecha-hora ISO | sí |  |
| `pago.anulacion.registradoPorNombre` | texto | sí |  |
| `resumen` | ResumenComercialRespuesta | sí |  |
| `resumen.pedidoId` | texto | sí |  |
| `resumen.estadoPedido` | texto | sí |  |
| `resumen.confirmacionActiva` | ProformaActivaRespuesta | sí | Confirmación firmada o en curso: es el documento contra el que se registran los pagos |
| `resumen.proformaActiva` | ProformaActivaRespuesta o null | sí |  |
| `resumen.proformaActiva.id` | texto | sí |  |
| `resumen.proformaActiva.version` | número | sí |  |
| `resumen.proformaActiva.estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `resumen.proformaActiva.subtotal` | texto | sí |  |
| `resumen.proformaActiva.porcentajeAdelanto` | texto | sí |  |
| `resumen.proformaActiva.montoAdelantoRequerido` | texto | sí |  |
| `resumen.pagado` | texto | sí |  |
| `resumen.saldo` | texto o null | sí |  |
| `resumen.adelantoCompleto` | booleano | sí |  |
| `resumen.comercialCerrado` | booleano | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `GET /api/pedidos/{pedidoId}/pagos/{id}/comprobante`

Enlace temporal de descarga del comprobante de un pago

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `pedidoId`, `id`

- **Respuesta 200** (EnlaceArchivoComercialRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `url` | texto | sí |  |
| `expiraEnSegundos` | número | sí |  |

- **Errores posibles:** 401, 403, 404, 409.

#### `GET /api/proformas/{id}/documento`

Datos del documento de la proforma para dibujar el PDF: los vigentes en BORRADOR y los congelados al emitir

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`

- **Respuesta 200** (DocumentoProformaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `numeroCotizacion` | texto o null | sí | Correlativo global; nulo hasta que la proforma se emite; ej. 05 |
| `numeroCotizacionPropuesto` | texto o null | sí | Solo en BORRADOR: el número que recibiría la próxima emisión, sin reservarlo. El PDF debe llevarlo y enviarse en emitir como numeroCotizacion; ej. 06 |
| `codigoPedido` | texto | sí | ej. SUB-000019 |
| `version` | número | sí |  |
| `fecha` | texto | sí | Fecha de emisión (zona de Lima); en BORRADOR, la de hoy; ej. 2026-09-11 |
| `cliente` | ClienteDocumentoRespuesta | sí |  |
| `cliente.nombre` | texto | sí |  |
| `cliente.documento` | texto | sí |  |
| `servicio` | texto | sí | ej. Diseño y confección de camisetas personalizadas |
| `diseno` | DisenoDocumentoRespuesta | sí |  |
| `diseno.texto` | texto | sí | ej. Diseño según modelo aprobado por Whatsapp |
| `diseno.canalAprobacion` | enum(WHATSAPP) o null | sí |  |
| `lineas` | LineaDocumentoRespuesta[] | sí |  |
| `lineas[].tipo` | enum(PRODUCTO / RECARGO / ADICIONAL / ENVIO / OTRO) | sí |  |
| `lineas[].descripcion` | texto | sí | ej. Camisetas |
| `lineas[].cantidad` | número | sí | ej. 18 |
| `lineas[].precioUnitario` | texto | sí | ej. 25.00 |
| `lineas[].subtotal` | texto | sí | ej. 450.00 |
| `lineas[].desglose` | DesgloseItemRespuesta[] | sí | Vacío si la línea no lleva detalle |
| `lineas[].desglose[].etiqueta` | texto | sí | ej. XL |
| `lineas[].desglose[].cantidad` | número | sí | ej. 6 |
| `totales` | TotalesDocumentoRespuesta | sí |  |
| `totales.subtotal` | texto | sí | ej. 675.00 |
| `totales.igv` | IgvDocumentoRespuesta | sí |  |
| `totales.igv.incluido` | booleano | sí | Falso: el documento dice «NO INCLUYE»; ej. False |
| `totales.igv.porcentaje` | texto | sí | ej. 18.00 |
| `totales.total` | texto | sí | Igual al subtotal: el IGV no se suma; ej. 675.00 |
| `condiciones` | CondicionesDocumentoRespuesta | sí |  |
| `condiciones.porcentajeAdelanto` | texto | sí | ej. 50.00 |
| `condiciones.porcentajeSaldo` | texto | sí | ej. 50.00 |
| `condiciones.montoAdelanto` | texto | sí | ej. 337.50 |
| `condiciones.montoSaldo` | texto | sí | ej. 337.50 |
| `metodosPago` | MetodoPagoDocumentoRespuesta[] | sí |  |
| `metodosPago[].titular` | texto | sí |  |
| `metodosPago[].numeroCuenta` | texto | sí |  |
| `metodosPago[].cci` | texto | sí |  |
| `entrega` | EntregaDocumentoRespuesta | sí |  |
| `entrega.tiempo` | texto | sí | ej. 7 días hábiles |
| `entrega.inicio` | texto | sí | ej. Una vez confirmado el anticipo |
| `contacto` | ContactoDocumentoRespuesta | sí |  |
| `contacto.telefono` | texto | sí |  |
| `contacto.instagram` | texto | sí |  |
| `estado` | enum(BORRADOR / GENERADA / ENVIADA / FIRMADA / RECHAZADA / REEMPLAZADA / ANULADA) | sí |  |
| `emitidaEn` | fecha-hora ISO o null | sí |  |

- **Errores posibles:** 401, 403, 404, 409.

### Entrega

#### `GET /api/pedidos/{pedidoId}/entrega`

Datos de entrega del pedido

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA, DESPACHO
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 200** (DatosEntregaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `modalidad` | enum(RECOJO_EN_LOCAL / ENVIO_LOCAL / ENVIO_PROVINCIA) | sí |  |
| `nombreCompleto` | texto o null | sí |  |
| `dni` | texto o null | sí |  |
| `celular` | texto o null | sí |  |
| `ciudad` | texto o null | sí |  |
| `agencia` | texto o null | sí |  |
| `direccion` | texto o null | sí |  |
| `referencia` | texto o null | sí |  |
| `correo` | texto o null | sí |  |
| `codigoRecojo` | texto o null | sí | Clave que el cliente presenta para retirar; la escribe Recepción |
| `numeroGuia` | texto o null | sí | Guía de la agencia; se guarda en el pedido |
| `claveEntregadaEn` | fecha-hora ISO o null | sí | Momento en que se entregó la clave; null si está retenida |

- **Errores posibles:** 401, 403, 404.

#### `PUT /api/pedidos/{pedidoId}/entrega`

Crear o reemplazar la modalidad y los datos de entrega

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `pedidoId`
- **Cuerpo** (application/json, esquema GuardarDatosEntregaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `modalidad` | enum(RECOJO_EN_LOCAL / ENVIO_LOCAL / ENVIO_PROVINCIA) | sí |  |
| `nombreCompleto` | texto | no | Obligatorio en envíos; debe omitirse en recojo |
| `dni` | texto | no |  |
| `celular` | texto | no |  |
| `ciudad` | texto | no |  |
| `agencia` | texto | no |  |
| `direccion` | texto (máx 300) | no | Dirección completa de envío; solo en envíos |
| `referencia` | texto | no |  |
| `codigoRecojo` | texto (máx 60) | no | Clave que el cliente presenta para retirar; admitida en cualquier modalidad |
| `correo` | texto | no | Opcional en envíos; se omite en recojo |

- **Respuesta 200** (DatosEntregaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `modalidad` | enum(RECOJO_EN_LOCAL / ENVIO_LOCAL / ENVIO_PROVINCIA) | sí |  |
| `nombreCompleto` | texto o null | sí |  |
| `dni` | texto o null | sí |  |
| `celular` | texto o null | sí |  |
| `ciudad` | texto o null | sí |  |
| `agencia` | texto o null | sí |  |
| `direccion` | texto o null | sí |  |
| `referencia` | texto o null | sí |  |
| `correo` | texto o null | sí |  |
| `codigoRecojo` | texto o null | sí | Clave que el cliente presenta para retirar; la escribe Recepción |
| `numeroGuia` | texto o null | sí | Guía de la agencia; se guarda en el pedido |
| `claveEntregadaEn` | fecha-hora ISO o null | sí | Momento en que se entregó la clave; null si está retenida |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `PATCH /api/pedidos/{pedidoId}/entrega/guia`

Registrar o corregir el número de guía de la agencia en un envío

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA, DESPACHO
- **Parámetros de ruta:** `pedidoId`
- **Cuerpo** (application/json, esquema RegistrarGuiaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `numeroGuia` | texto (máx 80) | sí | Número de guía de la agencia de transporte; ej. "5521-889034" |

- **Respuesta 200** (DatosEntregaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `modalidad` | enum(RECOJO_EN_LOCAL / ENVIO_LOCAL / ENVIO_PROVINCIA) | sí |  |
| `nombreCompleto` | texto o null | sí |  |
| `dni` | texto o null | sí |  |
| `celular` | texto o null | sí |  |
| `ciudad` | texto o null | sí |  |
| `agencia` | texto o null | sí |  |
| `direccion` | texto o null | sí |  |
| `referencia` | texto o null | sí |  |
| `correo` | texto o null | sí |  |
| `codigoRecojo` | texto o null | sí | Clave que el cliente presenta para retirar; la escribe Recepción |
| `numeroGuia` | texto o null | sí | Guía de la agencia; se guarda en el pedido |
| `claveEntregadaEn` | fecha-hora ISO o null | sí | Momento en que se entregó la clave; null si está retenida |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `POST /api/pedidos/{pedidoId}/entrega/clave-entregada`

Registrar la entrega de la clave de recojo; exige saldo cubierto

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA, DESPACHO
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 201** (DatosEntregaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `modalidad` | enum(RECOJO_EN_LOCAL / ENVIO_LOCAL / ENVIO_PROVINCIA) | sí |  |
| `nombreCompleto` | texto o null | sí |  |
| `dni` | texto o null | sí |  |
| `celular` | texto o null | sí |  |
| `ciudad` | texto o null | sí |  |
| `agencia` | texto o null | sí |  |
| `direccion` | texto o null | sí |  |
| `referencia` | texto o null | sí |  |
| `correo` | texto o null | sí |  |
| `codigoRecojo` | texto o null | sí | Clave que el cliente presenta para retirar; la escribe Recepción |
| `numeroGuia` | texto o null | sí | Guía de la agencia; se guarda en el pedido |
| `claveEntregadaEn` | fecha-hora ISO o null | sí | Momento en que se entregó la clave; null si está retenida |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `POST /api/pedidos/{pedidoId}/entrega/agencia`

Confirmar que el paquete fue entregado a la agencia

- **Quién puede llamarlo:** DESPACHO
- **Parámetros de ruta:** `pedidoId`

- **Cuerpo** (application/json, esquema RegistrarEntregaAgenciaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `confirmadoAgencia` | booleano | no | Confirma que el paquete fue entregado a la agencia |
| `numeroGuia` | texto | no | Número de guía proporcionado por la agencia |
| `costoEnvio` | número | no |  |
| `pagoEnvio` | enum(DESTINATARIO / SUBLITEX / PAGADO) | no |  |

- **Respuesta 201** (DatosEntregaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `modalidad` | enum(RECOJO_EN_LOCAL / ENVIO_LOCAL / ENVIO_PROVINCIA) | sí |  |
| `nombreCompleto` | texto o null | sí |  |
| `dni` | texto o null | sí |  |
| `celular` | texto o null | sí |  |
| `departamento` | texto o null | sí |  |
| `provincia` | texto o null | sí |  |
| `agenciaDestino` | texto o null | sí |  |
| `ciudad` | texto o null | sí |  |
| `distrito` | texto o null | sí |  |
| `agencia` | texto o null | sí |  |
| `direccion` | texto o null | sí |  |
| `referencia` | texto o null | sí |  |
| `correo` | texto o null | sí |  |
| `codigoRecojo` | texto o null | sí | Clave que el cliente presenta para retirar; la escribe Recepción |
| `numeroGuia` | texto o null | sí | Guía de la agencia; se guarda en el pedido |
| `claveEntregadaEn` | fecha-hora ISO o null | sí | Momento en que se entregó la clave; null si está retenida |
| `entregadoAgenciaEn` | fecha-hora ISO o null | sí |  |
| `entregadoAgenciaPorId` | texto o null | sí |  |
| `costoEnvio` | número o null | sí |  |
| `pagoEnvio` | texto o null | sí |  |

#### `PATCH /api/pedidos/{pedidoId}/entrega/agencia`

Actualizar guía y costo del envío entregado a la agencia

- **Quién puede llamarlo:** DESPACHO
- **Parámetros de ruta:** `pedidoId`

- **Cuerpo** (application/json, esquema RegistrarEntregaAgenciaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `confirmadoAgencia` | booleano | no | Confirma que el paquete fue entregado a la agencia |
| `numeroGuia` | texto | no | Número de guía proporcionado por la agencia |
| `costoEnvio` | número | no |  |
| `pagoEnvio` | enum(DESTINATARIO / SUBLITEX / PAGADO) | no |  |

- **Respuesta 200** (DatosEntregaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `modalidad` | enum(RECOJO_EN_LOCAL / ENVIO_LOCAL / ENVIO_PROVINCIA) | sí |  |
| `nombreCompleto` | texto o null | sí |  |
| `dni` | texto o null | sí |  |
| `celular` | texto o null | sí |  |
| `departamento` | texto o null | sí |  |
| `provincia` | texto o null | sí |  |
| `agenciaDestino` | texto o null | sí |  |
| `ciudad` | texto o null | sí |  |
| `distrito` | texto o null | sí |  |
| `agencia` | texto o null | sí |  |
| `direccion` | texto o null | sí |  |
| `referencia` | texto o null | sí |  |
| `correo` | texto o null | sí |  |
| `codigoRecojo` | texto o null | sí | Clave que el cliente presenta para retirar; la escribe Recepción |
| `numeroGuia` | texto o null | sí | Guía de la agencia; se guarda en el pedido |
| `claveEntregadaEn` | fecha-hora ISO o null | sí | Momento en que se entregó la clave; null si está retenida |
| `entregadoAgenciaEn` | fecha-hora ISO o null | sí |  |
| `entregadoAgenciaPorId` | texto o null | sí |  |
| `costoEnvio` | número o null | sí |  |
| `pagoEnvio` | texto o null | sí |  |

#### `GET /api/pedidos/{pedidoId}/entrega/regalo`

Regalo esperado y regalo entregado del pedido

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA, DESPACHO
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 200** (EntregaRegaloRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `pedidoId` | texto | sí |  |
| `pideRegalo` | booleano | sí |  |
| `pendiente` | booleano | sí | El pedido pide regalo y aún no se registró su entrega: impide marcarlo como entregado |
| `esperado` | RegaloEsperadoRespuesta | sí |  |
| `esperado.camisetasQueCorresponden` | número | sí | Camisetas de regalo que corresponden: una por cada 12 prendas que suman |
| `esperado.camisetasRegistradas` | número | sí | Camisetas de obsequio registradas en la Lista |
| `esperado.banderolaLargoCm` | número o null | sí | Largo de la banderola en cm; null si el pedido no pide regalo; ej. 180 |
| `esperado.banderolaAnchoCm` | número o null | sí | Ancho de la banderola en cm; null si el pedido no pide regalo; ej. 100 |
| `entregado` | RegaloEntregadoRespuesta | sí |  |

- **Errores posibles:** 401, 403, 404.

#### `PUT /api/pedidos/{pedidoId}/entrega/regalo`

Registrar o corregir la entrega del regalo; es obligatoria para entregar un pedido que pide regalo

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA, DESPACHO
- **Parámetros de ruta:** `pedidoId`

- **Cuerpo** (application/json, esquema RegistrarEntregaRegaloDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `camisetasEntregadas` | número | sí | Camisetas de regalo que salieron con el pedido; no puede superar las registradas en la Lista; ej. 1 |
| `cintaEntregada` | booleano | sí | Si salió la cinta de capitán |
| `banderolaEntregada` | booleano | sí | Si salió la banderola |
| `observaciones` | texto | no | Obligatoria cuando no salió nada del regalo; ej. El cliente no recogió el regalo |

- **Respuesta 200** (EntregaRegaloRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `pedidoId` | texto | sí |  |
| `pideRegalo` | booleano | sí |  |
| `pendiente` | booleano | sí | El pedido pide regalo y aún no se registró su entrega: impide marcarlo como entregado |
| `esperado` | RegaloEsperadoRespuesta | sí |  |
| `esperado.camisetasQueCorresponden` | número | sí | Camisetas de regalo que corresponden: una por cada 12 prendas que suman |
| `esperado.camisetasRegistradas` | número | sí | Camisetas de obsequio registradas en la Lista |
| `esperado.banderolaLargoCm` | número o null | sí | Largo de la banderola en cm; null si el pedido no pide regalo; ej. 180 |
| `esperado.banderolaAnchoCm` | número o null | sí | Ancho de la banderola en cm; null si el pedido no pide regalo; ej. 100 |
| `entregado` | RegaloEntregadoRespuesta | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

### Preparación de Producción

#### `GET /api/pedidos/{pedidoId}/preparaciones`

Intentos de preparación del pedido con sus partes TIF

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 200** (PreparacionRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `numero` | número | sí |  |
| `estado` | enum(BORRADOR / PARA_REVISION / OBSERVADA / APROBADA / INVALIDADA) | sí |  |
| `cierreDiseno` | ReferenciaCierrePreparacionRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | ReferenciaCierrePreparacionRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `enviadoEn` | fecha-hora ISO o null | sí |  |
| `revisadoEn` | fecha-hora ISO o null | sí |  |
| `comentarioRevision` | texto o null | sí |  |
| `detalles` | DetallePreparacionRespuesta[] | sí |  |
| `detalles[].id` | texto | sí |  |
| `detalles[].preparacionId` | texto | sí |  |
| `detalles[].disenoId` | texto | sí |  |
| `detalles[].disenoNombre` | texto | sí |  |
| `detalles[].telaValorId` | texto | sí |  |
| `detalles[].telaCodigo` | texto | sí |  |
| `detalles[].telaEtiqueta` | texto | sí |  |
| `detalles[].anchoCm` | número | sí |  |
| `detalles[].largoCm` | número | sí |  |
| `detalles[].tienePreview` | booleano | sí | ej. true |
| `disenosPendientes` | DisenoPendientePreparacionRespuesta[] | sí |  |
| `disenosPendientes[].id` | texto | sí |  |
| `disenosPendientes[].nombre` | texto | sí |  |

- **Errores posibles:** 401, 404.

#### `POST /api/pedidos/{pedidoId}/preparaciones`

Crear un intento en BORRADOR sobre los cierres vigentes; el pedido debe estar EN_DISENO

- **Quién puede llamarlo:** ADMINISTRADOR, DISENO
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 201** (PreparacionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `numero` | número | sí |  |
| `estado` | enum(BORRADOR / PARA_REVISION / OBSERVADA / APROBADA / INVALIDADA) | sí |  |
| `cierreDiseno` | ReferenciaCierrePreparacionRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | ReferenciaCierrePreparacionRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `enviadoEn` | fecha-hora ISO o null | sí |  |
| `revisadoEn` | fecha-hora ISO o null | sí |  |
| `comentarioRevision` | texto o null | sí |  |
| `detalles` | DetallePreparacionRespuesta[] | sí |  |
| `detalles[].id` | texto | sí |  |
| `detalles[].preparacionId` | texto | sí |  |
| `detalles[].disenoId` | texto | sí |  |
| `detalles[].disenoNombre` | texto | sí |  |
| `detalles[].telaValorId` | texto | sí |  |
| `detalles[].telaCodigo` | texto | sí |  |
| `detalles[].telaEtiqueta` | texto | sí |  |
| `detalles[].anchoCm` | número | sí |  |
| `detalles[].largoCm` | número | sí |  |
| `detalles[].tienePreview` | booleano | sí | ej. true |
| `disenosPendientes` | DisenoPendientePreparacionRespuesta[] | sí |  |
| `disenosPendientes[].id` | texto | sí |  |
| `disenosPendientes[].nombre` | texto | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `GET /api/preparaciones/{id}`

Detalle del intento, sus partes y las telas del pedido

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `id`

- **Respuesta 200** (PreparacionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `numero` | número | sí |  |
| `estado` | enum(BORRADOR / PARA_REVISION / OBSERVADA / APROBADA / INVALIDADA) | sí |  |
| `cierreDiseno` | ReferenciaCierrePreparacionRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | ReferenciaCierrePreparacionRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `enviadoEn` | fecha-hora ISO o null | sí |  |
| `revisadoEn` | fecha-hora ISO o null | sí |  |
| `comentarioRevision` | texto o null | sí |  |
| `detalles` | DetallePreparacionRespuesta[] | sí |  |
| `detalles[].id` | texto | sí |  |
| `detalles[].preparacionId` | texto | sí |  |
| `detalles[].disenoId` | texto | sí |  |
| `detalles[].disenoNombre` | texto | sí |  |
| `detalles[].telaValorId` | texto | sí |  |
| `detalles[].telaCodigo` | texto | sí |  |
| `detalles[].telaEtiqueta` | texto | sí |  |
| `detalles[].anchoCm` | número | sí |  |
| `detalles[].largoCm` | número | sí |  |
| `detalles[].tienePreview` | booleano | sí | ej. true |
| `disenosPendientes` | DisenoPendientePreparacionRespuesta[] | sí |  |
| `disenosPendientes[].id` | texto | sí |  |
| `disenosPendientes[].nombre` | texto | sí |  |

- **Errores posibles:** 401, 404.

#### `POST /api/preparaciones/{id}/enviar-revision`

Enviar a revisión de Recepción; avisa internamente a Recepción

- **Quién puede llamarlo:** ADMINISTRADOR, DISENO
- **Parámetros de ruta:** `id`

- **Respuesta 201** (PreparacionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `numero` | número | sí |  |
| `estado` | enum(BORRADOR / PARA_REVISION / OBSERVADA / APROBADA / INVALIDADA) | sí |  |
| `cierreDiseno` | ReferenciaCierrePreparacionRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | ReferenciaCierrePreparacionRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `enviadoEn` | fecha-hora ISO o null | sí |  |
| `revisadoEn` | fecha-hora ISO o null | sí |  |
| `comentarioRevision` | texto o null | sí |  |
| `detalles` | DetallePreparacionRespuesta[] | sí |  |
| `detalles[].id` | texto | sí |  |
| `detalles[].preparacionId` | texto | sí |  |
| `detalles[].disenoId` | texto | sí |  |
| `detalles[].disenoNombre` | texto | sí |  |
| `detalles[].telaValorId` | texto | sí |  |
| `detalles[].telaCodigo` | texto | sí |  |
| `detalles[].telaEtiqueta` | texto | sí |  |
| `detalles[].anchoCm` | número | sí |  |
| `detalles[].largoCm` | número | sí |  |
| `detalles[].tienePreview` | booleano | sí | ej. true |
| `disenosPendientes` | DisenoPendientePreparacionRespuesta[] | sí |  |
| `disenosPendientes[].id` | texto | sí |  |
| `disenosPendientes[].nombre` | texto | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `POST /api/preparaciones/{id}/observar`

Observar con comentario obligatorio; avisa internamente a Diseño

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema ObservarPreparacionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `comentario` | texto | sí | ej. "El ancho de las mangas no coincide con el molde" |

- **Respuesta 201** (PreparacionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `numero` | número | sí |  |
| `estado` | enum(BORRADOR / PARA_REVISION / OBSERVADA / APROBADA / INVALIDADA) | sí |  |
| `cierreDiseno` | ReferenciaCierrePreparacionRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | ReferenciaCierrePreparacionRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `enviadoEn` | fecha-hora ISO o null | sí |  |
| `revisadoEn` | fecha-hora ISO o null | sí |  |
| `comentarioRevision` | texto o null | sí |  |
| `detalles` | DetallePreparacionRespuesta[] | sí |  |
| `detalles[].id` | texto | sí |  |
| `detalles[].preparacionId` | texto | sí |  |
| `detalles[].disenoId` | texto | sí |  |
| `detalles[].disenoNombre` | texto | sí |  |
| `detalles[].telaValorId` | texto | sí |  |
| `detalles[].telaCodigo` | texto | sí |  |
| `detalles[].telaEtiqueta` | texto | sí |  |
| `detalles[].anchoCm` | número | sí |  |
| `detalles[].largoCm` | número | sí |  |
| `detalles[].tienePreview` | booleano | sí | ej. true |
| `disenosPendientes` | DisenoPendientePreparacionRespuesta[] | sí |  |
| `disenosPendientes[].id` | texto | sí |  |
| `disenosPendientes[].nombre` | texto | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `POST /api/preparaciones/{id}/aprobar`

Aprobar el intento; exige detalle completo por cada diseño usado

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema AprobarPreparacionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `comentario` | texto | no |  |

- **Respuesta 201** (PreparacionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `numero` | número | sí |  |
| `estado` | enum(BORRADOR / PARA_REVISION / OBSERVADA / APROBADA / INVALIDADA) | sí |  |
| `cierreDiseno` | ReferenciaCierrePreparacionRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | ReferenciaCierrePreparacionRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `enviadoEn` | fecha-hora ISO o null | sí |  |
| `revisadoEn` | fecha-hora ISO o null | sí |  |
| `comentarioRevision` | texto o null | sí |  |
| `detalles` | DetallePreparacionRespuesta[] | sí |  |
| `detalles[].id` | texto | sí |  |
| `detalles[].preparacionId` | texto | sí |  |
| `detalles[].disenoId` | texto | sí |  |
| `detalles[].disenoNombre` | texto | sí |  |
| `detalles[].telaValorId` | texto | sí |  |
| `detalles[].telaCodigo` | texto | sí |  |
| `detalles[].telaEtiqueta` | texto | sí |  |
| `detalles[].anchoCm` | número | sí |  |
| `detalles[].largoCm` | número | sí |  |
| `detalles[].tienePreview` | booleano | sí | ej. true |
| `disenosPendientes` | DisenoPendientePreparacionRespuesta[] | sí |  |
| `disenosPendientes[].id` | texto | sí |  |
| `disenosPendientes[].nombre` | texto | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `POST /api/preparaciones/{id}/partes`

Agregar una hoja TIF o una parte de RIB a la preparación

- **Quién puede llamarlo:** ADMINISTRADOR, DISENO
- **Parámetros de ruta:** `id`

- **Cuerpo** (multipart/form-data, esquema GuardarPartePreparacionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `numero` | número | no |  |
| `tipo` | enum(TELA / RIB) | sí |  |
| `telaValorId` | texto | no |  |
| `anchoCm` | número | sí |  |
| `largoCm` | número | sí |  |
| `preview` | archivo | no | Vista previa PNG, JPG o WEBP de hasta 3 MB |

- **Respuesta 201** (PreparacionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `numero` | número | sí |  |
| `formato` | enum(LEGADO / PARTES) | sí |  |
| `estado` | enum(BORRADOR / PARA_REVISION / OBSERVADA / APROBADA / INVALIDADA) | sí |  |
| `cierreDiseno` | ReferenciaCierrePreparacionRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | ReferenciaCierrePreparacionRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `enviadoEn` | fecha-hora ISO o null | sí |  |
| `revisadoEn` | fecha-hora ISO o null | sí |  |
| `comentarioRevision` | texto o null | sí |  |
| `detalles` | DetallePreparacionRespuesta[] | sí |  |
| `detalles[].id` | texto | sí |  |
| `detalles[].preparacionId` | texto | sí |  |
| `detalles[].disenoId` | texto | sí |  |
| `detalles[].disenoNombre` | texto | sí |  |
| `detalles[].telaValorId` | texto | sí |  |
| `detalles[].telaCodigo` | texto | sí |  |
| `detalles[].telaEtiqueta` | texto | sí |  |
| `detalles[].anchoCm` | número | sí |  |
| `detalles[].largoCm` | número | sí |  |
| `detalles[].tienePreview` | booleano | sí | ej. True |
| `partes` | PartePreparacionRespuesta[] | sí |  |
| `partes[].id` | texto | sí |  |
| `partes[].numero` | número | sí |  |
| `partes[].tipo` | enum(TELA / RIB) | sí |  |
| `partes[].telaValorId` | texto o null | sí |  |
| `partes[].telaEtiqueta` | texto o null | sí |  |
| `partes[].anchoCm` | número | sí |  |
| `partes[].largoCm` | número | sí |  |
| `partes[].tienePreview` | booleano | sí |  |
| `telasPedido` | TelaPreparacionRespuesta[] | sí |  |
| `telasPedido[].id` | texto | sí |  |
| `telasPedido[].codigo` | texto | sí |  |
| `telasPedido[].etiqueta` | texto | sí |  |
| `resumenPartes` | ResumenPartesPreparacionRespuesta | sí |  |
| `resumenPartes.totalPartes` | número | sí |  |
| `resumenPartes.largoTotalCm` | número | sí |  |
| `resumenPartes.partesRib` | número | sí |  |
| `resumenPartes.largoRibCm` | número | sí |  |
| `resumenPartes.telas` | ResumenTelaPreparacionRespuesta[] | sí |  |
| `resumenPartes.telas[].telaValorId` | texto | sí |  |
| `resumenPartes.telas[].telaEtiqueta` | texto | sí |  |
| `resumenPartes.telas[].partes` | número | sí |  |
| `resumenPartes.telas[].largoTotalCm` | número | sí |  |
| `disenosPendientes` | DisenoPendientePreparacionRespuesta[] | sí |  |
| `disenosPendientes[].id` | texto | sí |  |
| `disenosPendientes[].nombre` | texto | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `PUT /api/preparaciones/{id}/partes/{parteId}`

Corregir medidas, tela o vista previa de una parte

- **Quién puede llamarlo:** ADMINISTRADOR, DISENO
- **Parámetros de ruta:** `id`, `parteId`

- **Cuerpo** (multipart/form-data, esquema GuardarPartePreparacionDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `numero` | número | no |  |
| `tipo` | enum(TELA / RIB) | sí |  |
| `telaValorId` | texto | no |  |
| `anchoCm` | número | sí |  |
| `largoCm` | número | sí |  |
| `preview` | archivo | no | Vista previa PNG, JPG o WEBP de hasta 3 MB |

- **Respuesta 200** (PreparacionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `numero` | número | sí |  |
| `formato` | enum(LEGADO / PARTES) | sí |  |
| `estado` | enum(BORRADOR / PARA_REVISION / OBSERVADA / APROBADA / INVALIDADA) | sí |  |
| `cierreDiseno` | ReferenciaCierrePreparacionRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | ReferenciaCierrePreparacionRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `enviadoEn` | fecha-hora ISO o null | sí |  |
| `revisadoEn` | fecha-hora ISO o null | sí |  |
| `comentarioRevision` | texto o null | sí |  |
| `detalles` | DetallePreparacionRespuesta[] | sí |  |
| `detalles[].id` | texto | sí |  |
| `detalles[].preparacionId` | texto | sí |  |
| `detalles[].disenoId` | texto | sí |  |
| `detalles[].disenoNombre` | texto | sí |  |
| `detalles[].telaValorId` | texto | sí |  |
| `detalles[].telaCodigo` | texto | sí |  |
| `detalles[].telaEtiqueta` | texto | sí |  |
| `detalles[].anchoCm` | número | sí |  |
| `detalles[].largoCm` | número | sí |  |
| `detalles[].tienePreview` | booleano | sí | ej. True |
| `partes` | PartePreparacionRespuesta[] | sí |  |
| `partes[].id` | texto | sí |  |
| `partes[].numero` | número | sí |  |
| `partes[].tipo` | enum(TELA / RIB) | sí |  |
| `partes[].telaValorId` | texto o null | sí |  |
| `partes[].telaEtiqueta` | texto o null | sí |  |
| `partes[].anchoCm` | número | sí |  |
| `partes[].largoCm` | número | sí |  |
| `partes[].tienePreview` | booleano | sí |  |
| `telasPedido` | TelaPreparacionRespuesta[] | sí |  |
| `telasPedido[].id` | texto | sí |  |
| `telasPedido[].codigo` | texto | sí |  |
| `telasPedido[].etiqueta` | texto | sí |  |
| `resumenPartes` | ResumenPartesPreparacionRespuesta | sí |  |
| `resumenPartes.totalPartes` | número | sí |  |
| `resumenPartes.largoTotalCm` | número | sí |  |
| `resumenPartes.partesRib` | número | sí |  |
| `resumenPartes.largoRibCm` | número | sí |  |
| `resumenPartes.telas` | ResumenTelaPreparacionRespuesta[] | sí |  |
| `resumenPartes.telas[].telaValorId` | texto | sí |  |
| `resumenPartes.telas[].telaEtiqueta` | texto | sí |  |
| `resumenPartes.telas[].partes` | número | sí |  |
| `resumenPartes.telas[].largoTotalCm` | número | sí |  |
| `disenosPendientes` | DisenoPendientePreparacionRespuesta[] | sí |  |
| `disenosPendientes[].id` | texto | sí |  |
| `disenosPendientes[].nombre` | texto | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `DELETE /api/preparaciones/{id}/partes/{parteId}`



- **Quién puede llamarlo:** ADMINISTRADOR, DISENO
- **Parámetros de ruta:** `id`, `parteId`

- **Respuesta 200** (PreparacionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `numero` | número | sí |  |
| `formato` | enum(LEGADO / PARTES) | sí |  |
| `estado` | enum(BORRADOR / PARA_REVISION / OBSERVADA / APROBADA / INVALIDADA) | sí |  |
| `cierreDiseno` | ReferenciaCierrePreparacionRespuesta | sí |  |
| `cierreDiseno.id` | texto | sí |  |
| `cierreDiseno.numero` | número | sí |  |
| `cierreLista` | ReferenciaCierrePreparacionRespuesta | sí |  |
| `cierreLista.id` | texto | sí |  |
| `cierreLista.numero` | número | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `enviadoEn` | fecha-hora ISO o null | sí |  |
| `revisadoEn` | fecha-hora ISO o null | sí |  |
| `comentarioRevision` | texto o null | sí |  |
| `detalles` | DetallePreparacionRespuesta[] | sí |  |
| `detalles[].id` | texto | sí |  |
| `detalles[].preparacionId` | texto | sí |  |
| `detalles[].disenoId` | texto | sí |  |
| `detalles[].disenoNombre` | texto | sí |  |
| `detalles[].telaValorId` | texto | sí |  |
| `detalles[].telaCodigo` | texto | sí |  |
| `detalles[].telaEtiqueta` | texto | sí |  |
| `detalles[].anchoCm` | número | sí |  |
| `detalles[].largoCm` | número | sí |  |
| `detalles[].tienePreview` | booleano | sí | ej. True |
| `partes` | PartePreparacionRespuesta[] | sí |  |
| `partes[].id` | texto | sí |  |
| `partes[].numero` | número | sí |  |
| `partes[].tipo` | enum(TELA / RIB) | sí |  |
| `partes[].telaValorId` | texto o null | sí |  |
| `partes[].telaEtiqueta` | texto o null | sí |  |
| `partes[].anchoCm` | número | sí |  |
| `partes[].largoCm` | número | sí |  |
| `partes[].tienePreview` | booleano | sí |  |
| `telasPedido` | TelaPreparacionRespuesta[] | sí |  |
| `telasPedido[].id` | texto | sí |  |
| `telasPedido[].codigo` | texto | sí |  |
| `telasPedido[].etiqueta` | texto | sí |  |
| `resumenPartes` | ResumenPartesPreparacionRespuesta | sí |  |
| `resumenPartes.totalPartes` | número | sí |  |
| `resumenPartes.largoTotalCm` | número | sí |  |
| `resumenPartes.partesRib` | número | sí |  |
| `resumenPartes.largoRibCm` | número | sí |  |
| `resumenPartes.telas` | ResumenTelaPreparacionRespuesta[] | sí |  |
| `resumenPartes.telas[].telaValorId` | texto | sí |  |
| `resumenPartes.telas[].telaEtiqueta` | texto | sí |  |
| `resumenPartes.telas[].partes` | número | sí |  |
| `resumenPartes.telas[].largoTotalCm` | número | sí |  |
| `disenosPendientes` | DisenoPendientePreparacionRespuesta[] | sí |  |
| `disenosPendientes[].id` | texto | sí |  |
| `disenosPendientes[].nombre` | texto | sí |  |

- **Errores posibles:** 401, 403, 404, 409.

#### `GET /api/preparaciones/{id}/partes/{parteId}/preview`



- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `id`, `parteId`

- **Respuesta 200** (EnlacePreviewPreparacionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `url` | texto | sí |  |
| `expiraEnSegundos` | número | sí |  |

- **Errores posibles:** 401, 404.

### Producción

#### `GET /api/pedidos/{pedidoId}/produccion`

Registro de inicio y finalización de Producción del pedido

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 200** (ProduccionPedidoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `pedidoId` | texto | sí |  |
| `estadoPedido` | enum(BORRADOR / EN_CONFIGURACION / EN_RECOLECCION / EN_REVISION / EN_DISENO / COLA_PRODUCCION / EN_PRODUCCION / LISTO_PARA_ENTREGA / ENTREGADO / CANCELADO) | sí |  |
| `control` | ControlProduccionRespuesta o null | sí |  |
| `control.id` | texto | sí |  |
| `control.pedidoId` | texto | sí |  |
| `control.iniciadoPor` | OperarioProduccionRespuesta o null | sí |  |
| `control.iniciadoPor.id` | texto | sí |  |
| `control.iniciadoPor.nombre` | texto | sí |  |
| `control.iniciadoEn` | fecha-hora ISO o null | sí |  |
| `control.finalizadoPor` | OperarioProduccionRespuesta o null | sí |  |
| `control.finalizadoPor.id` | texto | sí |  |
| `control.finalizadoPor.nombre` | texto | sí |  |
| `control.finalizadoEn` | fecha-hora ISO o null | sí |  |

- **Errores posibles:** 401, 404.

#### `POST /api/pedidos/{pedidoId}/produccion/iniciar`

Registrar el inicio y pasar el pedido de COLA_PRODUCCION a EN_PRODUCCION

- **Quién puede llamarlo:** OPERARIO_PRODUCCION
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 201** (ProduccionPedidoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `pedidoId` | texto | sí |  |
| `estadoPedido` | enum(BORRADOR / EN_CONFIGURACION / EN_RECOLECCION / EN_REVISION / EN_DISENO / COLA_PRODUCCION / EN_PRODUCCION / LISTO_PARA_ENTREGA / ENTREGADO / CANCELADO) | sí |  |
| `control` | ControlProduccionRespuesta o null | sí |  |
| `control.id` | texto | sí |  |
| `control.pedidoId` | texto | sí |  |
| `control.iniciadoPor` | OperarioProduccionRespuesta o null | sí |  |
| `control.iniciadoPor.id` | texto | sí |  |
| `control.iniciadoPor.nombre` | texto | sí |  |
| `control.iniciadoEn` | fecha-hora ISO o null | sí |  |
| `control.finalizadoPor` | OperarioProduccionRespuesta o null | sí |  |
| `control.finalizadoPor.id` | texto | sí |  |
| `control.finalizadoPor.nombre` | texto | sí |  |
| `control.finalizadoEn` | fecha-hora ISO o null | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `POST /api/pedidos/{pedidoId}/produccion/finalizar`

Registrar la finalización y pasar el pedido de EN_PRODUCCION a LISTO_PARA_ENTREGA

- **Quién puede llamarlo:** OPERARIO_PRODUCCION
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 201** (ProduccionPedidoRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `pedidoId` | texto | sí |  |
| `estadoPedido` | enum(BORRADOR / EN_CONFIGURACION / EN_RECOLECCION / EN_REVISION / EN_DISENO / COLA_PRODUCCION / EN_PRODUCCION / LISTO_PARA_ENTREGA / ENTREGADO / CANCELADO) | sí |  |
| `control` | ControlProduccionRespuesta o null | sí |  |
| `control.id` | texto | sí |  |
| `control.pedidoId` | texto | sí |  |
| `control.iniciadoPor` | OperarioProduccionRespuesta o null | sí |  |
| `control.iniciadoPor.id` | texto | sí |  |
| `control.iniciadoPor.nombre` | texto | sí |  |
| `control.iniciadoEn` | fecha-hora ISO o null | sí |  |
| `control.finalizadoPor` | OperarioProduccionRespuesta o null | sí |  |
| `control.finalizadoPor.id` | texto | sí |  |
| `control.finalizadoPor.nombre` | texto | sí |  |
| `control.finalizadoEn` | fecha-hora ISO o null | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

### Nesting

#### `GET /api/nestings`

Nestings con sus partes y el consumo por pedido

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de consulta:** `pedidoId` texto; `telaId` texto

- **Respuesta 200** (NestingRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí |  |
| `telaId` | texto | sí |  |
| `telaCodigo` | texto | sí |  |
| `telaEtiqueta` | texto | sí |  |
| `anchoImpresionCm` | número | sí |  |
| `largoTotalCm` | número | sí |  |
| `tienePreview` | booleano | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `partes` | ParteNestingRespuesta[] | sí |  |
| `partes[].id` | texto | sí |  |
| `partes[].nestingId` | texto | sí |  |
| `partes[].pedidoId` | texto | sí |  |
| `partes[].pedidoCodigo` | texto | sí |  |
| `partes[].preparacionDetalleId` | texto | sí |  |
| `partes[].disenoId` | texto | sí |  |
| `partes[].disenoNombre` | texto | sí |  |
| `partes[].numeroParte` | número | sí |  |
| `partes[].anchoCm` | número | sí |  |
| `partes[].largoCm` | número | sí |  |
| `partes[].esRib` | booleano | sí |  |
| `areaPartesCm2` | número | sí |  |
| `consumoPorPedido` | ConsumoPedidoNestingRespuesta[] | sí |  |
| `consumoPorPedido[].pedidoId` | texto | sí |  |
| `consumoPorPedido[].pedidoCodigo` | texto | sí |  |
| `consumoPorPedido[].partes` | número | sí |  |
| `consumoPorPedido[].areaCm2` | número | sí |  |
| `consumoPorPedido[].largoProporcionalCm` | número | sí |  |

- **Errores posibles:** 401.

#### `POST /api/nestings`

Crear un nesting de una tela; preview liviano opcional (campo preview)

- **Quién puede llamarlo:** ADMINISTRADOR, DISENO, OPERARIO_PRODUCCION
- **Cuerpo** (multipart/form-data, esquema CrearNestingDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `codigo` | texto | sí | ej. "NST-2026-0001" |
| `telaId` | texto | sí | Valor del atributo TELA con el que se imprime este nesting |
| `anchoImpresionCm` | número (mín 1) | no |  |
| `largoTotalCm` | número (mín 1) | sí | ej. 1500 |

- **Respuesta 201** (NestingRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí |  |
| `telaId` | texto | sí |  |
| `telaCodigo` | texto | sí |  |
| `telaEtiqueta` | texto | sí |  |
| `anchoImpresionCm` | número | sí |  |
| `largoTotalCm` | número | sí |  |
| `tienePreview` | booleano | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `partes` | ParteNestingRespuesta[] | sí |  |
| `partes[].id` | texto | sí |  |
| `partes[].nestingId` | texto | sí |  |
| `partes[].pedidoId` | texto | sí |  |
| `partes[].pedidoCodigo` | texto | sí |  |
| `partes[].preparacionDetalleId` | texto | sí |  |
| `partes[].disenoId` | texto | sí |  |
| `partes[].disenoNombre` | texto | sí |  |
| `partes[].numeroParte` | número | sí |  |
| `partes[].anchoCm` | número | sí |  |
| `partes[].largoCm` | número | sí |  |
| `partes[].esRib` | booleano | sí |  |
| `areaPartesCm2` | número | sí |  |
| `consumoPorPedido` | ConsumoPedidoNestingRespuesta[] | sí |  |
| `consumoPorPedido[].pedidoId` | texto | sí |  |
| `consumoPorPedido[].pedidoCodigo` | texto | sí |  |
| `consumoPorPedido[].partes` | número | sí |  |
| `consumoPorPedido[].areaCm2` | número | sí |  |
| `consumoPorPedido[].largoProporcionalCm` | número | sí |  |

- **Errores posibles:** 400, 401, 403, 409.

#### `GET /api/nestings/{id}`

Detalle del nesting con partes, área y consumo proporcional por pedido

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `id`

- **Respuesta 200** (NestingRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí |  |
| `telaId` | texto | sí |  |
| `telaCodigo` | texto | sí |  |
| `telaEtiqueta` | texto | sí |  |
| `anchoImpresionCm` | número | sí |  |
| `largoTotalCm` | número | sí |  |
| `tienePreview` | booleano | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `partes` | ParteNestingRespuesta[] | sí |  |
| `partes[].id` | texto | sí |  |
| `partes[].nestingId` | texto | sí |  |
| `partes[].pedidoId` | texto | sí |  |
| `partes[].pedidoCodigo` | texto | sí |  |
| `partes[].preparacionDetalleId` | texto | sí |  |
| `partes[].disenoId` | texto | sí |  |
| `partes[].disenoNombre` | texto | sí |  |
| `partes[].numeroParte` | número | sí |  |
| `partes[].anchoCm` | número | sí |  |
| `partes[].largoCm` | número | sí |  |
| `partes[].esRib` | booleano | sí |  |
| `areaPartesCm2` | número | sí |  |
| `consumoPorPedido` | ConsumoPedidoNestingRespuesta[] | sí |  |
| `consumoPorPedido[].pedidoId` | texto | sí |  |
| `consumoPorPedido[].pedidoCodigo` | texto | sí |  |
| `consumoPorPedido[].partes` | número | sí |  |
| `consumoPorPedido[].areaCm2` | número | sí |  |
| `consumoPorPedido[].largoProporcionalCm` | número | sí |  |

- **Errores posibles:** 401, 404.

#### `PATCH /api/nestings/{id}`

Actualizar el largo total consumido del nesting

- **Quién puede llamarlo:** ADMINISTRADOR, DISENO, OPERARIO_PRODUCCION
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema ActualizarNestingDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `largoTotalCm` | número (mín 1) | sí | ej. 1600 |

- **Respuesta 200** (NestingRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí |  |
| `telaId` | texto | sí |  |
| `telaCodigo` | texto | sí |  |
| `telaEtiqueta` | texto | sí |  |
| `anchoImpresionCm` | número | sí |  |
| `largoTotalCm` | número | sí |  |
| `tienePreview` | booleano | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `partes` | ParteNestingRespuesta[] | sí |  |
| `partes[].id` | texto | sí |  |
| `partes[].nestingId` | texto | sí |  |
| `partes[].pedidoId` | texto | sí |  |
| `partes[].pedidoCodigo` | texto | sí |  |
| `partes[].preparacionDetalleId` | texto | sí |  |
| `partes[].disenoId` | texto | sí |  |
| `partes[].disenoNombre` | texto | sí |  |
| `partes[].numeroParte` | número | sí |  |
| `partes[].anchoCm` | número | sí |  |
| `partes[].largoCm` | número | sí |  |
| `partes[].esRib` | booleano | sí |  |
| `areaPartesCm2` | número | sí |  |
| `consumoPorPedido` | ConsumoPedidoNestingRespuesta[] | sí |  |
| `consumoPorPedido[].pedidoId` | texto | sí |  |
| `consumoPorPedido[].pedidoCodigo` | texto | sí |  |
| `consumoPorPedido[].partes` | número | sí |  |
| `consumoPorPedido[].areaCm2` | número | sí |  |
| `consumoPorPedido[].largoProporcionalCm` | número | sí |  |

- **Errores posibles:** 400, 401, 403, 404.

#### `GET /api/nestings/{id}/preview`

Enlace temporal de descarga del preview del nesting

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `id`

- **Respuesta 200** (EnlacePreviewNestingRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `url` | texto | sí |  |
| `expiraEnSegundos` | número | sí |  |

- **Errores posibles:** 401, 404.

#### `POST /api/nestings/{id}/partes`

Agregar una parte ligada al detalle aprobado de un pedido, de la misma tela y no más ancha que el nesting

- **Quién puede llamarlo:** ADMINISTRADOR, DISENO, OPERARIO_PRODUCCION
- **Parámetros de ruta:** `id`
- **Cuerpo** (application/json, esquema CrearParteNestingDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `pedidoId` | texto | sí | Pedido al que pertenece la parte; un nesting puede mezclar pedidos |
| `preparacionProduccionDetalleId` | texto | sí | Detalle de la preparación aprobada de ese pedido |
| `numeroParte` | número (mín 1) | no | Si se omite, se asigna el siguiente número del nesting |
| `anchoCm` | número (mín 1) | sí | ej. 60 |
| `largoCm` | número (mín 1) | sí | ej. 75 |
| `esRib` | booleano | no |  |

- **Respuesta 201** (NestingRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí |  |
| `telaId` | texto | sí |  |
| `telaCodigo` | texto | sí |  |
| `telaEtiqueta` | texto | sí |  |
| `anchoImpresionCm` | número | sí |  |
| `largoTotalCm` | número | sí |  |
| `tienePreview` | booleano | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `partes` | ParteNestingRespuesta[] | sí |  |
| `partes[].id` | texto | sí |  |
| `partes[].nestingId` | texto | sí |  |
| `partes[].pedidoId` | texto | sí |  |
| `partes[].pedidoCodigo` | texto | sí |  |
| `partes[].preparacionDetalleId` | texto | sí |  |
| `partes[].disenoId` | texto | sí |  |
| `partes[].disenoNombre` | texto | sí |  |
| `partes[].numeroParte` | número | sí |  |
| `partes[].anchoCm` | número | sí |  |
| `partes[].largoCm` | número | sí |  |
| `partes[].esRib` | booleano | sí |  |
| `areaPartesCm2` | número | sí |  |
| `consumoPorPedido` | ConsumoPedidoNestingRespuesta[] | sí |  |
| `consumoPorPedido[].pedidoId` | texto | sí |  |
| `consumoPorPedido[].pedidoCodigo` | texto | sí |  |
| `consumoPorPedido[].partes` | número | sí |  |
| `consumoPorPedido[].areaCm2` | número | sí |  |
| `consumoPorPedido[].largoProporcionalCm` | número | sí |  |

- **Errores posibles:** 400, 401, 403, 404, 409.

#### `DELETE /api/nestings/{id}/partes/{parteId}`

Quitar una parte del nesting

- **Quién puede llamarlo:** ADMINISTRADOR, DISENO, OPERARIO_PRODUCCION
- **Parámetros de ruta:** `id`, `parteId`

- **Respuesta 200** (NestingRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí |  |
| `telaId` | texto | sí |  |
| `telaCodigo` | texto | sí |  |
| `telaEtiqueta` | texto | sí |  |
| `anchoImpresionCm` | número | sí |  |
| `largoTotalCm` | número | sí |  |
| `tienePreview` | booleano | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `partes` | ParteNestingRespuesta[] | sí |  |
| `partes[].id` | texto | sí |  |
| `partes[].nestingId` | texto | sí |  |
| `partes[].pedidoId` | texto | sí |  |
| `partes[].pedidoCodigo` | texto | sí |  |
| `partes[].preparacionDetalleId` | texto | sí |  |
| `partes[].disenoId` | texto | sí |  |
| `partes[].disenoNombre` | texto | sí |  |
| `partes[].numeroParte` | número | sí |  |
| `partes[].anchoCm` | número | sí |  |
| `partes[].largoCm` | número | sí |  |
| `partes[].esRib` | booleano | sí |  |
| `areaPartesCm2` | número | sí |  |
| `consumoPorPedido` | ConsumoPedidoNestingRespuesta[] | sí |  |
| `consumoPorPedido[].pedidoId` | texto | sí |  |
| `consumoPorPedido[].pedidoCodigo` | texto | sí |  |
| `consumoPorPedido[].partes` | número | sí |  |
| `consumoPorPedido[].areaCm2` | número | sí |  |
| `consumoPorPedido[].largoProporcionalCm` | número | sí |  |

- **Errores posibles:** 401, 403, 404.

### Notificaciones

#### `GET /api/notificaciones`

Avisos internos del usuario autenticado, los más recientes primero

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de consulta:** `noLeidas` texto (true para devolver solo las no leídas)

- **Respuesta 200** (NotificacionRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `tipo` | enum(PREPARACION_PARA_REVISION / PREPARACION_OBSERVADA / BLOQUE_REABIERTO / ENLACE_EXPIRADO / PEDIDO_CANCELADO) | sí |  |
| `entidad` | texto o null | sí |  |
| `entidadId` | texto o null | sí |  |
| `mensaje` | texto | sí |  |
| `creadaEn` | fecha-hora ISO | sí |  |
| `leidaEn` | fecha-hora ISO o null | sí |  |
| `pedido` | PedidoDeNotificacionRespuesta | sí |  |
| `pedido.id` | texto | sí |  |
| `pedido.codigo` | texto | sí |  |

- **Errores posibles:** 401.

#### `PATCH /api/notificaciones/leidas`

Marcar como leídas todas las notificaciones del usuario

- **Quién puede llamarlo:** Cualquier usuario autenticado

- **Respuesta 200** (NotificacionesMarcadasRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `marcadas` | número | sí |  |

- **Errores posibles:** 401.

#### `PATCH /api/notificaciones/{id}/leida`

Marcar una notificación propia como leída

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `id`

- **Respuesta 200** (NotificacionRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `tipo` | enum(PREPARACION_PARA_REVISION / PREPARACION_OBSERVADA / BLOQUE_REABIERTO / ENLACE_EXPIRADO / PEDIDO_CANCELADO) | sí |  |
| `entidad` | texto o null | sí |  |
| `entidadId` | texto o null | sí |  |
| `mensaje` | texto | sí |  |
| `creadaEn` | fecha-hora ISO | sí |  |
| `leidaEn` | fecha-hora ISO o null | sí |  |
| `pedido` | PedidoDeNotificacionRespuesta | sí |  |
| `pedido.id` | texto | sí |  |
| `pedido.codigo` | texto | sí |  |

- **Errores posibles:** 401, 404.

#### `GET /api/notificaciones/preparaciones-disponibles`

Preparaciones disponibles para tomar por Diseño

- **Quién puede llamarlo:** DISENO

- **Respuesta 200** (PreparacionDisponibleRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí |  |
| `nombreProyecto` | texto o null | sí |  |
| `fechaCompromiso` | fecha-hora ISO o null | sí |  |

- **Errores posibles:** 401, 403.

#### `POST /api/notificaciones/preparaciones-disponibles/{pedidoId}/tomar`

Tomar una preparación disponible y asignarse como diseñador

- **Quién puede llamarlo:** DISENO
- **Parámetros de ruta:** `pedidoId`

- **Respuesta 200** (PreparacionTomadaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `pedidoId` | texto | sí |  |

- **Errores posibles:** 401, 403, 404, 409.

### Solicitudes de cambio

#### `GET /api/pedidos/{pedidoId}/solicitudes-cambio`

Solicitudes de cambio del pedido, con filtro opcional por estado

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `pedidoId`
- **Parámetros de consulta:** `estado` enum(ABIERTA / ATENDIDA)

- **Respuesta 200** (SolicitudCambioRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `prendaId` | texto o null | sí |  |
| `prenda` | PrendaDeSolicitudRespuesta o null | sí |  |
| `prenda.id` | texto | sí |  |
| `prenda.numero` | texto o null | sí |  |
| `prenda.nombreEnPrenda` | texto o null | sí |  |
| `descripcion` | texto | sí |  |
| `solicitanteNombre` | texto | sí |  |
| `estado` | enum(ABIERTA / ATENDIDA) | sí |  |
| `registradoPorNombre` | texto | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `atendidoPorNombre` | texto o null | sí |  |
| `atendidoEn` | fecha-hora ISO o null | sí |  |

- **Errores posibles:** 401, 404.

#### `POST /api/pedidos/{pedidoId}/solicitudes-cambio`

Registrar una solicitud humana de cambio, opcionalmente ligada a una prenda

- **Quién puede llamarlo:** ADMINISTRADOR, RECEPCIONISTA
- **Parámetros de ruta:** `pedidoId`
- **Cuerpo** (application/json, esquema CrearSolicitudCambioDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `descripcion` | texto | sí | ej. "Cambiar el número del jugador 7 a 17" |
| `solicitanteNombre` | texto | sí | Quién pidió el cambio; texto libre; ej. "Directora del colegio" |
| `prendaId` | texto | no | Prenda del pedido a la que se refiere |

- **Respuesta 201** (SolicitudCambioRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `prendaId` | texto o null | sí |  |
| `prenda` | PrendaDeSolicitudRespuesta o null | sí |  |
| `prenda.id` | texto | sí |  |
| `prenda.numero` | texto o null | sí |  |
| `prenda.nombreEnPrenda` | texto o null | sí |  |
| `descripcion` | texto | sí |  |
| `solicitanteNombre` | texto | sí |  |
| `estado` | enum(ABIERTA / ATENDIDA) | sí |  |
| `registradoPorNombre` | texto | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `atendidoPorNombre` | texto o null | sí |  |
| `atendidoEn` | fecha-hora ISO o null | sí |  |

- **Errores posibles:** 400, 401, 403, 404.

#### `POST /api/solicitudes-cambio/{id}/atender`

Marcar la solicitud como ATENDIDA; no se puede deshacer ni borrar

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de ruta:** `id`

- **Respuesta 201** (SolicitudCambioRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `prendaId` | texto o null | sí |  |
| `prenda` | PrendaDeSolicitudRespuesta o null | sí |  |
| `prenda.id` | texto | sí |  |
| `prenda.numero` | texto o null | sí |  |
| `prenda.nombreEnPrenda` | texto o null | sí |  |
| `descripcion` | texto | sí |  |
| `solicitanteNombre` | texto | sí |  |
| `estado` | enum(ABIERTA / ATENDIDA) | sí |  |
| `registradoPorNombre` | texto | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |
| `atendidoPorNombre` | texto o null | sí |  |
| `atendidoEn` | fecha-hora ISO o null | sí |  |

- **Errores posibles:** 401, 404, 409.

### Configuración de la empresa

#### `GET /api/configuracion/empresa`

Datos de la empresa que van en el documento de la proforma (cuenta, CCI, contacto, plazos, IGV)

- **Quién puede llamarlo:** ADMINISTRADOR

- **Respuesta 200** (ConfiguracionEmpresaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `razonSocial` | texto | sí |  |
| `numeroCuenta` | texto | sí |  |
| `cci` | texto | sí |  |
| `telefono` | texto | sí |  |
| `instagram` | texto | sí |  |
| `servicioPorDefecto` | texto | sí |  |
| `tiempoEntrega` | texto | sí |  |
| `inicioProyecto` | texto | sí |  |
| `igvPorcentaje` | texto | sí | ej. 18.00 |
| `igvIncluido` | booleano | sí |  |
| `modificadaEn` | fecha-hora ISO | sí |  |

- **Errores posibles:** 401, 403, 404.

#### `PUT /api/configuracion/empresa`

Crear o reemplazar los datos de la empresa; las proformas ya emitidas conservan los que tenían

- **Quién puede llamarlo:** ADMINISTRADOR

- **Cuerpo** (application/json, esquema GuardarConfiguracionEmpresaDto):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `razonSocial` | texto | sí | ej. Razón social del titular de la cuenta |
| `numeroCuenta` | texto | sí | ej. 000-0000000 |
| `cci` | texto | sí | ej. 000 000 00000000000 00 |
| `telefono` | texto | sí | ej. +51 900 000 000 |
| `instagram` | texto | sí | ej. @sublitex.pe |
| `servicioPorDefecto` | texto | sí | ej. Diseño y confección de camisetas personalizadas |
| `tiempoEntrega` | texto | sí | ej. 7 días hábiles |
| `inicioProyecto` | texto | sí | ej. Una vez confirmado el anticipo |
| `igvPorcentaje` | número | no | Porcentaje de IGV que el documento menciona; no se suma al total |
| `igvIncluido` | booleano | no | Falso: el documento dice «NO INCLUYE». Verdadero: los precios ya incluyen el IGV. En ambos casos el total es el subtotal |

- **Respuesta 200** (ConfiguracionEmpresaRespuesta):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `razonSocial` | texto | sí |  |
| `numeroCuenta` | texto | sí |  |
| `cci` | texto | sí |  |
| `telefono` | texto | sí |  |
| `instagram` | texto | sí |  |
| `servicioPorDefecto` | texto | sí |  |
| `tiempoEntrega` | texto | sí |  |
| `inicioProyecto` | texto | sí |  |
| `igvPorcentaje` | texto | sí | ej. 18.00 |
| `igvIncluido` | booleano | sí |  |
| `modificadaEn` | fecha-hora ISO | sí |  |

- **Errores posibles:** 400, 401, 403.

### Registro de cambios

#### `GET /api/registros-cambio`

Lista el historial de cambios de un pedido (R-I01..R-I05, append-only)

- **Quién puede llamarlo:** Cualquier usuario autenticado
- **Parámetros de consulta:** `pedidoId` texto (Filtrar por pedido (R-I01 por pedido)); `entidad` texto (Entidad afectada: Diseno, NestingParte, Prenda...); `entidadId` texto (Id de la entidad afectada); `autorUsuarioId` texto (Filtrar por autor usuario (R-I03)); `campo` texto (Filtrar por campo modificado (R-I03)); `origen` enum(USUARIO / CLIENTE_ENLACE / SISTEMA) (R-I04); `limit` número (mín 1, máx 1000) (Máximo de registros (1..1000))

- **Respuesta 200** (RegistroCambioRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `pedidoId` | texto | sí |  |
| `entidad` | texto | sí |  |
| `entidadId` | texto | sí |  |
| `campo` | texto o null | sí |  |
| `valorAnterior` | objeto o null | sí | JSON libre con el valor previo |
| `valorNuevo` | objeto o null | sí | JSON libre con el valor posterior |
| `motivo` | texto o null | sí |  |
| `origen` | enum(USUARIO / CLIENTE_ENLACE / SISTEMA) | sí |  |
| `autorNombre` | texto o null | sí |  |
| `creadoEn` | fecha-hora ISO | sí |  |

### Tipos de producto (alias de catálogos)

#### `GET /api/tipos-producto`

Tipos de producto activos (alias de GET /api/catalogos/tipos-producto)

- **Quién puede llamarlo:** Cualquier usuario autenticado

- **Respuesta 200** (TipoProductoRespuesta[]):

| Campo | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `id` | texto | sí |  |
| `codigo` | texto | sí | ej. "KIT_FUTBOL" |
| `nombre` | texto | sí | ej. "Kit de fútbol" |
| `orden` | número | sí |  |
| `activo` | booleano | sí |  |
| `cantidadCamisetas` | número | sí |  |
| `cantidadShorts` | número | sí |  |
| `cantidadParesMedias` | número | sí |  |
| `cantidadFaldas` | número | sí |  |

- **Errores posibles:** 401.


## 8. Pantallas del plan de navegación y las operaciones que las respaldan

Las rutas propuestas del frontend (`/pedidos`, `/pedidos/:pedidoId/...`) se mantienen. Esta tabla indica qué operaciones respaldan cada pantalla y qué roles escriben.

| Pantalla | Lecturas | Escrituras | Quién escribe |
| --- | --- | --- | --- |
| Pedidos (`/pedidos`) | `GET /api/pedidos` con `estado`, `clienteId`, `deporte`, `disenadorId`, `q` | Ninguna | Todos leen |
| Nuevo pedido | `GET /api/clientes`; `GET /api/auth/disenadores` para los selectores de diseñador principal y codiseñador; el responsable recepcionista es el usuario autenticado o un administrador puede indicarlo | `POST /api/pedidos` | Recepcionista, administrador |
| Ficha del pedido | `GET /api/pedidos/:id`, `GET /api/pedidos/:id/bloques`, `GET .../documentos-fuente` | `PATCH /api/pedidos/:id`, `PATCH .../estado`, `POST .../cancelar` | Recepcionista, administrador |
| Lista de prendas | `GET .../grupos`, `GET /api/grupos/:id`, participantes, prendas, `GET .../resumen-produccion`, `GET .../excepciones/resumen`, `GET .../diagnostico-cierre-lista` | Grupos, participantes, prendas, carga masiva, excepciones, personalizaciones, personalización masiva, enlace del cliente, documentos fuente, cierre y reapertura de Lista | Recepcionista, administrador |
| Diseños | `GET .../disenos`, `GET /api/disenos/:id`, `GET .../colores`, `GET /api/disenos/versiones/:id/imagen` | Crear diseño y configuración, versiones con imagen, colores, proponer | Diseño, administrador |
| Revisión del mockup | Ídem | `PATCH .../aprobar` y `PATCH .../rechazar` | Recepcionista, administrador |
| Cotización y pagos | `GET .../proformas`, `GET /api/proformas/:id`, `GET .../pdf`, `GET .../comercial`, `GET .../pagos` | Proformas (manual y automática), emitir, enviar, firmar, rechazar, anular, pagos y su anulación | Recepcionista, administrador |
| Preparación | `GET .../preparaciones`, `GET /api/preparaciones/:id`, vista previa | Crear, detalle por diseño con vista previa, enviar a revisión (Diseño o administrador); observar y aprobar (Recepcionista o administrador) | Diseño, recepcionista, administrador |
| Producción | `GET .../produccion`, `GET .../resumen-produccion`, `GET /api/nestings?pedidoId=` | `iniciar`, `finalizar` | Operario de producción |
| Entrega | `GET .../entrega` | `PUT .../entrega`, `PATCH .../entrega/guia`, `POST .../entrega/clave-entregada`, `POST /api/pedidos/:id/entregar` | Recepcionista y administrador la preparan; Despacho confirma la entrega |
| Historial | `GET /api/registros-cambio?pedidoId=`, `GET .../bloques/:tipo/comparar`, `GET .../versiones-pendientes-acuse`, `GET .../solicitudes-cambio` | Acuse de recibo, solicitud de cambio, atender | Según la tabla de la sección 7 |
| Nestings (`/taller/nestings`) | `GET /api/nestings` con `pedidoId` y `telaId`, detalle y vista previa | Crear, partes, largo consumido | Administrador, Diseño, operario de producción |
| Clientes | `GET /api/clientes`, detalle | Crear, editar, contactos, verificar representación, activar y desactivar | Recepcionista, administrador (verificar representación, activar y desactivar: administrador) |
| Notificaciones | `GET /api/notificaciones` | Marcar leída o todas | Cada usuario las suyas |
| Registro de cambios | `GET /api/registros-cambio` con `pedidoId`, `entidad`, `entidadId`, `autorUsuarioId`, `campo` | Ninguna | Todos leen |
| Administración: usuarios, catálogos, tarifas | `GET /api/auth`, `GET /api/catalogos/...`, `GET /api/catalogos/tarifas` | Crear, editar, activar y desactivar | Administrador |
| Portal público (`/lista/:token`) | `GET /api/publico/lista/:token` | Operaciones `/api/publico/lista/:token/...` y `confirmar` | Cliente con token vigente |

## 9. Ajustes al plan de navegación y a la estructura del frontend

- **Mantener tal cual:** las rutas, el pedido como centro, el portal público en `/lista/:token`, el parámetro de selección en la URL, la sesión con cookie HttpOnly desde el servidor de Next.js, el manejo de 401 y 403 y la generación de tipos desde el OpenAPI.
- **Retirar:** `/api/pedidos/:id/export-diseno` no existe en el backend actual.
- **Sustituir:** `/grupo/:token` por `/lista/:token`; los tokens antiguos no sirven.
- **Agregar a Nuevo pedido y Ficha:** los campos de la sección 3.1 y los filtros de la sección 8.
- **Agregar a Lista:** el campo de observaciones de cada prenda y la personalización masiva por grupo.
- **Agregar a Entrega:** dirección, código de recojo, correo opcional, número de guía y entrega de la clave con la regla de saldo cubierto.
- **Agregar a Cotización:** la proforma automática y la lectura de advertencias que devuelve.
- **Sesión:** el backend no ofrece refresh; la vigencia es de 24 horas. No hay recuperación de contraseña. El cambio de contraseña existe (`PATCH /api/auth/:id/password`, el propio usuario o administrador, de 10 a 72 caracteres).
- **Historial:** hay comparación de versiones, listado de versiones por pedido con sus últimas versiones y acuses (`GET .../bloques`) y listado de acuses pendientes. No existe un listado independiente de versiones históricas ni de solicitudes entre pedidos.
- **No construir:** bandejas globales de solicitudes, métricas, filtros por responsable en el listado de pedidos, ni "Mi trabajo" con consultas globales; el backend no los ofrece.
- **Archivos:** usar siempre los endpoints de descarga; ninguna respuesta incluye la ruta privada del archivo.
- **Permisos en pantalla:** construir `permisos.ts` a partir de la columna "Quién puede llamarlo" de este documento y de `docs/ia/MATRIZ_ROLES.md`. El backend rechaza con 403 cualquier operación no permitida, pero la interfaz debe ocultar las acciones no disponibles para el rol.

## 10. Catálogos y datos de configuración

El sistema no trae datos de ejemplo. El catálogo real ya cargado en la base de trabajo incluye 6 tipos de producto con sus tallas, 8 atributos con valores, 8 ubicaciones con su compatibilidad por producto y 21 tarifas. Para el Excel de ventas hay que verificar que existan los atributos de tela (camiseta, short y rib), cuello, manga, rib, aplicación, corte, prueba de color y medias; si faltan, los crea el administrador con `POST /api/catalogos/atributos` y `POST /api/catalogos/atributos/:id/valores`.

- Los códigos de tipos de producto, tallas, atributos, valores y ubicaciones no se editan; solo se desactivan.
- Las tarifas no se borran ni se les cambia el valor: un cambio de precio es una tarifa nueva, que cierra la vigente del mismo concepto.
- Un usuario por persona del equipo: `POST /api/auth/register` (administrador), con contraseña de 10 a 72 caracteres.

## 11. Casos que el frontend debe contemplar

- Una escritura sobre Lista o Diseño cerrados responde 409 con el texto de la regla; ofrecer reabrir el bloque (con motivo) en lugar de reintentar.
- Un pedido en `EN_PRODUCCION` o posterior no admite cambios de Lista ni de Diseño.
- Los pedidos terminales (`ENTREGADO`, `CANCELADO`) no admiten cambios: ni de ficha, ni guía, ni clave, ni pagos, ni proformas.
- La clave de recojo no se entrega con saldo pendiente; mostrar el monto que informa el 409.
- Una proforma firmada habilita pagos; sin ella `POST .../pagos` responde 400.
- Reabrir Lista o Diseño reemplaza la proforma activa sin tocar los pagos y puede invalidar la preparación (estado `INVALIDADA`); el frontend debe volver a mostrar la etapa correspondiente.
- Las escrituras concurrentes se resuelven en la base: el frontend debe tolerar un 409 por carrera (por ejemplo un número duplicado) y refrescar.
- Una carga masiva de prendas es atómica: si una fila falla, no se guarda ninguna.

## 12. Lo que el backend no ofrece (límites vigentes)

- Refresh del JWT y recuperación de contraseña.
- `GET /api/auth` sigue siendo un listado administrativo solo para ADMINISTRADOR. Para los selectores de pedidos existe `GET /api/auth/disenadores`, permitido a ADMINISTRADOR y RECEPCIONISTA, que devuelve únicamente diseñadores activos con `id`, `nombre`, `rol` y `activo`.
- Listados globales de solicitudes de cambio, bandejas de trabajo y métricas.
- Temporizadores: el aviso `ENLACE_EXPIRADO` se genera al consultar las notificaciones como recepcionista.
- Notificaciones en tiempo real.
- Corrección de un pago ya cerrado por Comercial.
- Cálculo automático de los acabados en la proforma automática (se devuelven como advertencia y se agregan a mano; D-33).
- Importación por archivo de pedidos completos: los datos del Excel de ventas se registran por las operaciones de este documento; solo existe la carga masiva de personas por grupo.
- Cierre de Comercial por endpoint: solo lo hace el sistema.

## 13. Enumeraciones

Valores que aparecen en las respuestas y los cuerpos de la API.

| Valores | Dónde aparece |
| --- | --- |
| `ABIERTA`, `ATENDIDA` | `SolicitudCambioRespuesta.estado` |
| `ABIERTO`, `EN_REVISION`, `CERRADO` | `BloqueDePedidoRespuesta.estado`, `BloqueRespuesta.estado` |
| `ADMINISTRADOR`, `RECEPCIONISTA`, `DISENO`, `OPERARIO_PRODUCCION`, `DESPACHO` | `RegisterDto.rol`, `UpdateUsuarioDto.rol`, `UsuarioRespuesta.rol`, `UsuarioResumenRespuesta.rol` |
| `BASE`, `DETALLE`, `CUELLO`, `MANGA`, `SHORT`, `OTRO` | `ColorVersionDisenoRespuesta.rol` |
| `BORRADOR`, `EN_CONFIGURACION`, `EN_RECOLECCION`, `EN_REVISION`, `EN_DISENO`, `COLA_PRODUCCION`, `EN_PRODUCCION`, `LISTO_PARA_ENTREGA`, `ENTREGADO`, `CANCELADO` | `CambiarEstadoDto.estado`, `PedidoDeClienteRespuesta.estado`, `PedidoDetalleRespuesta.estado`, `PedidoRespuesta.estado` y otros |
| `BORRADOR`, `PROPUESTO`, `APROBADO`, `RECHAZADO` | `VersionDisenoRespuesta.estado` |
| `BORRADOR`, `GENERADA`, `ENVIADA`, `FIRMADA`, `RECHAZADA`, `REEMPLAZADA`, `ANULADA` | `ProformaActivaRespuesta.estado`, `ProformaRespuesta.estado` |
| `BORRADOR`, `PARA_REVISION`, `OBSERVADA`, `APROBADA`, `INVALIDADA` | `PreparacionRespuesta.estado` |
| `COLEGIO`, `PROMOCION`, `CLUB`, `EMPRESA`, `PARTICULAR` | `ClienteDePedidoRespuesta.tipo`, `ClienteDetalleRespuesta.tipo`, `ClienteRespuesta.tipo`, `CreateClienteDto.tipo` y otros |
| `DISENO`, `LISTA`, `COMERCIAL` | `BloqueDePedidoRespuesta.tipo`, `BloqueRespuesta.tipo`, `ComparacionVersionesRespuesta.tipo`, `VersionPendienteAcuseRespuesta.tipoBloque` |
| `DISENO`, `PRODUCCION` | `AcusarReciboDto.area`, `AcusarReciboRespuesta.area`, `AcuseRespuesta.area`, `VersionPendienteAcuseRespuesta.areasPendientes` |
| `DISENO`, `EXCEPCION` | `ValorEfectivoPrendaRespuesta.fuente` |
| `DNI`, `RUC` | `ClienteDetalleRespuesta.tipoDocumento`, `ClienteRespuesta.tipoDocumento`, `ContactoRespuesta.tipoDocumento`, `CreateClienteContactoDto.tipoDocumento` y otros |
| `EFECTIVO`, `TRANSFERENCIA`, `YAPE`, `PLIN`, `TARJETA`, `OTRO` | `PagoRespuesta.medio`, `RegistrarPagoDto.medio` |
| `HOMBRE`, `MUJER`, `NINO`, `NINA`, `SIN_ESPECIFICAR` | `CargaMasivaFilaDto.genero`, `CreatePrendaDto.genero`, `PrendaDetalleRespuesta.genero`, `PrendaEnGrupoRespuesta.genero` y otros |
| `JUGADOR`, `ARQUERO` | `DisenoRespuesta.tipoJugador`, `PrendaDetalleRespuesta.disenoTipoJugador`, `PrendaEnGrupoRespuesta.disenoTipoJugador`, `PrendaPortalRespuesta.disenoTipoJugador` |
| `LIBRE`, `UNICA` | `CreateGrupoDto.politicaNumeracion`, `GrupoPortalRespuesta.politicaNumeracion`, `GrupoRespuesta.politicaNumeracion`, `PrendaDetalleRespuesta.politicaNumeracion` y otros |
| `PDF`, `EXCEL`, `IMAGEN`, `OTRO` | `DocumentoFuenteRespuesta.tipo` |
| `PRENDA`, `CAMISETA` | `CreateTarifaDto.base`, `TarifaRespuesta.base` |
| `PREPARACION_PARA_REVISION`, `PREPARACION_OBSERVADA`, `BLOQUE_REABIERTO`, `ENLACE_EXPIRADO`, `PEDIDO_CANCELADO` | `NotificacionRespuesta.tipo` |
| `PRODUCTO`, `TALLA`, `TELA`, `CUELLO`, `ACABADO`, `ADICIONAL` | `CreateTarifaDto.tipo`, `TarifaRespuesta.tipo` |
| `PRODUCTO`, `RECARGO`, `ADICIONAL`, `ENVIO`, `OTRO` | `ItemProformaDto.tipo`, `ProformaItemRespuesta.tipo` |
| `RECEPCIONISTA`, `CLIENTE_ENLACE`, `SISTEMA` | `BloqueDePedidoRespuesta.canalCierre`, `BloqueRespuesta.canalCierre`, `VersionBloqueRespuesta.canalCierre` |
| `RECOJO_EN_LOCAL`, `ENVIO_LOCAL`, `ENVIO_PROVINCIA` | `DatosEntregaRespuesta.modalidad`, `GuardarDatosEntregaDto.modalidad` |
| `USUARIO`, `CLIENTE_ENLACE`, `SISTEMA` | `RegistroCambioRespuesta.origen` |
| `VENTA`, `OBSEQUIO`, `MUESTRA` | `CargaMasivaFilaDto.tipoPrenda`, `CreatePrendaDto.tipoPrenda`, `PrendaDetalleRespuesta.tipoPrenda`, `PrendaEnGrupoRespuesta.tipoPrenda` y otros |
| `WHATSAPP` | `VersionDisenoRespuesta.canalAprobacion` |


## 14. Pendientes fuera del código

- Desplegar el servidor de aplicación con las variables de entorno de producción y el usuario de base de datos `sipes_app`; detalle en `docs/ia/PENDIENTES.md`.
- Adaptar el frontend (repositorio aparte) a este contrato: formularios con los campos de la sección 3, pantallas de entrega con guía y clave, personalización masiva y proforma automática.
- Confirmar con producción la equivalencia de los estados del Excel de ventas con los estados del pedido (sección 6.4).
- Primera ejecución del CI de GitHub con las pruebas de integración nuevas.

## 15. Cómo regenerar este documento

El contrato completo se regenera ejecutando el recorrido de integración con la variable `SIPES_FLUJO_CONTRATO_SALIDA` apuntando a una carpeta, sobre una base PostgreSQL desechable y con `SIPES_RAIZ_CODIGO=dist` (instrucciones en `Backend/test/integracion-bk1/README.md`). La matriz de roles se regenera con `Backend/test/integracion-bk1/matriz-roles.ts` y la variable `SIPES_MATRIZ_SALIDA`. Las secciones de referencia y de enumeraciones de este archivo se obtienen de esos dos productos; las secciones narrativas se mantienen a mano y deben actualizarse cuando cambie una regla.
