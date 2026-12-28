# Diagrama entidad-relación de SIPES v0.3

Fuente: `Z_Nuevo/schema.prisma`.

El diagrama representa las tablas y columnas persistidas. La cuarta columna explica la finalidad del campo, su valor predeterminado, nulabilidad y reglas relevantes. Los campos de navegación de Prisma (`Pedido[]`, `Usuario?`, etc.) no aparecen como columnas porque se expresan mediante las relaciones. `nullable` equivale a `?` en Prisma. `PK`, `FK` y `UK` significan clave primaria, foránea y única.

```mermaid
erDiagram
    Usuario {
        String id PK "default: cuid(), identificador único interno de Usuario"
        String nombre "nombre visible del usuario interno"
        String email UK "correo único usado para autenticación"
        String passwordHash "hash de contraseña; nunca almacena texto plano"
        RolUsuario rol "rol interno que determina permisos y responsabilidades"
        Boolean activo "default: true, habilita o bloquea el acceso sin borrar historial"
        DateTime creadoEn "default: now(), fecha de creación del registro"
        DateTime actualizadoEn "auto: updatedAt, fecha actualizada automáticamente en cada cambio"

    }

    Cliente {
        String id PK "default: cuid(), identificador único interno de Cliente"
        TipoCliente tipo "clasificación comercial del cliente"
        TipoDocumento tipoDocumento "DNI u RUC según el tipo de cliente (actualizado 2026-10-19)"
        String numeroDocumento UK "único; 8 dígitos si DNI, 11 si RUC; CLUB exige RUC"
        String nombreFacturacion "nombre completo o razón social"
        String nombreComercial "nullable, solo cuando tipoDocumento = RUC"
        String direccion "nullable, dirección del cliente; los medios de contacto viven en ClienteContacto"
        String distrito "nullable"
        String provincia "nullable"
        String departamento "nullable"
        String observaciones "nullable, nota interna"
        Boolean activo "default: true, estado lógico de disponibilidad"
        DateTime creadoEn "default: now(), fecha de creación del registro"
        DateTime actualizadoEn "auto: updatedAt, fecha actualizada automáticamente en cada cambio"

    }

    ClienteContacto {
        String id PK "default: cuid(), identificador único interno de ClienteContacto"
        String clienteId FK "referencia a Cliente.id"
        String nombreCompleto "nombre de la persona de contacto"
        String cargo "nullable, ej. Delegado, Director"
        String email "nullable"
        String telefono "nullable; cada contacto exige email o telefono"
        TipoDocumento tipoDocumento "nullable; junto con numeroDocumento, identifica al contacto"
        String numeroDocumento "nullable; 8 dígitos para DNI o 11 para RUC"
        Boolean esPrincipal "default: false; exactamente uno por cliente al confirmar la transacción"
        Boolean esRepresentanteLegal "default: false; declaración, no prueba por sí sola"
        DateTime representacionVerificadaEn "nullable; fecha de verificación de la representación"
        String representacionVerificadaPorId FK "nullable, usuario que verificó la representación; exige fecha"
        Boolean recibeComprobante "default: false; preferencia futura, sin facturación en MVP"
        DateTime creadoEn "default: now()"
        DateTime actualizadoEn "auto: updatedAt"

    }

    Pedido {
        String id PK "default: cuid(), identificador único interno de Pedido"
        String codigo UK "código legible e inmutable, por ejemplo SUB-000842, R-A03"
        String clienteId FK "referencia a Cliente.id, cliente comercial propietario del pedido"
        String contactoClienteId FK "nullable; contacto del mismo clienteId, garantizado por FK compuesta"
        String responsableInternoId FK "referencia a Usuario.id, recepcionista responsable del seguimiento"
        EstadoPedido estado "default: BORRADOR, estado global del flujo, R-A05"
        DateTime fechaPedido "default: now(), fecha de creación comercial del pedido"
        DateTime fechaCompromiso "nullable, fecha prometida; debe ser posterior a fechaPedido"
        String observaciones "nullable, texto libre no vinculante para Producción"
        String codigoLegado UK "nullable, código del control anterior, por ejemplo P-2026-001; no vacío"
        String nombreProyecto "nullable, nombre comercial del pedido para listados, ficha y etiqueta"
        String deporte "nullable, disciplina del pedido: fútbol, vóley, básquetbol, futsal, atletismo u otro"
        String vendedorExterno "nullable, vendedor externo que originó el pedido, texto libre"
        String disenadorId FK "nullable, referencia a Usuario.id, diseñador principal con rol DISENO activo"
        String coDisenadorId FK "nullable, referencia a Usuario.id, diseñador de apoyo con rol DISENO activo; exige disenadorId y es distinto de él"
        String numeroGuia "nullable, guía de la agencia de transporte, editable hasta que el pedido sea terminal"
        DateTime claveEntregadaEn "nullable, momento en que se entregó la clave de recojo; solo con saldo cubierto"
        String creadoPorId FK "referencia a Usuario.id, usuario que creó el registro"
        DateTime creadoEn "default: now(), fecha de creación del registro"
        DateTime actualizadoEn "auto: updatedAt, fecha actualizada automáticamente en cada cambio"
        String canceladoPorId FK "nullable, referencia a Usuario.id, actor autorizado que canceló el pedido"
        DateTime canceladoEn "nullable, fecha efectiva de cancelación"
        String motivoCancelacion "nullable, motivo obligatorio de la cancelación"
        String entregadoPorId FK "nullable, referencia a Usuario.id, usuario de Despacho que confirmó la entrega"
        DateTime entregadoEn "nullable, fecha final de entrega; sin evidencia adjunta"

    }

    BloquePedido {
        String id PK "default: cuid(), identificador único interno de BloquePedido"
        String pedidoId FK "referencia a Pedido.id, pedido propietario del registro"
        TipoBloque tipo "bloque independiente: Diseño, Lista o Comercial"
        EstadoBloque estado "default: ABIERTO, estado actual del candado del bloque"
        CanalCierre canalCierre "nullable, origen del cierre: recepción, enlace o sistema"
        String cerradoPorUsuarioId FK "nullable, referencia a Usuario.id, actor interno del cierre manual"
        String cerradoPorEnlaceId FK "nullable, referencia a EnlaceClientePedido.id, enlace cliente que cerró Lista"
        DateTime cerradoEn "nullable, momento del último cierre"
        String reabiertoPorId FK "nullable, referencia a Usuario.id, usuario autorizado que reabrió el bloque"
        DateTime reabiertoEn "nullable, momento de la última reapertura"
        String motivoReapertura "nullable, justificación obligatoria para reabrir"

    }

    VersionBloque {
        String id PK "default: cuid(), identificador único interno de VersionBloque"
        String bloqueId FK "referencia a BloquePedido.id, bloque cuyo cierre queda congelado"
        Int numero "secuencia inmutable dentro del bloque"
        Json contenido "snapshot JSON canónico completo del cierre"
        String hashContenido "nullable, SHA-256 del contenido canónico para integridad"
        CanalCierre canalCierre "canal que originó esta versión histórica"
        String cerradoPorUsuarioId FK "nullable, referencia a Usuario.id, usuario interno que produjo el snapshot"
        String cerradoPorEnlaceId FK "nullable, referencia a EnlaceClientePedido.id, enlace cliente que produjo el snapshot de Lista"
        DateTime cerradoEn "default: now(), fecha inmutable del snapshot"
        String motivoCierre "nullable, nota opcional asociada al cierre"

    }

    AcuseVersionBloque {
        String id PK "default: cuid(), identificador único interno de AcuseVersionBloque"
        String versionBloqueId FK "referencia a VersionBloque.id, versión que se está acusando"
        AreaAcuse area "DISENO o PRODUCCION; un acuse por área y versión (unique)"
        String usuarioId FK "referencia a Usuario.id, quien confirma que vio esta versión"
        DateTime acusadoEn "default: now()"

    }

    TipoProducto {
        String id PK "default: cuid(), identificador único interno de TipoProducto"
        String codigo UK "código estable y único del catálogo"
        String nombre "nombre comercial del producto"
        Int orden "default: 0, posición de presentación en interfaces"
        Boolean activo "default: true, permite seleccionar el producto en nuevos registros"
        Int cantidadCamisetas "default: 0, camisetas físicas incluidas por unidad comercial"
        Int cantidadShorts "default: 0, shorts físicos incluidos por unidad comercial"
        Int cantidadParesMedias "default: 0, pares de medias incluidos por unidad comercial"
        Int cantidadFaldas "default: 0, faldas físicas incluidas por unidad comercial"

    }

    TallaCatalogo {
        String id PK "default: cuid(), identificador único interno de TallaCatalogo"
        String tipoProductoId FK "referencia a TipoProducto.id, limita esta talla al catálogo del producto"
        String codigo "código interno de talla dentro del producto"
        String etiqueta "texto de talla mostrado al usuario"
        Int orden "default: 0, orden de menor a mayor o presentación"
        Boolean activo "default: true, habilita la talla para nuevas prendas"

    }

    Atributo {
        String id PK "default: cuid(), identificador único interno de Atributo"
        String codigo UK "código estable, por ejemplo TELA o CUELLO"
        String nombre "nombre visible de la característica técnica"
        Boolean obligatorio "default: false, si falta, impide cerrar el bloque Diseño"
        Boolean criticoProduccion "default: false, marca datos que Producción debe recibir congelados"
        Int orden "default: 0, orden de visualización en formularios"
        Boolean activo "default: true, habilita el atributo para configuraciones nuevas"

    }

    ValorAtributo {
        String id PK "default: cuid(), identificador único interno de ValorAtributo"
        String atributoId FK "referencia a Atributo.id, atributo al que pertenece esta opción"
        String codigo "código estable dentro de su atributo"
        String etiqueta "valor mostrado, por ejemplo Dry Fit o V"
        Int orden "default: 0, orden de presentación dentro del atributo"
        Boolean activo "default: true, habilita este valor para selecciones nuevas"

    }

    UbicacionPersonalizacion {
        String id PK "default: cuid(), identificador único interno de UbicacionPersonalizacion"
        String codigo UK "código estable de la zona de impresión"
        String nombre "nombre visible de la ubicación"
        Int orden "default: 0, orden de presentación"
        Boolean activo "default: true, habilita la ubicación para nuevas personalizaciones"

    }

    UbicacionTipoProducto {
        String ubicacionId PK, FK "referencia a UbicacionPersonalizacion.id, parte de la compatibilidad ubicación-producto"
        String tipoProductoId PK, FK "referencia a TipoProducto.id, producto que admite la ubicación indicada"

    }

    Grupo {
        String id PK "default: cuid(), identificador único interno de Grupo"
        String pedidoId FK "referencia a Pedido.id, pedido propietario del registro"
        String nombre "nombre único del grupo dentro del pedido"
        String tipoProductoId FK "referencia a TipoProducto.id, producto único e inmutable heredado por todas sus prendas"
        Int cantidadContratada "cantidad comercial acordada; debe ser mayor que cero"
        PoliticaNumeracion politicaNumeracion "default: LIBRE, permite o impide dorsales repetidos"
        String observaciones "nullable, nota organizativa del grupo"
        String justificacionDiferenciaCantidad "nullable, explica diferencia entre cantidad contratada y prendas reales"

    }

    Participante {
        String id PK "default: cuid(), identificador único interno de Participante"
        String grupoId FK "referencia a Grupo.id, grupo que organiza a la persona y sus prendas"
        String nombrePersona "nombre real de la persona; distinto del estampado"
        DateTime creadoEn "default: now(), fecha de creación del registro"
        DateTime actualizadoEn "auto: updatedAt, fecha actualizada automáticamente en cada cambio"

    }

    Prenda {
        String id PK "default: cuid(), identificador único interno de Prenda"
        String participanteId FK "referencia a Participante.id, persona propietaria de esta unidad comercial"
        String grupoId FK "referencia a Participante.grupoId y Grupo.id, grupo del que hereda producto y política"
        String tipoProductoId FK "referencia a Grupo.tipoProductoId y TipoProducto.id y TallaCatalogo.tipoProductoId y TallaCatalogo.tipoProductoId, copia técnica de solo lectura del producto del grupo"
        String tallaId FK "nullable, referencia a TallaCatalogo.id, talla principal válida para el producto heredado"
        String tallaShortId FK "nullable, referencia a TallaCatalogo.id, talla distinta para short cuando corresponde"
        String disenoId FK "nullable, referencia a Diseno.id, mockup compatible elegido para esta prenda"
        String nombreEnPrenda "nullable, texto exacto que se estampará como nombre"
        String numero "nullable, dorsal como texto; S/N es un valor válido"
        Genero genero "default: SIN_ESPECIFICAR, clasificación utilizada por el corte cuando aplique"
        TipoPrenda tipoPrenda "default: VENTA, venta, obsequio o muestra"
        Boolean esArquero "default: false, define compatibilidad con diseños de arquero sin cambiar producto"
        PoliticaNumeracion politicaNumeracion "default: LIBRE, copia heredada del grupo para validar unicidad"
        String observaciones "nullable, medidas especiales y aclaraciones de la persona; forman parte del cierre de Lista"
        DateTime creadoEn "default: now(), fecha de creación del registro"
        DateTime actualizadoEn "auto: updatedAt, fecha actualizada automáticamente en cada cambio"

    }

    Diseno {
        String id PK "default: cuid(), identificador único interno de Diseno"
        String pedidoId FK "referencia a Pedido.id, pedido propietario del registro"
        String nombre "identidad estable del mockup, por ejemplo Principal o Alterna"
        TipoJugador tipoJugador "compatibilidad con prendas de jugador o arquero"
        Boolean activo "default: true, indica si puede seguir asignándose a prendas"
        String versionAprobadaId FK, UK "nullable, referencia a DisenoVersion.id, revisión visual vigente aprobada por el cliente"
        String creadoPorId FK "referencia a Usuario.id, usuario interno que creó la variante"
        DateTime creadoEn "default: now(), fecha de creación del registro"
        DateTime actualizadoEn "auto: updatedAt, fecha actualizada automáticamente en cada cambio"

    }

    ConfiguracionDiseno {
        String id PK "default: cuid(), identificador único interno de ConfiguracionDiseno"
        String disenoId FK, UK "referencia a Diseno.id, relación uno a uno; configuración técnica editable actual"
        DateTime creadoEn "default: now(), fecha de creación del registro"
        DateTime actualizadoEn "auto: updatedAt, fecha actualizada automáticamente en cada cambio"

    }

    ValorConfiguracionDiseno {
        String id PK "default: cuid(), identificador único interno de ValorConfiguracionDiseno"
        String configuracionDisenoId FK "referencia a ConfiguracionDiseno.id, configuración técnica propietaria"
        String atributoId FK "referencia a Atributo.id y ValorAtributo.atributoId, atributo configurado una sola vez"
        String valorAtributoId FK "referencia a ValorAtributo.id, valor técnico seleccionado para el mockup"

    }

    DisenoVersion {
        String id PK "default: cuid(), identificador único interno de DisenoVersion"
        String disenoId FK "referencia a Diseno.id, identidad estable a la que pertenece la revisión"
        Int numero "número correlativo de revisión visual"
        EstadoDisenoVersion estado "default: BORRADOR, ciclo de la propuesta visual"
        String imagenUrl "imagen liviana del mockup; no CDR, ZIP ni TIF"
        String creadoPorId FK "referencia a Usuario.id, diseñador que creó la revisión"
        DateTime creadoEn "default: now(), fecha de creación del registro"
        String propuestoPorId FK "nullable, referencia a Usuario.id, usuario que la envió para aprobación"
        DateTime propuestoEn "nullable, momento de envío al cliente"
        String aprobadoPorId FK "nullable, referencia a Usuario.id, recepcionista que registró la aprobación del cliente"
        DateTime aprobadoEn "nullable, momento de aprobación visual"
        CanalAprobacion canalAprobacion "nullable, canal externo declarado; actualmente WhatsApp"
        String rechazadoPorId FK "nullable, referencia a Usuario.id, usuario que registró el pedido de cambios"
        DateTime rechazadoEn "nullable, momento del rechazo visual"
        String motivoRechazo "nullable, cambio solicitado que origina otra versión"
        DateTime congeladaEn "nullable, fecha del cierre de Diseño que volvió inmutables imagen y paleta"

    }

    DisenoTipoProducto {
        String disenoId PK, FK "referencia a Diseno.id, mockup cuya compatibilidad se declara"
        String tipoProductoId PK, FK "referencia a TipoProducto.id, producto en el que puede utilizarse el mockup"

    }

    ColorPedido {
        String id PK "default: cuid(), identificador único interno de ColorPedido"
        String pedidoId FK "referencia a Pedido.id, pedido propietario del registro"
        String nombre "nombre acordado del color dentro del pedido"
        String codigoHex "nullable, color digital en formato hexadecimal #RRGGBB"
        String referenciaFisica "nullable, referencia física o nombre comercial del tono"
        Int cmykC "nullable, porcentaje cian entre 0 y 100"
        Int cmykM "nullable, porcentaje magenta entre 0 y 100"
        Int cmykY "nullable, porcentaje amarillo entre 0 y 100"
        Int cmykK "nullable, porcentaje negro entre 0 y 100"

    }

    DisenoVersionColor {
        String id PK "default: cuid(), identificador único interno de DisenoVersionColor"
        String disenoVersionId FK "referencia a DisenoVersion.id, revisión visual propietaria de la paleta"
        String colorPedidoId FK "referencia a ColorPedido.id, color técnico utilizado por esta revisión"
        String nombreCongelado "nombre histórico copiado al vincular el color; no cambia con ColorPedido"
        String codigoHexCongelado "nullable durante edición, HEX histórico obligatorio al cerrar Diseño"
        String referenciaFisicaCongelada "nullable, referencia física histórica independiente del catálogo vivo"
        Int cmykCCongelado "nullable durante edición, cian histórico entre 0 y 100"
        Int cmykMCongelado "nullable durante edición, magenta histórico entre 0 y 100"
        Int cmykYCongelado "nullable durante edición, amarillo histórico entre 0 y 100"
        Int cmykKCongelado "nullable durante edición, negro histórico entre 0 y 100"
        RolColorDiseno rol "función del color dentro de esta versión visual"
        String rolDetalle "nullable, detalle cuando el rol es OTRO"
        Int orden "default: 0, posición en la paleta de la versión"

    }

    ExcepcionPrenda {
        String id PK "default: cuid(), identificador único interno de ExcepcionPrenda"
        String prendaId FK "referencia a Prenda.id, prenda que se aparta de la configuración del mockup"
        String atributoId FK "referencia a Atributo.id y ValorAtributo.atributoId, atributo que difiere de la configuración del mockup"
        String valorAtributoId FK "referencia a ValorAtributo.id, valor excepcional efectivo para esta prenda"
        String motivo "nullable, explicación opcional de la excepción"
        String creadoPorUsuarioId FK "nullable, referencia a Usuario.id, actor interno; excluyente con creadoPorEnlaceId"
        String creadoPorEnlaceId FK "nullable, referencia a EnlaceClientePedido.id, actor cliente; excluyente con creadoPorUsuarioId"
        DateTime creadoEn "default: now(), fecha de creación del registro"

    }

    Personalizacion {
        String id PK "default: cuid(), identificador único interno de Personalizacion"
        String prendaId FK "referencia a Prenda.id, unidad exacta que recibirá el texto personalizado"
        String ubicacionId FK "referencia a UbicacionPersonalizacion.id, zona compatible con el producto de la prenda"
        String contenido "texto vinculante que se estampará"
        String creadoPorUsuarioId FK "nullable, referencia a Usuario.id, actor interno; excluyente con creadoPorEnlaceId"
        String creadoPorEnlaceId FK "nullable, referencia a EnlaceClientePedido.id, actor cliente; excluyente con creadoPorUsuarioId"
        DateTime creadoEn "default: now(), fecha de creación del registro"

    }

    Tarifa {
        String id PK "default: cuid(), identificador único interno de Tarifa"
        TipoTarifa tipo "categoría del concepto tarifario"
        String concepto "descripción estable del concepto cobrado"
        Decimal_10_2 valor "precio vigente no negativo en moneda del sistema"
        BaseTarifa base "default: PRENDA, unidad sobre la que se multiplica al calcular una proforma automática"
        DateTime vigenteDesde "default: now(), inicio de vigencia del precio"
        DateTime vigenteHasta "nullable, fin exclusivo de vigencia"
        Boolean activo "default: true, habilita la tarifa para proformas nuevas"
        String nota "nullable, aclaración interna del precio"

    }

    Proforma {
        String id PK "default: cuid(), identificador único interno de Proforma"
        String pedidoId FK "referencia a Pedido.id, pedido propietario del registro"
        Int version "número correlativo por pedido; nunca se sobrescribe"
        EstadoProforma estado "default: BORRADOR, solo este estado permite editar cabecera e ítems"
        String versionBloqueDisenoId FK "referencia a VersionBloque.id, snapshot exacto de Diseño usado para cotizar"
        String versionBloqueListaId FK "referencia a VersionBloque.id, snapshot exacto de Lista usado para cotizar"
        Decimal_10_2 subtotal "base económica del alcance; pagos y saldo se calculan aquí"
        Decimal_5_2 porcentajeAdelanto "default: 50, porcentaje pactado, congelado al emitir"
        Decimal_10_2 montoAdelantoRequerido "importe exacto necesario para entrar a EN_DISENO"
        String pdfGeneradoUrl "nullable en BORRADOR, documento obligatorio al emitir"
        String pdfFirmadoUrl "nullable, documento firmado opcionalmente adjuntado"
        String creadoPorId FK "referencia a Usuario.id, recepcionista que creó el borrador"
        DateTime creadoEn "default: now(), fecha de creación del borrador"
        String emitidaPorId FK "nullable, referencia a Usuario.id, recepcionista o administrador emisor"
        DateTime emitidaEn "nullable, fecha de emisión de esta versión"
        String confirmadaPorId FK "nullable, referencia a Usuario.id, usuario que registró la firma del cliente"
        DateTime confirmadaEn "nullable, fecha de confirmación o firma"
        String reemplazaAId FK, UK "nullable, referencia a Proforma.id, versión anterior sustituida sin borrar su historial"

    }

    ProformaItem {
        String id PK "default: cuid(), identificador único interno de ProformaItem"
        String proformaId FK "referencia a Proforma.id, versión documental que contiene la línea"
        TipoItemProforma tipo "clasificación de la línea cotizada"
        String descripcionCongelada "texto histórico que no depende del catálogo actual"
        Int cantidad "unidades cobradas; debe ser mayor que cero"
        Decimal_10_2 precioUnitario "precio unitario congelado no negativo"
        Decimal_10_2 subtotal "cantidad por precioUnitario redondeado a dos decimales"
        String tarifaId FK "nullable, referencia a Tarifa.id, tarifa de origen cuando existe"
        Decimal_10_2 valorTarifaCongelado "nullable, valor de catálogo copiado al emitir"
        Int orden "default: 0, posición de la línea en el documento"

    }

    Pago {
        String id PK "default: cuid(), identificador único interno de Pago"
        String pedidoId FK "referencia a Pedido.id, pedido propietario del registro"
        String proformaId FK "referencia a Proforma.id, proforma firmada bajo la cual ingresó el pago"
        Decimal_10_2 monto "abono positivo que no supera el saldo, o monto negativo igual al del pago original cuando es una anulación"
        MedioPago medio "medio utilizado por el cliente"
        String numeroOperacion "nullable, identificador bancario o de billetera"
        String comprobanteUrl "nullable, evidencia opcional en el alcance actual"
        DateTime fechaPago "default: now(), fecha efectiva del abono"
        String registradoPorId FK "referencia a Usuario.id, recepcionista o administrador que lo registró"
        String notas "nullable, observación interna del pago"
        String anulaAPagoId FK "nullable y único, referencia a Pago.id; presente solo en la anulación que compensa ese pago"
        String motivoAnulacion "nullable, motivo escrito obligatorio cuando existe anulaAPagoId"
        DateTime creadoEn "default: now(), fecha de creación del registro"

    }

    DatosEntrega {
        String id PK "default: cuid(), identificador único interno de DatosEntrega"
        String pedidoId FK, UK "referencia a Pedido.id, pedido propietario del registro"
        ModalidadEntrega modalidad "recojo en local, envío local o provincia"
        String nombreCompleto "nullable, destinatario; obligatorio para cualquier envío"
        String dni "nullable, documento del destinatario; obligatorio para envío"
        String celular "nullable, teléfono de coordinación; obligatorio para envío"
        String ciudad "nullable, destino; obligatorio incluso en envío local"
        String agencia "nullable, agencia o punto de entrega obligatorio para envío"
        String direccion "nullable, dirección completa de envío que se imprime en la etiqueta"
        String referencia "nullable, indicación de ubicación obligatoria para envío"
        String correo "nullable, correo del destinatario; opcional en envío y ausente en recojo"
        String codigoRecojo "nullable, código interno opcional para retiro en local"
        DateTime actualizadoEn "auto: updatedAt, fecha actualizada automáticamente en cada cambio"

    }

    EnlaceClientePedido {
        String id PK "default: cuid(), identificador único interno de EnlaceClientePedido"
        String pedidoId FK "referencia a Pedido.id, pedido propietario del registro"
        String tokenHash UK "hash único; el token utilizable nunca se almacena"
        DateTime creadoEn "default: now(), inicio de vigencia del enlace"
        DateTime expiraEn "default: fecha actual + 7 días, vence por defecto siete días después"
        DateTime revocadoEn "nullable, anula el acceso antes o al renovar y cerrar Lista"
        String renovadoDesdeId FK, UK "nullable, referencia a EnlaceClientePedido.id, enlace anterior revocado del que proviene"
        String creadoPorId FK "referencia a Usuario.id, usuario interno que emitió o renovó el acceso"
        DateTime ultimoAccesoEn "nullable, último uso registrado del enlace"

    }

    DocumentoFuentePedido {
        String id PK "default: cuid(), identificador único interno de DocumentoFuentePedido"
        String pedidoId FK "referencia a Pedido.id, pedido propietario del registro"
        TipoDocumentoFuente tipo "formato del archivo recibido del cliente"
        String nombreOriginal "nombre con el que se recibió el archivo"
        String archivoUrl "ubicación persistente de la evidencia de origen"
        String mimeType "nullable, tipo MIME detectado"
        String nota "nullable, aclaración interna sobre el documento"
        String guardadoPorId FK "referencia a Usuario.id, recepcionista que conservó el archivo"
        DateTime guardadoEn "default: now(), fecha inmutable de incorporación"

    }

    PreparacionProduccion {
        String id PK "default: cuid(), identificador único interno de PreparacionProduccion"
        String pedidoId FK "referencia a Pedido.id, pedido propietario del registro"
        String versionBloqueDisenoId FK "referencia a VersionBloque.id, snapshot exacto de Diseño entregado al taller"
        String versionBloqueListaId FK "referencia a VersionBloque.id, snapshot exacto de Lista entregado al taller"
        Int numero "intento técnico correlativo por pedido"
        EstadoPreparacionProduccion estado "default: BORRADOR, revisión interna del arte técnico"
        String creadoPorId FK "referencia a Usuario.id, usuario de Diseño que preparó el trabajo"
        DateTime creadoEn "default: now(), fecha de creación del registro"
        String enviadoPorId FK "nullable, referencia a Usuario.id, usuario de Diseño que solicitó revisión"
        DateTime enviadoEn "nullable, fecha de envío a Recepción"
        String revisadoPorId FK "nullable, referencia a Usuario.id, recepcionista que aprobó u observó"
        DateTime revisadoEn "nullable, fecha de la revisión interna"
        String comentarioRevision "nullable, motivo obligatorio cuando queda observada"

    }

    PreparacionProduccionDetalle {
        String id PK "default: cuid(), identificador único del detalle técnico por mockup"
        String preparacionProduccionId FK "referencia a PreparacionProduccion.id, aprobación conjunta propietaria"
        String disenoId FK "referencia a Diseno.id, mockup usado por prendas de la Lista vigente"
        String telaValorId FK "referencia a ValorAtributo.id, tela configurada específicamente para este diseño"
        String imagenPreviewUrl "vista previa técnica liviana de este diseño; no almacena el TIF"
        Int anchoCm "ancho técnico positivo en centímetros para este diseño y tela"
        Int largoCm "largo técnico positivo en centímetros para este diseño y tela"

    }

    ControlProduccion {
        String id PK "default: cuid(), identificador único interno de ControlProduccion"
        String pedidoId FK, UK "referencia a Pedido.id, pedido propietario del registro"
        String iniciadoPorId FK "nullable, referencia a Usuario.id, operario que pulsó Iniciar producción"
        DateTime iniciadoEn "nullable, fecha de paso a EN_PRODUCCION"
        String finalizadoPorId FK "nullable, referencia a Usuario.id, operario que pulsó Finalizar producción"
        DateTime finalizadoEn "nullable, fecha de paso a LISTO_PARA_ENTREGA"

    }

    Notificacion {
        String id PK "default: cuid(), identificador único interno de Notificacion"
        String pedidoId FK "nullable, referencia a Pedido.id, pedido contextual; puede faltar en avisos generales"
        String destinatarioId FK "referencia a Usuario.id, usuario interno que debe atender el aviso"
        TipoNotificacion tipo "evento interno que originó la notificación"
        String entidad "nullable, nombre del recurso relacionado"
        String entidadId "nullable, identificador del recurso relacionado"
        String mensaje "texto visible de la notificación interna"
        DateTime creadaEn "default: now(), fecha de generación"
        DateTime leidaEn "nullable, fecha de lectura; nulo significa pendiente"

    }

    Nesting {
        String id PK "default: cuid(), identificador único interno de Nesting"
        String codigo UK "código único del tendido o distribución"
        String telaId FK "referencia a ValorAtributo.id, tela común de todas las partes incluidas"
        Int anchoImpresionCm "default: 180, ancho útil positivo; valor usual 180 cm"
        Int largoTotalCm "longitud total positiva del tendido"
        String imagenPreviewUrl "nullable, vista previa opcional; no archivo industrial pesado"
        String creadoPorId FK "referencia a Usuario.id, usuario interno que armó el nesting"
        DateTime creadoEn "default: now(), fecha de creación del registro"

    }

    NestingParte {
        String id PK "default: cuid(), identificador único interno de NestingParte"
        String nestingId FK "referencia a Nesting.id, distribución compartida que contiene la parte"
        String pedidoId FK "referencia a Pedido.id, pedido propietario del registro"
        String preparacionProduccionDetalleId FK "referencia al detalle aprobado del mismo pedido y con la misma tela del nesting"
        Int numeroParte "posición única dentro del nesting"
        Int anchoCm "ancho consumido; no supera el ancho del nesting"
        Int largoCm "largo consumido por esta parte"
        Boolean esRib "default: false, distingue la pieza destinada a rib"

    }

    RegistroCambio {
        String id PK "default: cuid(), identificador único interno de RegistroCambio"
        String pedidoId FK "referencia a Pedido.id, pedido propietario del registro"
        String entidad "nombre lógico de la entidad modificada"
        String entidadId "identificador del registro afectado"
        String campo "nullable, campo específico cuando el cambio no es global"
        Json valorAnterior "nullable, valor previo serializado para auditoría"
        Json valorNuevo "nullable, valor posterior serializado para auditoría"
        String motivo "nullable, justificación del cambio cuando aplica"
        OrigenCambio origen "usuario interno, enlace cliente o sistema"
        String autorUsuarioId FK "nullable, referencia a Usuario.id, actor interno; exclusivo según origen"
        String autorEnlaceId FK "nullable, referencia a EnlaceClientePedido.id, actor cliente; exclusivo según origen"
        DateTime creadoEn "default: now(), fecha inmutable del evento de auditoría"

    }

    SolicitudCambio {
        String id PK "default: cuid(), identificador único interno de SolicitudCambio"
        String pedidoId FK "referencia a Pedido.id"
        String prendaId FK "nullable, referencia a Prenda.id"
        String descripcion "qué se pide cambiar"
        String solicitanteNombre "texto libre; quien pide el cambio no siempre es un Usuario de SIPES"
        EstadoSolicitudCambio estado "default: ABIERTA; pasa a ATENDIDA, nunca se borra (append-only)"
        String solicitadoPorId FK "referencia a Usuario.id, quien la registró internamente"
        DateTime creadoEn "default: now()"
        String atendidoPorId FK "nullable, referencia a Usuario.id"
        DateTime atendidoEn "nullable"

    }

    Cliente ||--o{ Pedido : tiene
    Cliente ||--|{ ClienteContacto : tiene
    ClienteContacto o|--o{ Pedido : contacto_del_pedido
    Usuario o|--o{ ClienteContacto : verifica_representacion
    Usuario ||--o{ Pedido : responsable_interno
    Usuario ||--o{ Pedido : crea
    Usuario o|--o{ Pedido : disena
    Usuario o|--o{ Pedido : apoya_diseno
    Usuario o|--o{ Pedido : cancela
    Usuario o|--o{ Pedido : entrega

    Pedido ||--o{ BloquePedido : contiene
    Usuario o|--o{ BloquePedido : cierra
    Usuario o|--o{ BloquePedido : reabre
    EnlaceClientePedido o|--o{ BloquePedido : cierra_desde_enlace
    BloquePedido ||--o{ VersionBloque : genera
    Usuario o|--o{ VersionBloque : registra_cierre
    EnlaceClientePedido o|--o{ VersionBloque : registra_cierre_enlace
    VersionBloque ||--o{ AcuseVersionBloque : recibe_acuse
    Usuario ||--o{ AcuseVersionBloque : acusa

    TipoProducto ||--o{ TallaCatalogo : define
    Atributo ||--o{ ValorAtributo : admite
    UbicacionPersonalizacion ||--o{ UbicacionTipoProducto : habilita
    TipoProducto ||--o{ UbicacionTipoProducto : permite

    Pedido ||--o{ Grupo : organiza
    TipoProducto ||--o{ Grupo : producto_inmutable
    Grupo ||--o{ Participante : contiene
    Grupo ||--o{ Prenda : hereda_producto
    Participante ||--o{ Prenda : posee
    TipoProducto ||--o{ Prenda : copia_producto
    TallaCatalogo o|--o{ Prenda : talla_principal
    TallaCatalogo o|--o{ Prenda : talla_short

    Pedido ||--o{ Diseno : define
    Usuario ||--o{ Diseno : crea
    Diseno o|--o| ConfiguracionDiseno : configuracion_actual
    ConfiguracionDiseno ||--o{ ValorConfiguracionDiseno : contiene
    Atributo ||--o{ ValorConfiguracionDiseno : configura
    ValorAtributo ||--o{ ValorConfiguracionDiseno : selecciona
    Diseno ||--o{ DisenoVersion : versiona
    Diseno o|--o| DisenoVersion : version_aprobada
    Usuario ||--o{ DisenoVersion : crea
    Usuario o|--o{ DisenoVersion : propone
    Usuario o|--o{ DisenoVersion : aprueba
    Usuario o|--o{ DisenoVersion : rechaza
    Diseno ||--o{ DisenoTipoProducto : habilita
    TipoProducto ||--o{ DisenoTipoProducto : compatible
    Diseno o|--o{ Prenda : mockup_elegido

    Pedido ||--o{ ColorPedido : cataloga
    DisenoVersion ||--o{ DisenoVersionColor : usa
    ColorPedido ||--o{ DisenoVersionColor : asigna

    Prenda ||--o{ ExcepcionPrenda : tiene
    Atributo ||--o{ ExcepcionPrenda : reemplaza
    ValorAtributo ||--o{ ExcepcionPrenda : selecciona
    Usuario o|--o{ ExcepcionPrenda : crea
    EnlaceClientePedido o|--o{ ExcepcionPrenda : crea

    Prenda ||--o{ Personalizacion : tiene
    UbicacionPersonalizacion ||--o{ Personalizacion : ubica
    Usuario o|--o{ Personalizacion : crea
    EnlaceClientePedido o|--o{ Personalizacion : crea

    Pedido ||--o{ Proforma : cotiza
    VersionBloque ||--o{ Proforma : snapshot_diseno
    VersionBloque ||--o{ Proforma : snapshot_lista
    Usuario ||--o{ Proforma : crea
    Usuario o|--o{ Proforma : emite
    Usuario o|--o{ Proforma : confirma
    Proforma o|--o| Proforma : reemplaza
    Proforma ||--o{ ProformaItem : detalla
    Tarifa o|--o{ ProformaItem : origina

    Pedido ||--o{ Pago : recibe
    Proforma ||--o{ Pago : origen
    Usuario ||--o{ Pago : registra
    Pago ||--o| Pago : anulado_por
    Pedido ||--o| DatosEntrega : entrega

    Pedido ||--o{ EnlaceClientePedido : comparte
    Usuario ||--o{ EnlaceClientePedido : crea
    EnlaceClientePedido o|--o| EnlaceClientePedido : renueva

    Pedido ||--o{ DocumentoFuentePedido : conserva
    Usuario ||--o{ DocumentoFuentePedido : guarda

    Pedido ||--o{ PreparacionProduccion : prepara
    VersionBloque ||--o{ PreparacionProduccion : consume_diseno
    VersionBloque ||--o{ PreparacionProduccion : consume_lista
    Usuario ||--o{ PreparacionProduccion : crea
    Usuario o|--o{ PreparacionProduccion : envia
    Usuario o|--o{ PreparacionProduccion : revisa
    PreparacionProduccion ||--o{ PreparacionProduccionDetalle : detalla
    Diseno ||--o{ PreparacionProduccionDetalle : prepara
    ValorAtributo ||--o{ PreparacionProduccionDetalle : usa_tela

    Pedido ||--o| ControlProduccion : controla
    Usuario o|--o{ ControlProduccion : inicia
    Usuario o|--o{ ControlProduccion : finaliza

    Pedido o|--o{ Notificacion : contextualiza
    Usuario ||--o{ Notificacion : recibe

    ValorAtributo ||--o{ Nesting : tela
    Usuario ||--o{ Nesting : crea
    Nesting ||--o{ NestingParte : contiene
    Pedido ||--o{ NestingParte : consume
    PreparacionProduccionDetalle ||--o{ NestingParte : distribuye

    Pedido ||--o{ RegistroCambio : audita
    Usuario o|--o{ RegistroCambio : autor_interno
    EnlaceClientePedido o|--o{ RegistroCambio : autor_cliente

    Pedido ||--o{ SolicitudCambio : recibe
    Prenda o|--o{ SolicitudCambio : afecta
    Usuario ||--o{ SolicitudCambio : solicita
    Usuario o|--o{ SolicitudCambio : atiende
```

