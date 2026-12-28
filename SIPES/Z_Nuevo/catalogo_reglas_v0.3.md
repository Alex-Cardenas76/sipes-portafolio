# SIPES — Catálogo de reglas de negocio v0.3

SIstema de PEdidos Sublitex  
Estado: propuesta alineada para implementar el nuevo schema.  
Fecha: 2026-10-17.

## Convenciones

- Una regla existe únicamente si puede verificarse con una prueba.
- `Prenda` es la unidad comercial; los componentes del producto son piezas físicas.
- Diseño, Lista y Comercial son bloques independientes con snapshots inmutables.
- Los documentos históricos siempre consumen snapshots, nunca filas vivas.
- Las limitaciones de la primera versión se declaran al final y no se simulan con datos falsos.

## A. Pedido y estados

- **R-A01** Todo pedido pertenece a un cliente registrado en SIPES.
- **R-A02** El pedido nace en SIPES; GoHighLevel no forma parte del núcleo inicial.
- **R-A03** `Pedido.codigo` es único, legible e inmutable.
- **R-A04** Todo pedido tiene un recepcionista responsable mediante `responsableInternoId`.
- **R-A05** Los estados permitidos son `BORRADOR`, `EN_CONFIGURACION`, `EN_RECOLECCION`, `EN_REVISION`, `EN_DISENO`, `COLA_PRODUCCION`, `EN_PRODUCCION`, `LISTO_PARA_ENTREGA`, `ENTREGADO` y `CANCELADO`.
- **R-A06** El avance normal respeta el orden declarado; no se saltan etapas.
- **R-A07** Reabrir Diseño o Lista desde `EN_REVISION` retorna el pedido a `EN_RECOLECCION`.
- **R-A08** Reabrir Diseño o Lista desde `COLA_PRODUCCION` retorna el pedido a `EN_DISENO` e invalida la preparación aprobada.
- **R-A09** Desde `EN_PRODUCCION` no se reabren ni modifican Diseño o Lista, incluso por Administración.
- **R-A10** `fechaCompromiso`, cuando existe, es posterior a `fechaPedido`.
- **R-A11** `ENTREGADO` y `CANCELADO` son estados terminales.
- **R-A12** `CERRADO` no es un estado global; los cierres pertenecen a `BloquePedido`.
- **R-A13** *(Añadida 2026-10-26.)* La ficha del pedido guarda `nombreProyecto`, `deporte`, `vendedorExterno` y `codigoLegado` (código del control anterior, único y no vacío). Son datos descriptivos: no intervienen en cierres ni en snapshots y se editan mientras el pedido no sea terminal.
- **R-A14** *(Añadida 2026-10-26.)* `disenadorId` y `coDisenadorId` referencian usuarios `DISENO` activos. El de apoyo exige principal y es distinto de él. La base lo impone con `pedido_disenadores_coherentes` y `trg_validar_disenadores_pedido`.
- **R-A15** *(Añadida 2026-10-26.)* Solo `ADMINISTRADOR` puede fijar `fechaPedido` al crear un pedido; la fecha no puede ser futura y `fechaCompromiso` se compara contra ella (R-A10).

## B. Roles y permisos

- **R-B01** Los únicos roles iniciales son `ADMINISTRADOR`, `RECEPCIONISTA`, `DISENO`, `OPERARIO_PRODUCCION` y `DESPACHO`.
- **R-B02** `RECEPCIONISTA` realiza atención, configuración, Lista, proforma, pagos y datos de entrega.
- **R-B03** `DISENO` trabaja en `EN_DISENO`, crea preparaciones y deja pedidos en `COLA_PRODUCCION` después de la aprobación.
- **R-B04** `OPERARIO_PRODUCCION` registra por separado el inicio y la finalización de Producción.
- **R-B05** `DESPACHO` es el único rol que marca un pedido como `ENTREGADO`.
- **R-B06** `RECEPCIONISTA` y `ADMINISTRADOR` pueden cancelar dentro de los estados permitidos.
- **R-B07** Administración no puede saltarse montos, cierres, terminalidad ni el bloqueo desde `EN_PRODUCCION`.
- **R-B08** El cliente externo y los participantes no son usuarios internos.
- **R-B10** *(Añadida 2026-10-22.)* Los usuarios no se eliminan: se desactivan con `Usuario.activo`. Un usuario desactivado no inicia sesión y su JWT deja de valer en la siguiente petición. Nadie puede desactivar su propia cuenta, no se desactiva ni cambia de rol a `sistema@sublitex.com` (actor de las operaciones del sistema) y siempre debe quedar al menos un `ADMINISTRADOR` activo. El rol de aplicación de PostgreSQL no tiene `DELETE` sobre `Usuario`.
- **R-B09** El MVP usa JWT propio de NestJS y confía en NestJS como frontera de autenticación; PostgreSQL no verifica criptográficamente el JWT. La firma y caducidad se verifican en el backend, y `Usuario.activo` y `Usuario.rol` se consultan de la base para cada autorización sensible. `p_usuario_id` se deriva exclusivamente del actor autenticado y `p_enlace_id` de un enlace validado; ninguno proviene de datos editables por el cliente.

