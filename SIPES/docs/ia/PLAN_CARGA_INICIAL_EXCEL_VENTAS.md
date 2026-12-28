# Plan técnico: cobertura de campos del Excel de ventas

Fecha de redacción: 2026-10-26.

## 1. Objetivo y alcance

Los datos del Excel de ventas se registrarán de forma manual a través del propio sistema: clientes, usuarios, catálogos, tarifas, pedidos, personas, prendas, diseños, colores, proformas, pagos y entrega. No hay datos previos en SIPES.

El objetivo de este documento es que el backend ofrezca un campo, una regla y un endpoint para cada dato del Excel, de modo que ninguna columna quede sin destino. Define qué componentes se mantienen, cuáles se modifican, cuáles faltan, qué catálogos deben configurarse antes de registrar el primer pedido y qué decisiones de negocio deben cerrarse.

Cifras de referencia del Excel (se recuentan si el archivo final cambia):

| Hoja | Contenido | Volumen |
|---|---|---|
| PEDIDOS | Una fila por pedido, 83 columnas de datos | 36 pedidos |
| PERSONAS | Una fila por persona y prenda | 666 filas en 32 pedidos |
| PAGOS | Una fila por pago | 36 pagos |
| CONFIG | Listas desplegables y consumo de tela por talla | Fuente de los catálogos |
| TABLERO, FICHA, ETIQUETA | Vistas calculadas | No se registran |

Las columnas calculadas (venta, pagado, debe, semáforo de clave, conteos) no se capturan: el sistema las deriva de proformas, pagos y entrega.

## 2. Estado del backend

| Área | Estado | Evidencia |
|---|---|---|
| Esquema Prisma y SQL de restricciones | Escrito y aplicado en Supabase | `Backend/prisma/schema.prisma`, `01_constraints.sql`, 16 migraciones en `Backend/prisma/migrations/` (verificado el 2026-10-28) |
| Identidad, clientes, catálogos, pedidos y bloques (BK1) | Implementado y probado en PostgreSQL desechable | `modules/1-nucleo-comercial/`; `integracion-bk1.ts` 47 de 47 |
| Grupos, participantes, prendas, carga masiva, excepciones, personalizaciones, enlace del cliente, documentos fuente y diseño (BK2) | Implementado y probado en PostgreSQL con el rol `sipes_app` | `modules/2-operacion-prendas/`, `modules/3-diseno/` |
| Proformas, pagos, entrega, preparación, producción, nesting, notificaciones y solicitudes (BK3) | Implementado y probado en PostgreSQL desechable | `modules/1-nucleo-comercial/comercial`, `entrega`, `modules/4-taller-produccion/`, `modules/5-auditoria/`; `flujo-completo.ts` 79 de 79 |
| Auditoría | Cableada en BK1, BK2 y BK3 dentro de la misma transacción de cada escritura | `RegistroCambio` |
| Pruebas | 453 pruebas Jest en 44 suites y 44 contractuales en `docs/archivo/Z_Nuevo_v0.3/tests` | Todas pasan (2026-10-28). La contractual `migracion-inicial.spec.cjs` se alineó con las migraciones 5, 7, 10, 11, 14, 15 y 16 |
| Despliegue | Supabase con migraciones, buckets privados y rol `sipes_app` con LOGIN según `PENDIENTES.md`; no consta que el backend esté desplegado en un servidor | Verificado el 2026-10-28 en la base de pruebas: 15 migraciones aplicadas y los 4 buckets privados (`sipes-mockups`, `sipes-fuentes`, `sipes-proformas`, `sipes-taller`) existen |
| Catálogos, tarifas y usuarios | En la base de pruebas: 6 productos activos, 66 tallas, 8 atributos, 8 ubicaciones y 21 tarifas vigentes (catálogo de Sublitex); 3 administradores activos | Verificado el 2026-10-28. Se administran desde el sistema (sección 5) |
| Campos para el 100% del Excel | Implementados en el esquema y los servicios; migración aplicada en la base de pruebas (2026-10-28); frontend pendiente | Sección 3 y sección 7 |