## Enumeraciones utilizadas

| Tipo | Valores |
|---|---|
| `EstadoPedido` | `BORRADOR`, `EN_CONFIGURACION`, `EN_RECOLECCION`, `EN_REVISION`, `EN_DISENO`, `COLA_PRODUCCION`, `EN_PRODUCCION`, `LISTO_PARA_ENTREGA`, `ENTREGADO`, `CANCELADO` |
| `TipoBloque` | `DISENO`, `LISTA`, `COMERCIAL` |
| `EstadoBloque` | `ABIERTO`, `EN_REVISION`, `CERRADO` |
| `PoliticaNumeracion` | `LIBRE`, `UNICA` |
| `EstadoDisenoVersion` | `BORRADOR`, `PROPUESTO`, `APROBADO`, `RECHAZADO` |
| `TipoJugador` | `JUGADOR`, `ARQUERO` |
| `RolUsuario` | `ADMINISTRADOR`, `RECEPCIONISTA`, `DISENO`, `OPERARIO_PRODUCCION`, `DESPACHO` |
| `Genero` | `HOMBRE`, `MUJER`, `NINO`, `NINA`, `SIN_ESPECIFICAR` *(se conservan los cinco valores del backend anterior)* |
| `TipoPrenda` | `VENTA`, `OBSEQUIO`, `MUESTRA` |
| `TipoTarifa` | `PRODUCTO`, `TALLA`, `TELA`, `CUELLO`, `ACABADO`, `ADICIONAL` |
| `BaseTarifa` | `PRENDA`, `CAMISETA` |
| `TipoCliente` | `COLEGIO`, `PROMOCION`, `CLUB`, `EMPRESA`, `PARTICULAR` |
| `OrigenCambio` | `USUARIO`, `CLIENTE_ENLACE`, `SISTEMA` |
| `MedioPago` | `EFECTIVO`, `TRANSFERENCIA`, `YAPE`, `PLIN`, `TARJETA`, `OTRO` |
| `EstadoProforma` | `BORRADOR`, `GENERADA`, `ENVIADA`, `FIRMADA`, `RECHAZADA`, `REEMPLAZADA`, `ANULADA` |
| `TipoItemProforma` | `PRODUCTO`, `RECARGO`, `ADICIONAL`, `ENVIO`, `OTRO` |
| `ModalidadEntrega` | `RECOJO_EN_LOCAL`, `ENVIO_LOCAL`, `ENVIO_PROVINCIA` |
| `EstadoPreparacionProduccion` | `BORRADOR`, `PARA_REVISION`, `OBSERVADA`, `APROBADA`, `INVALIDADA` |
| `CanalCierre` | `RECEPCIONISTA`, `CLIENTE_ENLACE`, `SISTEMA` |
| `CanalAprobacion` | `WHATSAPP` |
| `TipoDocumentoFuente` | `PDF`, `EXCEL`, `IMAGEN`, `OTRO` |
| `RolColorDiseno` | `BASE`, `DETALLE`, `CUELLO`, `MANGA`, `SHORT`, `OTRO` |
| `TipoNotificacion` | `PREPARACION_PARA_REVISION`, `PREPARACION_OBSERVADA`, `BLOQUE_REABIERTO`, `ENLACE_EXPIRADO`, `PEDIDO_CANCELADO` |
| `TipoDocumento` | `DNI`, `RUC` *(añadida 2026-10-19)* |
| `AreaAcuse` | `DISENO`, `PRODUCCION` *(añadida 2026-10-19, soporta `AcuseVersionBloque`)* |
| `EstadoSolicitudCambio` | `ABIERTA`, `ATENDIDA` *(añadida 2026-10-19, soporta `SolicitudCambio`)* |