## C. Cliente y enlace compartido

- **R-C01** `Cliente` distingue `tipoDocumento`/`numeroDocumento` según su `tipo`: `PARTICULAR` exige DNI (8 dígitos); `EMPRESA`, `COLEGIO` y `CLUB` exigen RUC (11 dígitos); `PROMOCION` acepta DNI o RUC. `numeroDocumento` es único; `nombreFacturacion` es obligatorio y `nombreComercial` solo aplica a RUC. Si un equipo informal no tiene RUC, contrata una persona registrada como `PARTICULAR`; el nombre del equipo pertenece al pedido o grupo.
- **R-C02** Cada `Cliente` tiene una o más filas `ClienteContacto` y exactamente una es principal. Cada contacto tiene nombre y al menos teléfono o correo. Para `PARTICULAR`, el contacto principal se crea automáticamente con los datos de la persona. Cliente y su primer contacto se guardan en una transacción; el índice parcial impide dos principales y el trigger diferido impide terminar sin uno. Los medios de contacto viven en `ClienteContacto`, no se duplican en `Cliente`.
- **R-C03** Cada pedido puede tener como máximo un enlace compartido no revocado.
- **R-C04** El token utilizable nunca se almacena; solo se guarda su hash.
- **R-C05** La vigencia predeterminada de un enlace es de siete días exactos desde su creación.
- **R-C06** Renovar crea otro token con siete días de vigencia y revoca el anterior.
- **R-C07** Un enlace expirado o revocado no autoriza lectura ni escritura.
- **R-C08** Cerrar Lista revoca el enlace activo.
- **R-C09** Cancelar el pedido revoca el enlace activo.
- **R-C10** El enlace solo autoriza el pedido asociado y los campos de Lista expresamente habilitados.
- **R-C11** El cliente puede confirmar y cerrar Lista desde el enlace.
- **R-C12** Recepción puede cerrar Lista por indicación del cliente, registrando canal y actor.
- **R-C13** `Pedido.contactoClienteId` es opcional; si se elige, la referencia compuesta exige que el contacto pertenezca al mismo `Cliente` del pedido. El módulo Clientes no depende del módulo Pedidos.
- **R-C14** El documento de un contacto es opcional, pero tipo y número se registran juntos y respetan la longitud del DNI o RUC. `esPrincipal` no implica representación legal. La representación declarada solo se considera verificada cuando constan fecha y usuario verificador; la verificación requiere `esRepresentanteLegal = true`.
- **R-C16** *(Añadida 2026-10-22.)* Los clientes no se eliminan: se desactivan con `Cliente.activo`. Un cliente desactivado no se lista por defecto y no admite pedidos nuevos; sus contactos, pedidos e historial se conservan y puede reactivarse. El rol de aplicación de PostgreSQL no tiene `DELETE` sobre `Cliente`.
- **R-C15** `DatosFacturacionPedido`, `AutorizacionEntrega` y la emisión de comprobantes quedan fuera del MVP. `recibeComprobante` es una preferencia futura y no activa un flujo de facturación.

## D. Grupo, producto y cantidad