## 2.1 Implementación de la sección 3 (2026-10-26)

| Elemento | Archivos | Verificación |
|---|---|---|
| Migración `20261026000000_campos_ficha_pedido_entrega_prenda` y esquema | `Backend/prisma/schema.prisma`, `Backend/prisma/migrations/`, `Backend/prisma/schema.prisma`, `Backend/prisma/migrations/`, `docs/archivo/Z_Nuevo_v0.3/E_R.md`, `Z_Nuevo/catalogo_reglas_v0.3.md` (R-A13 a R-A15, R-E14), `Z_Nuevo/formato_snapshots.md` | `prisma validate`; sin diferencias de esquema frente a la base migrada (solo el valor predeterminado de `expiraEn`, anterior a este cambio); aplicada en un PostgreSQL 18 desechable |
| Ficha del pedido | `pedidos/dto/*`, `pedido.service.ts`, `pedido.controller.ts`, `pedido.respuesta.ts` | `pedido.ficha.spec.ts` (14 pruebas) y `flujo-completo.ts` |
| Entrega: dirección, código de recojo, guía y clave | `entrega/dto/datos-entrega.dto.ts`, `entrega.service.ts`, `entrega.controller.ts` | `entrega.seguimiento.spec.ts` y `flujo-completo.ts` |
| Observaciones de prenda | `prendas/dto/*`, `prendas.service.ts`, `contenido-snapshots.service.ts` | `prendas.observaciones.spec.ts` y `flujo-completo.ts` |
| Personalización masiva | `personalizaciones/*`, endpoint `POST /api/grupos/:grupoId/personalizaciones` | `personalizaciones.spec.ts` y `flujo-completo.ts` |
| Prueba contractual de la migración | `docs/archivo/Z_Nuevo_v0.3/tests/migracion-inicial.spec.cjs` | Reconoce el ajuste de `pgcrypto`; las 44 pruebas contractuales aprueban |

Resultados: `npx tsc --noEmit` sin errores, `npx nest build` correcto, `npx jest` 417 pruebas en 39 suites, `Z_Nuevo` 44 de 44, `flujo-completo.ts` 85 de 85, `integracion-bk1.ts` 47 de 47 y contrato HTTP con 97 llamadas verificadas (`CONTRATO_API_BK1.md` regenerado). Todo contra PostgreSQL 18 desechable local con el rol `sipes_app`; la migración **no se aplicó en Supabase**.

La migración `20261026000001_correo_opcional_snapshot_direccion` hace opcional el `correo` en los envíos y agrega `direccion` al snapshot de Comercial; solo los cierres posteriores a su aplicación la incluyen. Resultados con ella: Jest 417 pruebas, `flujo-completo.ts` 85 de 85, `integracion-bk1.ts` 47 de 47 y contrato HTTP con 97 llamadas.

## 3. Cobertura campo a campo

Leyenda de estado: **Intacto** (existe y no se toca), **Modificar** (existe y requiere cambio), **Construir** (no existe).

### 3.1 Hoja PEDIDOS