## Restricciones compuestas relevantes

El diagrama marca las claves simples. Estas restricciones adicionales proceden del mismo schema:

- `BloquePedido`: `UNIQUE(pedidoId, tipo)`.
- `VersionBloque`: `UNIQUE(bloqueId, numero)`.
- `TallaCatalogo`: `UNIQUE(tipoProductoId, codigo)` y `UNIQUE(tipoProductoId, id)`.
- `ValorAtributo`: `UNIQUE(atributoId, codigo)` y `UNIQUE(atributoId, id)`.
- `Grupo`: `UNIQUE(pedidoId, nombre)` y `UNIQUE(id, tipoProductoId)`.
- `Participante`: `UNIQUE(grupoId, id)`.
- `Diseno`: `UNIQUE(pedidoId, nombre)`.
- `ValorConfiguracionDiseno`: `UNIQUE(configuracionDisenoId, atributoId)`.
- `DisenoVersion`: `UNIQUE(disenoId, numero)`.
- `ColorPedido`: `UNIQUE(pedidoId, nombre)`.
- `DisenoVersionColor`: `UNIQUE(disenoVersionId, colorPedidoId, rol, orden)`.
- `ExcepcionPrenda`: `UNIQUE(prendaId, atributoId)`.
- `Personalizacion`: `UNIQUE(prendaId, ubicacionId)`.
- `Tarifa`: `UNIQUE(tipo, concepto, vigenteDesde)`.
- `Proforma`: `UNIQUE(pedidoId, version)`.
- `PreparacionProduccion`: `UNIQUE(pedidoId, numero)`.
- `PreparacionProduccionDetalle`: `UNIQUE(preparacionProduccionId, disenoId)`.
- `NestingParte`: `UNIQUE(nestingId, numeroParte)`.
- `AcuseVersionBloque`: `UNIQUE(versionBloqueId, area)` *(añadida 2026-10-19)*.
- `Cliente`: `UNIQUE(numeroDocumento)`.
- `ClienteContacto`: `UNIQUE(id, clienteId)` para la FK compuesta de `Pedido(contactoClienteId, clienteId)`.

Las restricciones parciales y reglas que Prisma no expresa directamente —por ejemplo, un solo enlace no revocado, una sola proforma activa, una sola preparación aprobada y exactamente un contacto principal por cliente (índice más trigger diferido)— están definidas en `01_constraints.sql`. `DatosFacturacionPedido` y `AutorizacionEntrega` no forman parte del MVP.