- **R-D01** Todo grupo pertenece a un pedido y su nombre es único dentro de él.
- **R-D02** Todo grupo declara un `tipoProductoId` y una `cantidadContratada` mayor que cero.
- **R-D03** `Grupo.tipoProductoId` es la única decisión de producto del grupo y es inmutable.
- **R-D04** Todas las prendas del grupo heredan el mismo producto.
- **R-D05** `Prenda.tipoProductoId` es una copia técnica de solo lectura para integridad referencial.
- **R-D06** Cambiar un producto exige crear otro grupo; no se reescribe el producto del grupo existente.
- **R-D07** La cantidad real se calcula contando prendas, no participantes ni piezas físicas.
- **R-D08** Una diferencia entre cantidad contratada y cantidad real bloquea Lista hasta corregirse o justificarse por escrito.
- **R-D09** Los componentes del producto son no negativos y al menos uno es mayor que cero.
- **R-D10** Una talla solo puede seleccionarse desde el catálogo del producto heredado.
- **R-D11** `tallaShortId` solo expresa una talla de short distinta dentro del mismo catálogo del producto.
- **R-D12** *(Añadida 2026-10-28.)* Cada grupo contrata al menos 12 prendas (`cantidadContratada ≥ 12`); se exige al crear el grupo y al editar su cantidad. Se valida en la API, no con un CHECK, para poder ajustar la cifra sin una migración (D-35). **REEMPLAZADA el 2026-11-06 por D-40**: el mínimo ahora es de 12 por tela y por pedido, no por grupo (`docs/ia/REGLAS_PEDIDO_MINIMOS_REGALO_MANGAS.md`). Hasta implementarla, el código sigue validando 12 por grupo.

## E. Numeración, participantes y prendas

- **R-E01** Un participante pertenece a un grupo y debe tener al menos una prenda al cerrar Lista.
- **R-E02** No existe estado individual de participante en la primera versión.
- **R-E03** La Lista se confirma como conjunto, no persona por persona.
- **R-E04** Una persona puede tener varias prendas.
- **R-E05** Cada prenda necesita nombre en prenda, número, talla y diseño para cerrar Lista.
- **R-E06** Nombre de persona y nombre en prenda son datos distintos.
- **R-E07** El número es texto; `S/N` es un valor válido distinto de pendiente.
- **R-E08** La política `LIBRE` permite números repetidos.
- **R-E09** La política `UNICA` impide números repetidos normalizados dentro del grupo, excepto `S/N`.
- **R-E10** Cambiar la política del grupo actualiza la copia técnica de todas sus prendas.
- **R-E11** `esArquero` es una condición de la prenda, no un tipo de producto.
- **R-E12** Obsequios y muestras se fabrican, pero su tratamiento comercial se expresa al calcular la proforma.
- **R-E13** `Prenda.genero` conserva `HOMBRE`, `MUJER`, `NINO`, `NINA` y `SIN_ESPECIFICAR`. `NINO`/`NINA` son categorías operativas infantiles y no se convierten automáticamente en una excepción `CORTE`; corte y talla se registran por sus propias reglas cuando corresponda.
- **R-E14** *(Añadida 2026-10-26.)* `Prenda.observaciones` guarda medidas especiales y aclaraciones de la persona. Forma parte del snapshot de Lista y queda protegida por el cierre del bloque.

## F. Mockups, configuración y colores

- **R-F01** `Diseno` es la identidad estable de un mockup como Principal, Alterna o Arquero.
- **R-F02** `DisenoVersion` es una propuesta o revisión visual inmutable después de quedar histórica.
- **R-F03** Las versiones se numeran consecutivamente dentro de su diseño.
- **R-F04** Cada diseño declara `JUGADOR` o `ARQUERO`.
- **R-F05** Arquero usa los mismos tipos de producto y tallas; no existen productos duplicados “de arquero”.
- **R-F06** `DisenoTipoProducto` declara en qué productos puede utilizarse el diseño.
- **R-F07** Una prenda solo selecciona un diseño del mismo pedido, compatible con el producto de su grupo y con su condición de arquero.
- **R-F08** Un kit utiliza un solo diseño para todos sus componentes.
- **R-F09** Cada diseño tiene una única `ConfiguracionDiseno` compartida por sus productos compatibles.
- **R-F10** La configuración técnica pertenece al diseño, no a la versión visual ni al grupo.
- **R-F11** La configuración es editable únicamente con Diseño abierto y antes de `EN_PRODUCCION`.
- **R-F12** Un cambio que vuelva incorrecta la imagen aprobada exige otra versión visual antes de cerrar Diseño.
- **R-F13** La aprobación del mockup registra la aceptación visual del cliente y es independiente de HEX/CMYK.
- **R-F14** La aprobación se registra por Recepción con canal `WHATSAPP`; no exige captura como evidencia.
- **R-F15** Cada versión visual posee su propia relación de paleta y copia en ella nombre, HEX, CMYK y referencia física para conservarlos históricamente.
- **R-F16** Una versión nueva copia automáticamente la paleta congelada anterior; solo se modifican diferencias.
- **R-F17** Los colores pertenecen al mismo pedido que la versión que los usa.
- **R-F18** Para cerrar Diseño, cada versión aprobada usada tiene al menos un color, HEX válido y los cuatro valores CMYK entre 0 y 100.
- **R-F19** Colores provisionales ajenos a las versiones aprobadas no bloquean el cierre.
- **R-F20** Todos los atributos marcados `obligatorio` tienen valor antes de cerrar Diseño.
- **R-F21** `criticoProduccion` es independiente de `obligatorio` y destaca información de riesgo operativo.
- **R-F22** `permiteExcepcion` y una matriz automática `afectaMockup` quedan aplazados.
- **R-F23** Desde que una versión se propone no se sustituye silenciosamente su imagen; al cerrar Diseño se marca `congeladaEn` y desde entonces imagen y paleta son inmutables.
- **R-F24** El ciclo visual permitido es `BORRADOR -> PROPUESTO -> APROBADO | RECHAZADO`; una corrección posterior crea otra versión, no retrocede ni edita la resuelta.