| Columna del Excel | Destino en el sistema | Estado | Motivo |
|---|---|---|---|
| COD_PEDIDO, CODIGO_ANTERIOR, NOMBRE_CORTO | `Pedido.codigo` (`SUB-n`) y `Pedido.codigoLegado` | Construir | El código oficial lo genera el sistema; el código del control anterior (por ejemplo `P-2026-001` o `YSSABEL-01`) no tiene campo. |
| NOMBRE_PROYECTO | `Pedido.nombreProyecto` | Construir | Hoy solo existe el nombre de cada grupo. Un pedido con varios grupos necesita un nombre propio para listados, ficha y etiqueta. |
| DEPORTE | `Pedido.deporte` | Construir | No hay campo. Valores: fútbol, vóley, básquetbol, futsal, atletismo, otro. |
| ESTADO | `Pedido.estado` | Intacto | Los diez estados cubren el ciclo. Equivalencias en 6.1. |
| ASESORA | `Pedido.responsableInternoId` | Intacto | Usuario con rol `RECEPCIONISTA`. Se crea un usuario por asesora. |
| VENDEDOR_EXT | `Pedido.vendedorExterno` | Construir | Sin campo. Texto libre; hoy está vacío en todo el archivo, pero la columna existe en la plantilla. |
| DISENADOR, CO_DISENADOR | `Pedido.disenadorId`, `Pedido.coDisenadorId` | Construir | Hoy solo queda `Diseno.creadoPorId` y no distingue diseñador principal y de apoyo. Referencian usuarios con rol `DISENO`. |
| INGRESO | `Pedido.fechaPedido` | Modificar | `CreatePedidoDto` no la acepta; se registra con la fecha real de ingreso solo para `ADMINISTRADOR`. |
| ENTREGA | `Pedido.fechaCompromiso` | Intacto | Opcional y posterior a la fecha del pedido (R-A10). |
| CONTACTO, TELEFONO, DNI | `Cliente`, `ClienteContacto` | Intacto | Cliente PARTICULAR con DNI de 8 dígitos y contacto principal con teléfono. |
| MODALIDAD | `DatosEntrega.modalidad` | Intacto | Equivalencias en 6.2. |
| DESTINO | `DatosEntrega.ciudad` | Intacto | |
| DIRECCION_ENVIO | `DatosEntrega.direccion` | Construir | El esquema solo tiene `referencia`; la dirección completa de envío es un dato distinto y se imprime en la etiqueta. |
| AGENCIA | `DatosEntrega.agencia` | Intacto | Texto. |
| N_GUIA | `Pedido.numeroGuia` | Construir | Sin campo. Se guarda en `Pedido` y no en `DatosEntrega` porque Comercial cerrado vuelve inmutable la entrega y la guía se conoce después. Endpoint `PATCH /api/pedidos/:pedidoId/entrega/guia`. |
| CODIGO_RECOJO | `DatosEntrega.codigoRecojo` | Intacto | |
| ESTADO_CLAVE | `Pedido.claveEntregadaEn` | Construir | La clave puede estar retenida o entregada. Un instante nulo significa retenida y un valor significa entregada. Endpoint `POST /api/pedidos/:pedidoId/entrega/clave-entregada`, que exige saldo cubierto. Misma razón de ubicación que la guía. |
| COMPROBANTE | `Pago.comprobanteUrl` | Intacto | El comprobante es por pago y se sube a `sipes-proformas`. |
| MOCKUP_URL, MOCKUP_DIRECTO | `DisenoVersion.imagenUrl` | Intacto | Se sube la imagen al registrar la versión; el sistema entrega URL firmada. |
| TELA_CAMISETA, TELA_SHORT, TELA_RIB | `ValorConfiguracionDiseno` | Intacto | Se configuran como tres atributos distintos (`TELA_CAMISETA`, `TELA_SHORT`, `TELA_RIB`), porque hay un solo valor por atributo y diseño. |
| CUELLO, MANGA, RIB, APLICACION, CORTE_DAMAS, PRUEBA_COLOR | `ValorConfiguracionDiseno` | Intacto | Un atributo por columna. |
| C1, C2, C3 (NOMBRE, C, M, Y, K) | `ColorPedido` y `DisenoVersionColor` | Intacto | El esquema guarda nombre, HEX, referencia física y CMYK. El cierre de Diseño exige HEX además de CMYK (ver 6.5). |
| UBIC_DELANTERA, UBIC_ESPALDA, UBIC_MANGAS_CUELLO, UBIC_SHORT, UBIC_PERSONALIZACION | `Personalizacion` por prenda | Modificar | Los textos del Excel valen para todo el pedido (por ejemplo, una insignia en la parte delantera). El sistema solo crea personalizaciones prenda por prenda, lo que obliga a repetir el mismo texto decenas de veces. Se necesita un endpoint de aplicación a todas las prendas de un grupo o diseño (sección 4). |
| P_CONJ, P_CONJ_ARQ, P_CAM, P_CAM_ARQ, P_SHORT, P_BUZO, P_FALDA, P_OBSEQUIO, P_MUESTRA | `ProformaItem.precioUnitario` | Intacto | El ítem acepta precio libre sin tarifa; el precio es por pedido. |
| RECARGO_XL, RECARGO_XXL | `ProformaItem` tipo `RECARGO` | Intacto | Una línea por talla con la cantidad de prendas de esa talla. |
| AD1, AD2, AD3 (CONCEPTO, CANT, PU) | `ProformaItem` tipo `ADICIONAL` | Intacto | |
| PERSONAS, CAMISETAS, SHORTS, VENTA, PAGADO, DEBE, SEMAFORO_CLAVE, PENDIENTES | Derivados | Intacto | Los calcula el sistema. |
| OBSERVACIONES | `Pedido.observaciones` | Intacto | |

### 3.2 Hoja PERSONAS

| Columna | Destino | Estado | Motivo |
|---|---|---|---|
| COD_PEDIDO | Grupo del pedido | Intacto | |
| NOMBRE | `Participante.nombrePersona` y `Prenda.nombreEnPrenda` | Intacto | |
| DORSAL | `Prenda.numero` | Intacto | Texto. La política de numeración `UNICA` rechaza repetidos y `LIBRE` los acepta; se fija por grupo. |
| TALLA | `Prenda.tallaId` | Intacto | Talla del catálogo del tipo de producto. |
| PRENDA | `TipoProducto`, `esArquero`, `tipoPrenda` | Intacto | Equivalencias en 6.3. |
| Talla de short distinta de la de camiseta | `Prenda.tallaShortId` | Intacto | El esquema ya separa la talla del short. |
| CORTE | `ExcepcionPrenda` (atributo CORTE) | Intacto | `CORTE PRINCESA` es excepción por prenda; `RECTO` es el valor general del diseño. |
| GENERO | `Prenda.genero` | Intacto | Equivalencias en 6.4. |
| MEDIAS | `ExcepcionPrenda` (atributo MEDIAS) | Intacto | Decisión D-4. |
| PERSONALIZACION, OBSERVACION | `Prenda.observaciones` | Construir | `Prenda` no tiene campo de observaciones. El Excel guarda ahí medidas especiales (ancho, largo, hombro) y aclaraciones por persona. |
| ESTADO_ITEM (`PENDIENTE TALLA`, `PENDIENTE NOMBRE`, `PENDIENTE N°`, `PENDIENTE PRENDA`) | Derivado | Intacto | `GET /pedidos/:pedidoId/diagnostico-cierre-lista` ya reporta las prendas incompletas. No requiere campo. |
| ESTADO_ITEM `ANULADO` | Eliminación de la prenda | Intacto | Mientras Lista esté abierta se elimina; después se usa solicitud de cambio. |
| SEQ, CLAVE, CAMISETAS, SHORTS, IMPORTE | Derivados | Intacto | |

### 3.3 Hoja PAGOS

| Columna | Destino | Estado | Motivo |
|---|---|---|---|
| COD_PEDIDO | `Pago.pedidoId` | Intacto | |
| N_PAGO | Orden por fecha | Intacto | Se deriva. |
| FECHA | `Pago.fechaPago` | Intacto | Acepta fecha explícita; por defecto, el momento del registro. |
| MONTO | `Pago.monto` | Intacto | Positivo; el tope es el subtotal de la proforma firmada. |
| MEDIO | `Pago.medio` | Intacto | YAPE, PLIN, EFECTIVO, TRANSFERENCIA, TARJETA y OTRO. El depósito bancario del Excel equivale a `TRANSFERENCIA`. |
| N_OPERACION | `Pago.numeroOperacion` | Intacto | |
| REGISTRO | `Pago.registradoPorId` | Intacto | Lo toma la sesión autenticada. |
| OBSERVACION | `Pago.notas` | Intacto | |
| CAPTURA_VOUCHER | `Pago.comprobanteUrl` | Intacto | Subida a `sipes-proformas`. |

### 3.4 Hoja CONFIG