## G. Excepciones y personalizaciones

- **R-G01** `ExcepcionPrenda` guarda únicamente el valor distinto respecto de la configuración del diseño elegido.
- **R-G02** Existe como máximo una excepción por atributo y prenda.
- **R-G03** Una excepción igual al valor base es redundante y se rechaza.
- **R-G04** Cambiar la configuración no copia, borra ni modifica excepciones.
- **R-G05** Los colores no se modelan como excepciones de prenda.
- **R-G06** Una excepción registra actor, fecha y motivo opcional.
- **R-G07** Durante edición, el valor efectivo es excepción o configuración actual del diseño.
- **R-G08** Para documentos históricos, el valor efectivo se resuelve contra los snapshots correspondientes.
- **R-G09** `Personalizacion` es contenido vinculante ubicado y no reemplaza un atributo técnico.
- **R-G10** Cada personalización tiene ubicación compatible con el producto.
- **R-G11** El contenido se conserva exactamente como fue registrado.
- **R-G12** Observaciones son texto no vinculante y Producción no está obligada a interpretarlas.

## H. Bloques, cierres y snapshots

- **R-H01** Todo pedido tiene exactamente un bloque Diseño, uno Lista y uno Comercial.
- **R-H02** Un bloque cerrado protege sus datos contra INSERT, UPDATE y DELETE.
- **R-H03** Cerrar un bloque crea una `VersionBloque` en la misma transacción.
- **R-H04** Cada versión contiene un snapshot completo y un número consecutivo.
- **R-H05** `VersionBloque` es append-only y no se elimina en cascada.
- **R-H06** El cierre registra exclusivamente usuario, enlace o sistema según su canal.
- **R-H07** Solo el enlace del pedido puede cerrar Lista como cliente.
- **R-H08** Reabrir requiere rol autorizado y motivo escrito.
- **R-H09** Reabrir nunca modifica una versión anterior.
- **R-H10** Reabrir Diseño o Lista invalida cualquier preparación aprobada existente.
- **R-H11** Desde `EN_PRODUCCION` se rechaza toda reapertura.
- **R-H12** Diseño congela identidad, versión aprobada, productos compatibles, configuración y paleta.
- **R-H13** Lista congela grupos, participantes, prendas, diseños elegidos, excepciones y personalizaciones.
- **R-H14** Comercial congela proforma firmada, pagos, totales y entrega.
- **R-H15** Proforma y Producción consumen snapshots, no filas vivas.
- **R-H16** El formato normativo está en `formato_snapshots.md` y comienza con `schemaVersion: "1.0"`.
- **R-H17** Diseño y Lista solo se cierran mediante una operación transaccional que valida el contenido, cambia el bloque y crea su `VersionBloque` de manera atómica.
- **R-H18** Toda proforma y preparación nueva consume el cierre vigente —el de mayor número— de Diseño y Lista.
- **R-H19** Mutaciones y cierres de un pedido se serializan bloqueando su fila `Pedido`; ante un deadlock transitorio el servicio reintenta la transacción completa.
- **R-H20** Tras una reapertura, cada área (`DISENO`, `PRODUCCION`) que deba confirmar que vio la versión vigente registra su propio `AcuseVersionBloque` (una fila por versión y área). No existe acuse implícito: mientras un área no registre el suyo, queda pendiente en el listado de versiones sin acusar. *(Añadida 2026-10-19 — cierra el hueco de `AcuseVersionBloque`, prometido en `propuesta_schema_alineado.md` pero ausente del schema hasta esta fecha.)*