| Elemento | Destino | Estado |
|---|---|---|
| Tallas | `TallaCatalogo` por tipo de producto | Intacto |
| Prendas y su cantidad de camisetas y shorts | `TipoProducto.cantidadCamisetas` y `cantidadShorts` | Intacto |
| Listas de telas, cuellos, mangas, ribs, aplicaciones, cortes, géneros | `Atributo` y `ValorAtributo` | Intacto |
| Modalidades, agencias, medios de pago | Enums y texto | Intacto |
| Asesoras, vendedores, diseñadores | `Usuario` | Intacto |
| Consumo de tela por talla (metros por camiseta y por short) | Sin destino | Decidir (D-6) |

## 4. Inventario consolidado

### 4.1 Se mantiene sin cambios

| Componente | Ubicación | Motivo |
|---|---|---|
| Autenticación, JWT, roles y guardas | `1-nucleo-comercial/auth`, `core/guards` | Los usuarios del equipo se crean aquí; no se altera la seguridad. |
| Reglas de documento de cliente | `clientes/cliente.reglas.ts` | DNI de 8 dígitos y RUC de 11. |
| Alta de cliente con contactos | `clientes/cliente.service.ts` | Cubre nombre, documento, contacto principal y teléfono. |
| Catálogos | `catalogos/` | Cubren tipos de producto, tallas, atributos, valores, ubicaciones y tarifas. |
| Grupos, participantes y prendas | `2-operacion-prendas/` | Incluye carga masiva con validación completa antes de guardar. |
| Excepciones por prenda | `excepciones/` | Cubren corte y medias. |
| Diseño, versiones, colores y configuración | `3-diseno/` | Cubren mockup, atributos y paleta con CMYK. |
| Proformas con ítems de precio libre | `comercial/proforma.service.ts` | Cubre precio por pedido, recargos y adicionales. |
| Pagos con anulación por contrapartida | `comercial/pago.service.ts` | Cubre todos los medios del Excel. |
| Entrega | `entrega/` | Cubre modalidad, destinatario, ciudad, agencia y código de recojo. |
| Almacenamiento privado con URL firmada | `core/storage/almacen-privado.ts` | Mockups, comprobantes y documentos. |
| Auditoría | `5-auditoria` | Cada registro manual queda auditado. |

### 4.2 Existe y se modifica

| Componente | Cambio | Motivo |
|---|---|---|
| `CreatePedidoDto` y `PedidoService.create` | Aceptar `fechaPedido`, `codigoLegado`, `nombreProyecto`, `deporte`, `vendedorExterno`, `disenadorId` y `coDisenadorId`; la fecha del pedido solo para `ADMINISTRADOR` | Registrar un pedido con su fecha real de ingreso y todos sus datos de ficha. La fecha de compromiso sigue siendo posterior a la fecha del pedido (R-A10). |
| `UpdatePedidoDto` | Los mismos campos editables mientras el pedido no sea terminal | Corrección de datos de ficha. |
| `PedidoRespuesta` y listados | Incluir los campos nuevos y filtros por deporte, diseñador y proyecto | La ficha y el tablero los muestran. |
| `EntregaService` y `DatosEntrega` | `direccion` y `codigoRecojo` en `PUT /entrega`; guía y entrega de clave con endpoints propios que escriben en `Pedido` | Etiqueta de envío y control de retención de clave. |
| `PrendasService`, `CreatePrendaDto`, `UpdatePrendaDto`, `CargaMasivaFilaDto` | Campo `observaciones` | Medidas especiales y aclaraciones por persona. |
| `PersonalizacionesService` | Endpoint para aplicar una personalización a todas las prendas de un grupo o diseño, con la compatibilidad de ubicación ya validada por el disparador | El texto del Excel por ubicación es común al pedido. |
| `ContenidoSnapshotsService` y `formato_snapshots.md` | Incluir `observaciones` de prenda en el contenido de Lista | El hash de cierre debe reflejar el dato nuevo. |
| Permisos de `sipes_app` (migración nueva) | Conceder `INSERT` y `UPDATE` solo de las columnas nuevas | Sin un `GRANT` general. |
| `01_constraints.sql` | Incorporar los cambios de las migraciones de anulación de pagos y de `pgcrypto` | **Hecho (2026-10-28):** incorpora también las migraciones 7, 14, 15 y 16, y la prueba contractual vuelve a pasar. |
| `schema.prisma`, `E_R.md`, `catalogo_reglas_v0.3.md`, contrato y OpenAPI | Reflejar los campos nuevos | El proyecto exige esquema, SQL, ER y pruebas alineados. |
| `ESTADO_PROYECTO.md` y `PENDIENTES.md` | Reconciliar | Se contradicen en la aplicación de la migración de BK3 y en la existencia de buckets. |