## I. Proforma, tarifas y pagos

- **R-I01** `Proforma` reemplaza a `Confirmacion` y se versiona dentro del pedido.
- **R-I02** Solo puede existir una proforma activa en estados `GENERADA`, `ENVIADA` o `FIRMADA` por pedido; pueden existir borradores no activos.
- **R-I03** La proforma referencia los cierres vigentes de Diseño y Lista del mismo pedido.
- **R-I04** Antes de emitir, la suma exacta de los subtotales de los ítems coincide con `Proforma.subtotal`; no existen importes no itemizados.
- **R-I05** Cada ítem congela descripción, cantidad, precio y tarifa aplicada.
- **R-I06** Cambiar una tarifa no altera proformas emitidas.
- **R-I07** El subtotal es la base pagable en el alcance inicial; IGV y envío financiero quedan fuera.
- **R-I08** El adelanto es configurable por proforma y utiliza 50 % como valor predeterminado.
- **R-I09** Porcentaje y monto requerido quedan congelados al emitir.
- **R-I10** Entrar a `EN_DISENO` exige proforma firmada y adelanto completo.
- **R-I11** Registrar el adelanto no cierra Comercial.
- **R-I12** `Pago` pertenece al pedido y conserva la proforma firmada bajo la cual se recibió.
- **R-I13** El comprobante de pago es opcional.
- **R-I14** Un pago es append-only y registra actor, fecha, medio y operación cuando corresponda. Un pago original es siempre positivo; un monto negativo solo existe como anulación (R-I26).
- **R-I15** La suma de pagos nunca supera el subtotal de la proforma activa.
- **R-I16** Reemplazar una proforma no mueve ni reescribe pagos anteriores.
- **R-I17** Una nueva proforma con subtotal menor que lo ya pagado puede permanecer en borrador, pero no activarse.
- **R-I18** Desde `EN_PRODUCCION`, Comercial se cierra automáticamente cuando la proforma vigente está firmada, el saldo del subtotal es cero y la entrega es válida.
- **R-I19** El cierre comercial genera un único snapshot final; no se reabre para registrar saldo.
- **R-I20** Después del cierre no se admiten pagos nuevos.
- **R-I21** Una proforma nace en `BORRADOR`; solo en ese estado se editan la cabecera y los ítems.
- **R-I22** Emitir exige PDF, actor, fecha y subtotal totalmente itemizado; desde `GENERADA` el contenido es inmutable y solo se permiten transiciones documentales definidas.
- **R-I23** Reabrir Diseño o Lista anula borradores y marca como `REEMPLAZADA` toda proforma activa antes de crear otra contra los nuevos cierres.
- **R-I24** Comercial no se cierra antes de `EN_PRODUCCION`, aunque saldo y entrega ya estén completos; así Diseño o Lista todavía pueden reabrirse sin dejar un snapshot comercial obsoleto.
- **R-I25** Cerrado Comercial, quedan inmutables proforma, ítems, pagos y datos de entrega.
- **R-I26** *(Añadida 2026-10-22.)* Un pago mal registrado se anula con una fila de contrapartida: otro `Pago` ligado al original mediante `anulaAPagoId`, con monto negativo igual al del original, `motivoAnulacion` escrito, actor y fecha. El original no se modifica ni se borra. Un pago se anula una sola vez, una anulación no se anula, la anulación pertenece al mismo pedido y a la misma proforma que el original, y solo la registran `RECEPCIONISTA` o `ADMINISTRADOR`. Antes del cierre de Comercial, el saldo vuelve a calcularse con las anulaciones incluidas (R-I15, R-I10, R-I18); después del cierre no se admite (R-I20, R-I25). Anular no retrocede el estado del pedido. El pago correcto se registra aparte como un pago nuevo.
- **R-I27** *(Añadida 2026-10-23.)* `Tarifa.base` indica sobre qué unidad se multiplica una tarifa al calcular una proforma automática: `PRENDA` (una vez por prenda, es decir por conjunto completo) o `CAMISETA` (una vez por cada camiseta que incluye el producto de la prenda). El valor predeterminado es `PRENDA`.
- **R-I28** *(Añadida 2026-10-23.)* La proforma automática se calcula solo desde los cierres vigentes de Diseño y Lista (R-H15, R-H18) y produce un borrador editable con ítems cuya tarifa queda congelada (R-I05). Cobra el producto de cada grupo (tarifa `PRODUCTO` con el código del producto; obligatoria) y los recargos de talla, tela y cuello (tarifas `TALLA`, `TELA` y `CUELLO` cuyo concepto es el código de la talla o del valor; opcionales: sin tarifa no hay recargo). Solo cuentan las prendas `VENTA`. Las prendas de arquero suman el recargo de la tarifa `ADICIONAL` `ARQUERO_<código del producto>` (una vez por prenda); las de obsequio o muestra se listan con su tarifa `ADICIONAL` `OBSEQUIO` o `MUESTRA` (a 0 por defecto); sin esas tarifas se cobran al precio base o no se cobran y la respuesta lo devuelve como advertencia. Los acabados no se calculan: se devuelven como advertencia para agregarlos a mano (D-33).
- **R-I29** *(Añadida 2026-10-28.)* El porcentaje de adelanto de una proforma es de al menos 50 % y como máximo 100 % (50 % por defecto). Se valida en la API; el CHECK de la base acepta de 0,01 a 100 (D-34).