### 4.3 Falta construir

| Componente | Descripción | Motivo |
|---|---|---|
| Migración de esquema | `Pedido`: `codigoLegado` único opcional, `nombreProyecto`, `deporte`, `vendedorExterno`, `disenadorId`, `coDisenadorId`, `numeroGuia`, `claveEntregadaEn`. `DatosEntrega`: `direccion`. `Prenda`: `observaciones`. Con copia en `Backend/prisma/migrations/` | Son los campos que el Excel trae y el esquema no tiene. |
| Endpoint de personalización masiva | `POST` sobre grupo o diseño con ubicación y contenido | Evitar repetir el mismo texto por cada prenda. |
| Pruebas | Unitarias de los servicios modificados; integración en PostgreSQL con el rol `sipes_app` que registre un pedido completo con todas las columnas del Excel; actualización del contrato HTTP | Ningún flujo se da por probado sin PostgreSQL. |
| Pantallas del frontend | Formularios de pedido con los campos nuevos, lista de personas con carga masiva, ficha y etiqueta | El frontend vive en otro repositorio y sigue usando la API anterior. |

### 4.4 Decisiones de negocio pendientes

| Id | Decisión | Opciones | Recomendación |
|---|---|---|---|
| D-1 | Cliente por pedido | PARTICULAR con DNI del contacto; o club, colegio o empresa con RUC | PARTICULAR cuando solo hay DNI; si es club, colegio o empresa se exige RUC antes de registrar. |
| D-2 | Asesoras y diseñadores como usuarios | Un usuario por persona; un usuario genérico para `Externo` | Un usuario por persona real y uno genérico para `Externo`. Las combinaciones (`Luciana/Sophia`, `Angel/Nick`) se resuelven asignando el principal en `disenadorId` y el segundo en `coDisenadorId`. |
| D-3 | Estado equivalente de los pedidos en curso | Tabla de 6.1 | Confirmar con producción. |
| D-4 | Medias | Atributo con valores SÍ y NO por prenda; o dos tipos de producto | Excepción por prenda; el Excel no trae precio de medias. |
| D-5 | Entrega de clave con saldo | Bloquear la entrega con deuda; solo alertar | Bloquear: el Excel ya marca `ALERTA: CLAVE ENTREGADA Y AÚN DEBE` como incidente. |
| D-6 | Consumo de tela por talla de CONFIG | Guardarlo como dato de referencia nuevo; o dejarlo como documento del taller | Documento del taller: el nesting calcula desde las partes de cada pedido. |
| D-7 | Contraseñas iniciales de usuarios | Una por usuario | Una por usuario, mínimo 10 caracteres, entregada fuera del repositorio. |
| D-8 | Política de numeración por grupo | `LIBRE` o `UNICA` | `UNICA` donde el dorsal es fijo por persona; `LIBRE` donde el número se repite por prenda o arquero. |

## 5. Configuración previa al primer pedido

Se registra desde el sistema con el rol `ADMINISTRADOR`. Los códigos no se editan una vez creados, por lo que se definen una sola vez.