## J. Preparación, Producción y nesting

- **R-J01** `PreparacionProduccion` representa el arte técnico posterior al adelanto y no una versión del mockup comercial.
- **R-J02** Diseño puede crear varios intentos numerados por pedido.
- **R-J02.1** Cada intento referencia de forma obligatoria los snapshots exactos de Diseño y Lista del mismo pedido que utilizó como entrada.
- **R-J03** Enviar a revisión notifica internamente a Recepción.
- **R-J04** Observar exige comentario y notifica internamente a Diseño.
- **R-J05** Solo puede existir una preparación `APROBADA` por pedido.
- **R-J06** La preparación aprobada exige revisor, fecha y un `PreparacionProduccionDetalle` completo por cada diseño usado por las prendas de la Lista vigente.
- **R-J06.1** Cada detalle identifica diseño, tela, preview, ancho y largo; su tela coincide con el atributo `TELA` de la configuración congelada de ese diseño.
- **R-J07** Una reapertura invalida la preparación aprobada.
- **R-J08** Entrar a `COLA_PRODUCCION` exige una preparación aprobada.
- **R-J09** Iniciar Producción exige `OPERARIO_PRODUCCION`, pedido en cola y actor/fecha.
- **R-J10** Finalizar Producción exige `OPERARIO_PRODUCCION`, pedido en producción y actor/fecha.
- **R-J11** `Nesting` conserva metadatos e imagen liviana opcional, nunca CDR, ZIP o TIF.
- **R-J12** Un nesting puede contener partes de varios pedidos.
- **R-J13** Cada parte referencia el detalle de la preparación aprobada del mismo pedido y utiliza la misma tela que ese detalle.
- **R-J14** El ancho de una parte no supera el ancho del nesting.
- **R-J15** El consumo de un pedido se obtiene de sus partes, no del total compartido del nesting.

## K. Entrega y cancelación

- **R-K01** `RECOJO_EN_LOCAL` exige que los siete campos de despacho y la dirección permanezcan nulos. *(Ajustada 2026-10-26: se suma `direccion`; migración `20261026000001`.)*
- **R-K02** `ENVIO_LOCAL` y `ENVIO_PROVINCIA` exigen nombre completo, DNI, celular, ciudad, agencia y referencia. El correo y la dirección son opcionales. *(Ajustada 2026-10-26: el correo dejó de ser obligatorio; migración `20261026000001`. El snapshot de Comercial incluye `direccion`.)*
- **R-K03** `ENTREGADO` exige Producción finalizada y Comercial cerrado.
- **R-K04** Despacho registra `entregadoPorId` y `entregadoEn`; la evidencia adjunta queda fuera del alcance.
- **R-K05** Se puede cancelar desde `BORRADOR` hasta `EN_REVISION`.
- **R-K06** Desde `EN_DISENO` no se puede cancelar.
- **R-K07** Cancelar exige `RECEPCIONISTA` o `ADMINISTRADOR`, fecha y motivo.
- **R-K08** Cancelar revoca el enlace y vuelve terminal al pedido.
- **R-K09** La cancelación conserva proformas, documentos, versiones y pagos.
- **R-K10** SIPES muestra lo pagado al cancelar, pero no administra la devolución en la primera versión.

## L. Auditoría e inmutabilidad

- **R-L01** Todo cambio relevante registra entidad, identificador, campo, antes, después, actor, origen y fecha.
- **R-L02** Los cambios del enlace se atribuyen a `CLIENTE_ENLACE`, no al participante afectado.
- **R-L03** `RegistroCambio`, `VersionBloque`, `Pago` y `DocumentoFuentePedido` son append-only.
- **R-L04** Una proforma emitida no cambia su contenido ni sus ítems; solo puede pasar a un estado documental o histórico permitido.
- **R-L05** El documento fuente entregado por el cliente se conserva aunque Recepción transcriba sus datos.
- **R-L06** Ningún registro histórico se borra al cancelar.
- **R-L07** Las notificaciones son internas de SIPES.
- **R-L08** El rol de aplicación de PostgreSQL debe ser no propietario y recibir permisos explícitos.
- **R-L09** Funciones `SECURITY DEFINER` fijan `search_path` y validan las condiciones del actor en los datos. Esto no prueba que el llamador autenticado sea ese actor: NestJS asume esa verificación con su JWT propio. Otorgar `EXECUTE` al rol operativo solo tras implementar el contrato del actor autenticado y probar cada función con un LOGIN no propietario. Una GUC de sesión no demuestra identidad.
- **R-L10** La aplicación no puede escribir directamente saltándose las funciones de cancelación o reapertura.

## M. Solicitudes de cambio

*(Añadida 2026-10-19. Reemplaza `BitacoraModificacion` del schema actual — mapeado directo de `PedidoService.crearBitacora/avisarTallerBitacora/eliminarBitacora` en el código real.)*

- **R-M01** `SolicitudCambio` registra un pedido obligatorio, una prenda opcional, descripción, quién lo solicitó (texto libre: no siempre es un Usuario de SIPES) y quién lo registró internamente.
- **R-M02** Una solicitud nace `ABIERTA` y pasa a `ATENDIDA` registrando actor y fecha; no hay otros estados ni retrocesos.
- **R-M03** `SolicitudCambio` nunca se borra (a diferencia del modelo actual, donde `eliminarBitacora` hace `DELETE` real) y, una vez `ATENDIDA`, es inmutable. Admite exactamente una transición de contenido: `ABIERTA → ATENDIDA`, registrando `atendidoPorId` y `atendidoEn` en el mismo cambio.
- **R-M04** `SolicitudCambio` es independiente de `Notificacion.BLOQUE_REABIERTO`: una es un pedido humano que alguien debe resolver; la otra es un aviso automático del sistema. No se fusionan.

## Limitaciones deliberadas de v0.3

- No se administran devoluciones, saldos a favor ni correcciones de pagos cerrados.
- No se almacenan capturas de WhatsApp para aprobación de mockups o validación de Lista.
- No se almacena evidencia de entrega.
- No existe estado individual de participante.
- No existen `Atributo.permiteExcepcion` ni una matriz automática `afectaMockup`.
- No se administran acabados (como etapa física), costura, control de calidad, empaquetado u otras etapas de posproducción. El atributo `ACABADO` y sus tarifas sí existen; la proforma automática solo los devuelve como advertencia (R-I28).
- No se guardan archivos industriales pesados.
- GoHighLevel, proveedores, costos, margen, utilidad e IGV quedan fuera del núcleo inicial.
- No se permiten cambios internos desde `EN_PRODUCCION`.

## Gobierno

- Una regla nueva recibe un identificador nuevo; no se reutilizan identificadores con otro significado.
- Cambiar una regla obliga a actualizar su prueba y la versión del catálogo.
- `schema.prisma`, `01_constraints.sql`, `formato_snapshots.md` y las pruebas deben citar esta versión.
- La futura migración se diseñará por separado y no forma parte de esta entrega.