| Catálogo | Valores | Observaciones |
|---|---|---|
| Usuarios | Un administrador por persona de gestión, `RECEPCIONISTA` por asesora, `DISENO` por diseñador, `OPERARIO_PRODUCCION` y `DESPACHO` | Contraseña mínima de 10 caracteres. |
| Tipos de producto | CONJUNTO (1 camiseta y 1 short), CAMISETA, SHORT, BUZO, FALDA | Cantidades según CONFIG. `ARQUERO`, `OBSEQUIO` y `MUESTRA` no son productos: son `esArquero` y `tipoPrenda`. |
| Tallas | 4, 6, 8, 10, 12, 14, 16, XS, S, M, L, XL, XXL, XXXL | Una lista por tipo de producto. |
| Atributos TELA_CAMISETA, TELA_SHORT, TELA_RIB | WIN FRESH, DRY FIT, PUMA, NOVA, LABRADO ADIDAS, MARATHON, SUPLEX, RIB, ALGODÓN, POR CONFIRMAR, OTRA | Tres atributos con la misma lista. Matices como `Nova sin forro` se registran como observación del pedido. |
| Atributo CUELLO | REDONDO, EN V, POLO CON BOTONES, CAJA, OLÍMPICO, POR CONFIRMAR | |
| Atributo MANGA | CORTA, LARGA, SIN MANGA, POR CONFIRMAR | |
| Atributo RIB | CUELLO, CUELLO Y MANGAS, CUELLO MANGAS Y SHORT, SIN RIB, POR CONFIRMAR | |
| Atributo APLICACION | SUBLIMADO, BORDADO, TERMOSELLADO, SUBLIMADO + BORDADO, NINGUNA | |
| Atributo CORTE | RECTO, CORTE PRINCESA, POR CONFIRMAR | |
| Atributo PRUEBA_COLOR | SÍ, NO | |
| Atributo MEDIAS | SÍ, NO | Para la excepción por prenda. |
| Ubicaciones de personalización | Delantera, Espalda, Mangas y cuello, Short, Personalización | Con compatibilidad por tipo de producto. |
| Tarifas | Una por concepto vigente | Los precios por pedido no dependen de ellas; sirven como valor sugerido. |

Marcar como obligatorios y críticos de producción solo los atributos que el taller usa en preparación y nesting (tela, cuello, manga), porque intervienen en el cierre de Lista y en la validación de nesting.

## 6. Equivalencias de captura

### 6.1 Estado del pedido

| Excel | `EstadoPedido` |
|---|---|
| COTIZANDO | BORRADOR |
| MOCKUP | EN_CONFIGURACION |
| DISEÑO GRÁFICO | EN_DISENO |
| IMPRESIÓN | EN_PRODUCCION |
| CONFECCIÓN | EN_PRODUCCION |
| LISTO PARA ENTREGA | LISTO_PARA_ENTREGA |
| ENTREGADO | ENTREGADO |
| ANULADO | CANCELADO (con motivo obligatorio) |

### 6.2 Entrega

| Excel | `ModalidadEntrega` |
|---|---|
| RECOJO EN TIENDA | RECOJO_EN_LOCAL |
| ENTREGA A DOMICILIO | ENVIO_LOCAL |
| ENVÍO POR AGENCIA | ENVIO_PROVINCIA |

Las agencias del Excel (SHALOM, OLVA, MARVISUR, CRUZ DEL SUR, TRANSPORTES LINEA, MOTORIZADO LIMA, OTRA, NO APLICA) se guardan como texto en `DatosEntrega.agencia`; `NO APLICA` y `-` quedan vacíos.

### 6.3 Prendas

| Excel | Tipo de producto | `esArquero` | `tipoPrenda` |
|---|---|---|---|
| CONJUNTO JUGADOR | CONJUNTO | no | VENTA |
| CONJUNTO ARQUERO | CONJUNTO | sí | VENTA |
| CAMISETA JUGADOR | CAMISETA | no | VENTA |
| CAMISETA ARQUERO | CAMISETA | sí | VENTA |
| SHORT SOLO | SHORT | no | VENTA |
| BUZO | BUZO | no | VENTA |
| FALDA | FALDA | no | VENTA |
| CAMISETA OBSEQUIO | CAMISETA | no | OBSEQUIO |
| CAMISETA MUESTRA | CAMISETA | no | MUESTRA |

### 6.4 Género

| Excel | `Genero` |
|---|---|
| VARÓN | HOMBRE |
| DAMA | MUJER |
| NIÑO | NINO |
| NIÑA | NINA |
| POR CONFIRMAR | SIN_ESPECIFICAR |

### 6.5 Reglas que condicionan la captura

Estas reglas ya existen en la base y el formulario debe guiarlas:

- DNI de 8 dígitos y RUC de 11.
- Un cliente de tipo CLUB, EMPRESA o COLEGIO exige RUC.
- Todo pedido requiere cliente, contacto del mismo cliente y un responsable con rol `RECEPCIONISTA`.
- El cierre de Diseño exige imagen aprobada, atributos obligatorios y, en cada color, HEX y CMYK completos. El Excel trae CMYK y no HEX: el formulario de colores debe permitir ingresar el HEX o calcularlo desde el CMYK y marcarlo como aproximado hasta que diseño lo confirme.
- El cierre de Lista exige que toda prenda tenga nombre, número, talla y diseño, que todo participante tenga al menos una prenda y que la cantidad coincida con la contratada o esté justificada. Las personas con `PENDIENTE TALLA`, `PENDIENTE NOMBRE`, `PENDIENTE N°` o `PENDIENTE PRENDA` se registran, pero mantienen la Lista abierta hasta completarse.
- La proforma se emite sobre cierres vigentes de Diseño y Lista; los pagos requieren proforma firmada y no pueden superar su subtotal.

## 7. Fases de trabajo

Ninguna fase aplica SQL a la base real sin autorización expresa.

| Fase | Entregable | Criterio de aceptación |
|---|---|---|
| 0. Verificación del entorno | Confirmación contra Supabase de migraciones aplicadas, buckets, rol `sipes_app` y zona UTC; reconciliar `ESTADO_PROYECTO.md` y `PENDIENTES.md` | La lectura de la base coincide con la documentación |
| 1. Decisiones | D-1 a D-8 resueltas y registradas en `DECISIONES.md` | Cada decisión con fecha y responsable |
| 2. Migración de esquema | Campos de 4.3 en `Backend/prisma/migrations/` y `Backend/prisma/migrations/`, con permisos de `sipes_app` por columna | `prisma validate` aprobado; esquema, SQL, ER y catálogo alineados; prueba contractual corregida |
| 3. Servicios y contrato | Pedido, entrega, prendas y personalización masiva con los campos nuevos; snapshot de Lista actualizado | Pruebas Jest y contrato HTTP actualizados |
| 4. Integración | Un pedido con todas las columnas del Excel registrado por HTTP con el rol `sipes_app` en PostgreSQL desechable | Cada columna de 3.1 a 3.3 se guarda y se devuelve; auditoría registrada |
| 5. Despliegue | Servidor con variables de entorno, buckets y credenciales rotadas | Arranque en producción sin advertencias |
| 6. Configuración inicial | Usuarios, catálogos y tarifas de la sección 5 | Un pedido de prueba recorre el flujo completo |
| 7. Frontend | Formularios que cubran todos los campos | Registro manual de un pedido real de punta a punta |
| 8. Registro del estado | Actualizar `ESTADO_PROYECTO.md` con archivos, comandos y resultados | Evidencia, no porcentajes |

## 8. Pendientes de operación independientes de los datos

Detallados en `PENDIENTES.md`:

- Despliegue con `JWT_SECRET` de al menos 32 caracteres, `CORS_ORIGINS` sin comodín, `TRUST_PROXY` y `SUPABASE_URL` más `SUPABASE_SERVICE_ROLE_KEY` juntos.
- Rotar las credenciales que se compartieron fuera del servidor (`service_role` y contraseña de `sipes_app`).
- Probar PDF de proforma, comprobantes y previews contra Supabase Storage real.
- Ejecutar el CI en GitHub Actions con PostgreSQL 15.
- Decisiones abiertas de BK3 (resueltas después, ver `DECISIONES.md`): consumo de tela en nesting, uso de `codigoRecojo` y aviso de enlace expirado sin temporizador.
