-- DDL generado desde Z_Nuevo/schema.prisma con Prisma 5.22.0.
-- BEGIN/COMMIT agregados para no dejar una instalación parcial del esquema.
BEGIN;

-- CreateEnum
CREATE TYPE "EstadoPedido" AS ENUM ('BORRADOR', 'EN_CONFIGURACION', 'EN_RECOLECCION', 'EN_REVISION', 'EN_DISENO', 'COLA_PRODUCCION', 'EN_PRODUCCION', 'LISTO_PARA_ENTREGA', 'ENTREGADO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "TipoBloque" AS ENUM ('DISENO', 'LISTA', 'COMERCIAL');

-- CreateEnum
CREATE TYPE "EstadoBloque" AS ENUM ('ABIERTO', 'EN_REVISION', 'CERRADO');

-- CreateEnum
CREATE TYPE "PoliticaNumeracion" AS ENUM ('LIBRE', 'UNICA');

-- CreateEnum
CREATE TYPE "EstadoDisenoVersion" AS ENUM ('BORRADOR', 'PROPUESTO', 'APROBADO', 'RECHAZADO');

-- CreateEnum
CREATE TYPE "TipoJugador" AS ENUM ('JUGADOR', 'ARQUERO');

-- CreateEnum
CREATE TYPE "RolUsuario" AS ENUM ('ADMINISTRADOR', 'RECEPCIONISTA', 'DISENO', 'OPERARIO_PRODUCCION', 'DESPACHO');

-- CreateEnum
CREATE TYPE "Genero" AS ENUM ('HOMBRE', 'MUJER', 'NINO', 'NINA', 'SIN_ESPECIFICAR');

-- CreateEnum
CREATE TYPE "TipoPrenda" AS ENUM ('VENTA', 'OBSEQUIO', 'MUESTRA');

-- CreateEnum
CREATE TYPE "TipoTarifa" AS ENUM ('PRODUCTO', 'TALLA', 'TELA', 'CUELLO', 'ACABADO', 'ADICIONAL');

-- CreateEnum
CREATE TYPE "TipoCliente" AS ENUM ('COLEGIO', 'PROMOCION', 'CLUB', 'EMPRESA', 'PARTICULAR');

-- CreateEnum
CREATE TYPE "OrigenCambio" AS ENUM ('USUARIO', 'CLIENTE_ENLACE', 'SISTEMA');

-- CreateEnum
CREATE TYPE "MedioPago" AS ENUM ('EFECTIVO', 'TRANSFERENCIA', 'YAPE', 'PLIN', 'TARJETA', 'OTRO');

-- CreateEnum
CREATE TYPE "EstadoProforma" AS ENUM ('BORRADOR', 'GENERADA', 'ENVIADA', 'FIRMADA', 'RECHAZADA', 'REEMPLAZADA', 'ANULADA');

-- CreateEnum
CREATE TYPE "TipoItemProforma" AS ENUM ('PRODUCTO', 'RECARGO', 'ADICIONAL', 'ENVIO', 'OTRO');

-- CreateEnum
CREATE TYPE "ModalidadEntrega" AS ENUM ('RECOJO_EN_LOCAL', 'ENVIO_LOCAL', 'ENVIO_PROVINCIA');

-- CreateEnum
CREATE TYPE "EstadoPreparacionProduccion" AS ENUM ('BORRADOR', 'PARA_REVISION', 'OBSERVADA', 'APROBADA', 'INVALIDADA');

-- CreateEnum
CREATE TYPE "CanalCierre" AS ENUM ('RECEPCIONISTA', 'CLIENTE_ENLACE', 'SISTEMA');

-- CreateEnum
CREATE TYPE "CanalAprobacion" AS ENUM ('WHATSAPP');

-- CreateEnum
CREATE TYPE "TipoDocumentoFuente" AS ENUM ('PDF', 'EXCEL', 'IMAGEN', 'OTRO');

-- CreateEnum
CREATE TYPE "RolColorDiseno" AS ENUM ('BASE', 'DETALLE', 'CUELLO', 'MANGA', 'SHORT', 'OTRO');

-- CreateEnum
CREATE TYPE "TipoNotificacion" AS ENUM ('PREPARACION_PARA_REVISION', 'PREPARACION_OBSERVADA', 'BLOQUE_REABIERTO', 'ENLACE_EXPIRADO', 'PEDIDO_CANCELADO');

-- CreateEnum
CREATE TYPE "TipoDocumento" AS ENUM ('DNI', 'RUC');

-- CreateEnum
CREATE TYPE "AreaAcuse" AS ENUM ('DISENO', 'PRODUCCION');

-- CreateEnum
CREATE TYPE "EstadoSolicitudCambio" AS ENUM ('ABIERTA', 'ATENDIDA');

-- CreateTable
CREATE TABLE "Usuario" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "rol" "RolUsuario" NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Cliente" (
    "id" TEXT NOT NULL,
    "tipo" "TipoCliente" NOT NULL,
    "tipoDocumento" "TipoDocumento" NOT NULL,
    "numeroDocumento" TEXT NOT NULL,
    "nombreFacturacion" TEXT NOT NULL,
    "nombreComercial" TEXT,
    "direccion" TEXT,
    "distrito" TEXT,
    "provincia" TEXT,
    "departamento" TEXT,
    "observaciones" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Cliente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClienteContacto" (
    "id" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "nombreCompleto" TEXT NOT NULL,
    "cargo" TEXT,
    "email" TEXT,
    "telefono" TEXT,
    "tipoDocumento" "TipoDocumento",
    "numeroDocumento" TEXT,
    "esPrincipal" BOOLEAN NOT NULL DEFAULT false,
    "esRepresentanteLegal" BOOLEAN NOT NULL DEFAULT false,
    "representacionVerificadaEn" TIMESTAMP(3),
    "representacionVerificadaPorId" TEXT,
    "recibeComprobante" BOOLEAN NOT NULL DEFAULT false,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClienteContacto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pedido" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "contactoClienteId" TEXT,
    "responsableInternoId" TEXT NOT NULL,
    "estado" "EstadoPedido" NOT NULL DEFAULT 'BORRADOR',
    "fechaPedido" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fechaCompromiso" TIMESTAMP(3),
    "observaciones" TEXT,
    "creadoPorId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,
    "canceladoPorId" TEXT,
    "canceladoEn" TIMESTAMP(3),
    "motivoCancelacion" TEXT,
    "entregadoPorId" TEXT,
    "entregadoEn" TIMESTAMP(3),

    CONSTRAINT "Pedido_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BloquePedido" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "tipo" "TipoBloque" NOT NULL,
    "estado" "EstadoBloque" NOT NULL DEFAULT 'ABIERTO',
    "canalCierre" "CanalCierre",
    "cerradoPorUsuarioId" TEXT,
    "cerradoPorEnlaceId" TEXT,
    "cerradoEn" TIMESTAMP(3),
    "reabiertoPorId" TEXT,
    "reabiertoEn" TIMESTAMP(3),
    "motivoReapertura" TEXT,

    CONSTRAINT "BloquePedido_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VersionBloque" (
    "id" TEXT NOT NULL,
    "bloqueId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "contenido" JSONB NOT NULL,
    "hashContenido" TEXT,
    "canalCierre" "CanalCierre" NOT NULL,
    "cerradoPorUsuarioId" TEXT,
    "cerradoPorEnlaceId" TEXT,
    "cerradoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "motivoCierre" TEXT,

    CONSTRAINT "VersionBloque_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AcuseVersionBloque" (
    "id" TEXT NOT NULL,
    "versionBloqueId" TEXT NOT NULL,
    "area" "AreaAcuse" NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "acusadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AcuseVersionBloque_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TipoProducto" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "cantidadCamisetas" INTEGER NOT NULL DEFAULT 0,
    "cantidadShorts" INTEGER NOT NULL DEFAULT 0,
    "cantidadParesMedias" INTEGER NOT NULL DEFAULT 0,
    "cantidadFaldas" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TipoProducto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TallaCatalogo" (
    "id" TEXT NOT NULL,
    "tipoProductoId" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "etiqueta" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "TallaCatalogo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Atributo" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "obligatorio" BOOLEAN NOT NULL DEFAULT false,
    "criticoProduccion" BOOLEAN NOT NULL DEFAULT false,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Atributo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ValorAtributo" (
    "id" TEXT NOT NULL,
    "atributoId" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "etiqueta" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ValorAtributo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UbicacionPersonalizacion" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "UbicacionPersonalizacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UbicacionTipoProducto" (
    "ubicacionId" TEXT NOT NULL,
    "tipoProductoId" TEXT NOT NULL,

    CONSTRAINT "UbicacionTipoProducto_pkey" PRIMARY KEY ("ubicacionId","tipoProductoId")
);

-- CreateTable
CREATE TABLE "Grupo" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipoProductoId" TEXT NOT NULL,
    "cantidadContratada" INTEGER NOT NULL,
    "politicaNumeracion" "PoliticaNumeracion" NOT NULL DEFAULT 'LIBRE',
    "observaciones" TEXT,
    "justificacionDiferenciaCantidad" TEXT,

    CONSTRAINT "Grupo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Participante" (
    "id" TEXT NOT NULL,
    "grupoId" TEXT NOT NULL,
    "nombrePersona" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Participante_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Prenda" (
    "id" TEXT NOT NULL,
    "participanteId" TEXT NOT NULL,
    "grupoId" TEXT NOT NULL,
    "tipoProductoId" TEXT NOT NULL,
    "tallaId" TEXT,
    "tallaShortId" TEXT,
    "disenoId" TEXT,
    "nombreEnPrenda" TEXT,
    "numero" TEXT,
    "genero" "Genero" NOT NULL DEFAULT 'SIN_ESPECIFICAR',
    "tipoPrenda" "TipoPrenda" NOT NULL DEFAULT 'VENTA',
    "esArquero" BOOLEAN NOT NULL DEFAULT false,
    "politicaNumeracion" "PoliticaNumeracion" NOT NULL DEFAULT 'LIBRE',
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Prenda_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Diseno" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipoJugador" "TipoJugador" NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "versionAprobadaId" TEXT,
    "creadoPorId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Diseno_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConfiguracionDiseno" (
    "id" TEXT NOT NULL,
    "disenoId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConfiguracionDiseno_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ValorConfiguracionDiseno" (
    "id" TEXT NOT NULL,
    "configuracionDisenoId" TEXT NOT NULL,
    "atributoId" TEXT NOT NULL,
    "valorAtributoId" TEXT NOT NULL,

    CONSTRAINT "ValorConfiguracionDiseno_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DisenoVersion" (
    "id" TEXT NOT NULL,
    "disenoId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "estado" "EstadoDisenoVersion" NOT NULL DEFAULT 'BORRADOR',
    "imagenUrl" TEXT NOT NULL,
    "creadoPorId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "propuestoPorId" TEXT,
    "propuestoEn" TIMESTAMP(3),
    "aprobadoPorId" TEXT,
    "aprobadoEn" TIMESTAMP(3),
    "canalAprobacion" "CanalAprobacion",
    "rechazadoPorId" TEXT,
    "rechazadoEn" TIMESTAMP(3),
    "motivoRechazo" TEXT,
    "congeladaEn" TIMESTAMP(3),

    CONSTRAINT "DisenoVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DisenoTipoProducto" (
    "disenoId" TEXT NOT NULL,
    "tipoProductoId" TEXT NOT NULL,

    CONSTRAINT "DisenoTipoProducto_pkey" PRIMARY KEY ("disenoId","tipoProductoId")
);

-- CreateTable
CREATE TABLE "ColorPedido" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "codigoHex" TEXT,
    "referenciaFisica" TEXT,
    "cmykC" INTEGER,
    "cmykM" INTEGER,
    "cmykY" INTEGER,
    "cmykK" INTEGER,

    CONSTRAINT "ColorPedido_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DisenoVersionColor" (
    "id" TEXT NOT NULL,
    "disenoVersionId" TEXT NOT NULL,
    "colorPedidoId" TEXT NOT NULL,
    "nombreCongelado" TEXT NOT NULL,
    "codigoHexCongelado" TEXT,
    "referenciaFisicaCongelada" TEXT,
    "cmykCCongelado" INTEGER,
    "cmykMCongelado" INTEGER,
    "cmykYCongelado" INTEGER,
    "cmykKCongelado" INTEGER,
    "rol" "RolColorDiseno" NOT NULL,
    "rolDetalle" TEXT,
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "DisenoVersionColor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExcepcionPrenda" (
    "id" TEXT NOT NULL,
    "prendaId" TEXT NOT NULL,
    "atributoId" TEXT NOT NULL,
    "valorAtributoId" TEXT NOT NULL,
    "motivo" TEXT,
    "creadoPorUsuarioId" TEXT,
    "creadoPorEnlaceId" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExcepcionPrenda_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Personalizacion" (
    "id" TEXT NOT NULL,
    "prendaId" TEXT NOT NULL,
    "ubicacionId" TEXT NOT NULL,
    "contenido" TEXT NOT NULL,
    "creadoPorUsuarioId" TEXT,
    "creadoPorEnlaceId" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Personalizacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tarifa" (
    "id" TEXT NOT NULL,
    "tipo" "TipoTarifa" NOT NULL,
    "concepto" TEXT NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,
    "vigenteDesde" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vigenteHasta" TIMESTAMP(3),
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "nota" TEXT,

    CONSTRAINT "Tarifa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Proforma" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "estado" "EstadoProforma" NOT NULL DEFAULT 'BORRADOR',
    "versionBloqueDisenoId" TEXT NOT NULL,
    "versionBloqueListaId" TEXT NOT NULL,
    "subtotal" DECIMAL(10,2) NOT NULL,
    "porcentajeAdelanto" DECIMAL(5,2) NOT NULL DEFAULT 50,
    "montoAdelantoRequerido" DECIMAL(10,2) NOT NULL,
    "pdfGeneradoUrl" TEXT,
    "pdfFirmadoUrl" TEXT,
    "creadoPorId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "emitidaPorId" TEXT,
    "emitidaEn" TIMESTAMP(3),
    "confirmadaPorId" TEXT,
    "confirmadaEn" TIMESTAMP(3),
    "reemplazaAId" TEXT,

    CONSTRAINT "Proforma_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProformaItem" (
    "id" TEXT NOT NULL,
    "proformaId" TEXT NOT NULL,
    "tipo" "TipoItemProforma" NOT NULL,
    "descripcionCongelada" TEXT NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "precioUnitario" DECIMAL(10,2) NOT NULL,
    "subtotal" DECIMAL(10,2) NOT NULL,
    "tarifaId" TEXT,
    "valorTarifaCongelado" DECIMAL(10,2),
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProformaItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pago" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "proformaId" TEXT NOT NULL,
    "monto" DECIMAL(10,2) NOT NULL,
    "medio" "MedioPago" NOT NULL,
    "numeroOperacion" TEXT,
    "comprobanteUrl" TEXT,
    "fechaPago" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "registradoPorId" TEXT NOT NULL,
    "notas" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Pago_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DatosEntrega" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "modalidad" "ModalidadEntrega" NOT NULL,
    "nombreCompleto" TEXT,
    "dni" TEXT,
    "celular" TEXT,
    "ciudad" TEXT,
    "agencia" TEXT,
    "referencia" TEXT,
    "correo" TEXT,
    "codigoRecojo" TEXT,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DatosEntrega_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EnlaceClientePedido" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiraEn" TIMESTAMP(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP + interval '7 days'),
    "revocadoEn" TIMESTAMP(3),
    "renovadoDesdeId" TEXT,
    "creadoPorId" TEXT NOT NULL,
    "ultimoAccesoEn" TIMESTAMP(3),

    CONSTRAINT "EnlaceClientePedido_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentoFuentePedido" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "tipo" "TipoDocumentoFuente" NOT NULL,
    "nombreOriginal" TEXT NOT NULL,
    "archivoUrl" TEXT NOT NULL,
    "mimeType" TEXT,
    "nota" TEXT,
    "guardadoPorId" TEXT NOT NULL,
    "guardadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentoFuentePedido_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PreparacionProduccion" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "versionBloqueDisenoId" TEXT NOT NULL,
    "versionBloqueListaId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "estado" "EstadoPreparacionProduccion" NOT NULL DEFAULT 'BORRADOR',
    "creadoPorId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "enviadoPorId" TEXT,
    "enviadoEn" TIMESTAMP(3),
    "revisadoPorId" TEXT,
    "revisadoEn" TIMESTAMP(3),
    "comentarioRevision" TEXT,

    CONSTRAINT "PreparacionProduccion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PreparacionProduccionDetalle" (
    "id" TEXT NOT NULL,
    "preparacionProduccionId" TEXT NOT NULL,
    "disenoId" TEXT NOT NULL,
    "telaValorId" TEXT NOT NULL,
    "imagenPreviewUrl" TEXT NOT NULL,
    "anchoCm" INTEGER NOT NULL,
    "largoCm" INTEGER NOT NULL,

    CONSTRAINT "PreparacionProduccionDetalle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ControlProduccion" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "iniciadoPorId" TEXT,
    "iniciadoEn" TIMESTAMP(3),
    "finalizadoPorId" TEXT,
    "finalizadoEn" TIMESTAMP(3),

    CONSTRAINT "ControlProduccion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notificacion" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT,
    "destinatarioId" TEXT NOT NULL,
    "tipo" "TipoNotificacion" NOT NULL,
    "entidad" TEXT,
    "entidadId" TEXT,
    "mensaje" TEXT NOT NULL,
    "creadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leidaEn" TIMESTAMP(3),

    CONSTRAINT "Notificacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Nesting" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "telaId" TEXT NOT NULL,
    "anchoImpresionCm" INTEGER NOT NULL DEFAULT 180,
    "largoTotalCm" INTEGER NOT NULL,
    "imagenPreviewUrl" TEXT,
    "creadoPorId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Nesting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NestingParte" (
    "id" TEXT NOT NULL,
    "nestingId" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "preparacionProduccionDetalleId" TEXT NOT NULL,
    "numeroParte" INTEGER NOT NULL,
    "anchoCm" INTEGER NOT NULL,
    "largoCm" INTEGER NOT NULL,
    "esRib" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "NestingParte_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RegistroCambio" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "entidad" TEXT NOT NULL,
    "entidadId" TEXT NOT NULL,
    "campo" TEXT,
    "valorAnterior" JSONB,
    "valorNuevo" JSONB,
    "motivo" TEXT,
    "origen" "OrigenCambio" NOT NULL,
    "autorUsuarioId" TEXT,
    "autorEnlaceId" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RegistroCambio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SolicitudCambio" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "prendaId" TEXT,
    "descripcion" TEXT NOT NULL,
    "solicitanteNombre" TEXT NOT NULL,
    "estado" "EstadoSolicitudCambio" NOT NULL DEFAULT 'ABIERTA',
    "solicitadoPorId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atendidoPorId" TEXT,
    "atendidoEn" TIMESTAMP(3),

    CONSTRAINT "SolicitudCambio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- CreateIndex
CREATE INDEX "Usuario_rol_activo_idx" ON "Usuario"("rol", "activo");

-- CreateIndex
CREATE UNIQUE INDEX "Cliente_numeroDocumento_key" ON "Cliente"("numeroDocumento");

-- CreateIndex
CREATE INDEX "Cliente_tipo_idx" ON "Cliente"("tipo");

-- CreateIndex
CREATE INDEX "Cliente_nombreFacturacion_idx" ON "Cliente"("nombreFacturacion");

-- CreateIndex
CREATE INDEX "ClienteContacto_clienteId_idx" ON "ClienteContacto"("clienteId");

-- CreateIndex
CREATE UNIQUE INDEX "ClienteContacto_id_clienteId_key" ON "ClienteContacto"("id", "clienteId");

-- CreateIndex
CREATE UNIQUE INDEX "Pedido_codigo_key" ON "Pedido"("codigo");

-- CreateIndex
CREATE INDEX "Pedido_estado_idx" ON "Pedido"("estado");

-- CreateIndex
CREATE INDEX "Pedido_clienteId_idx" ON "Pedido"("clienteId");

-- CreateIndex
CREATE INDEX "Pedido_contactoClienteId_clienteId_idx" ON "Pedido"("contactoClienteId", "clienteId");

-- CreateIndex
CREATE INDEX "Pedido_responsableInternoId_idx" ON "Pedido"("responsableInternoId");

-- CreateIndex
CREATE INDEX "BloquePedido_estado_idx" ON "BloquePedido"("estado");

-- CreateIndex
CREATE UNIQUE INDEX "BloquePedido_pedidoId_tipo_key" ON "BloquePedido"("pedidoId", "tipo");

-- CreateIndex
CREATE INDEX "VersionBloque_cerradoEn_idx" ON "VersionBloque"("cerradoEn");

-- CreateIndex
CREATE UNIQUE INDEX "VersionBloque_bloqueId_numero_key" ON "VersionBloque"("bloqueId", "numero");

-- CreateIndex
CREATE INDEX "AcuseVersionBloque_usuarioId_idx" ON "AcuseVersionBloque"("usuarioId");

-- CreateIndex
CREATE UNIQUE INDEX "AcuseVersionBloque_versionBloqueId_area_key" ON "AcuseVersionBloque"("versionBloqueId", "area");

-- CreateIndex
CREATE UNIQUE INDEX "TipoProducto_codigo_key" ON "TipoProducto"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "TallaCatalogo_tipoProductoId_codigo_key" ON "TallaCatalogo"("tipoProductoId", "codigo");

-- CreateIndex
CREATE UNIQUE INDEX "TallaCatalogo_tipoProductoId_id_key" ON "TallaCatalogo"("tipoProductoId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Atributo_codigo_key" ON "Atributo"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "ValorAtributo_atributoId_codigo_key" ON "ValorAtributo"("atributoId", "codigo");

-- CreateIndex
CREATE UNIQUE INDEX "ValorAtributo_atributoId_id_key" ON "ValorAtributo"("atributoId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "UbicacionPersonalizacion_codigo_key" ON "UbicacionPersonalizacion"("codigo");

-- CreateIndex
CREATE INDEX "Grupo_pedidoId_idx" ON "Grupo"("pedidoId");

-- CreateIndex
CREATE UNIQUE INDEX "Grupo_pedidoId_nombre_key" ON "Grupo"("pedidoId", "nombre");

-- CreateIndex
CREATE UNIQUE INDEX "Grupo_id_tipoProductoId_key" ON "Grupo"("id", "tipoProductoId");

-- CreateIndex
CREATE INDEX "Participante_grupoId_idx" ON "Participante"("grupoId");

-- CreateIndex
CREATE UNIQUE INDEX "Participante_grupoId_id_key" ON "Participante"("grupoId", "id");

-- CreateIndex
CREATE INDEX "Prenda_grupoId_idx" ON "Prenda"("grupoId");

-- CreateIndex
CREATE INDEX "Prenda_participanteId_idx" ON "Prenda"("participanteId");

-- CreateIndex
CREATE INDEX "Prenda_disenoId_idx" ON "Prenda"("disenoId");

-- CreateIndex
CREATE UNIQUE INDEX "Diseno_versionAprobadaId_key" ON "Diseno"("versionAprobadaId");

-- CreateIndex
CREATE INDEX "Diseno_pedidoId_tipoJugador_idx" ON "Diseno"("pedidoId", "tipoJugador");

-- CreateIndex
CREATE UNIQUE INDEX "Diseno_pedidoId_nombre_key" ON "Diseno"("pedidoId", "nombre");

-- CreateIndex
CREATE UNIQUE INDEX "ConfiguracionDiseno_disenoId_key" ON "ConfiguracionDiseno"("disenoId");

-- CreateIndex
CREATE UNIQUE INDEX "ValorConfiguracionDiseno_configuracionDisenoId_atributoId_key" ON "ValorConfiguracionDiseno"("configuracionDisenoId", "atributoId");

-- CreateIndex
CREATE INDEX "DisenoVersion_disenoId_estado_idx" ON "DisenoVersion"("disenoId", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "DisenoVersion_disenoId_numero_key" ON "DisenoVersion"("disenoId", "numero");

-- CreateIndex
CREATE UNIQUE INDEX "ColorPedido_pedidoId_nombre_key" ON "ColorPedido"("pedidoId", "nombre");

-- CreateIndex
CREATE INDEX "DisenoVersionColor_colorPedidoId_idx" ON "DisenoVersionColor"("colorPedidoId");

-- CreateIndex
CREATE UNIQUE INDEX "DisenoVersionColor_disenoVersionId_colorPedidoId_rol_orden_key" ON "DisenoVersionColor"("disenoVersionId", "colorPedidoId", "rol", "orden");

-- CreateIndex
CREATE UNIQUE INDEX "ExcepcionPrenda_prendaId_atributoId_key" ON "ExcepcionPrenda"("prendaId", "atributoId");

-- CreateIndex
CREATE UNIQUE INDEX "Personalizacion_prendaId_ubicacionId_key" ON "Personalizacion"("prendaId", "ubicacionId");

-- CreateIndex
CREATE INDEX "Tarifa_tipo_activo_idx" ON "Tarifa"("tipo", "activo");

-- CreateIndex
CREATE UNIQUE INDEX "Tarifa_tipo_concepto_vigenteDesde_key" ON "Tarifa"("tipo", "concepto", "vigenteDesde");

-- CreateIndex
CREATE UNIQUE INDEX "Proforma_reemplazaAId_key" ON "Proforma"("reemplazaAId");

-- CreateIndex
CREATE INDEX "Proforma_pedidoId_estado_idx" ON "Proforma"("pedidoId", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "Proforma_pedidoId_version_key" ON "Proforma"("pedidoId", "version");

-- CreateIndex
CREATE INDEX "ProformaItem_proformaId_orden_idx" ON "ProformaItem"("proformaId", "orden");

-- CreateIndex
CREATE INDEX "Pago_pedidoId_fechaPago_idx" ON "Pago"("pedidoId", "fechaPago");

-- CreateIndex
CREATE INDEX "Pago_proformaId_idx" ON "Pago"("proformaId");

-- CreateIndex
CREATE UNIQUE INDEX "DatosEntrega_pedidoId_key" ON "DatosEntrega"("pedidoId");

-- CreateIndex
CREATE UNIQUE INDEX "EnlaceClientePedido_tokenHash_key" ON "EnlaceClientePedido"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "EnlaceClientePedido_renovadoDesdeId_key" ON "EnlaceClientePedido"("renovadoDesdeId");

-- CreateIndex
CREATE INDEX "EnlaceClientePedido_pedidoId_revocadoEn_idx" ON "EnlaceClientePedido"("pedidoId", "revocadoEn");

-- CreateIndex
CREATE INDEX "EnlaceClientePedido_expiraEn_idx" ON "EnlaceClientePedido"("expiraEn");

-- CreateIndex
CREATE INDEX "DocumentoFuentePedido_pedidoId_guardadoEn_idx" ON "DocumentoFuentePedido"("pedidoId", "guardadoEn");

-- CreateIndex
CREATE INDEX "PreparacionProduccion_pedidoId_estado_idx" ON "PreparacionProduccion"("pedidoId", "estado");

-- CreateIndex
CREATE INDEX "PreparacionProduccion_versionBloqueDisenoId_idx" ON "PreparacionProduccion"("versionBloqueDisenoId");

-- CreateIndex
CREATE INDEX "PreparacionProduccion_versionBloqueListaId_idx" ON "PreparacionProduccion"("versionBloqueListaId");

-- CreateIndex
CREATE UNIQUE INDEX "PreparacionProduccion_pedidoId_numero_key" ON "PreparacionProduccion"("pedidoId", "numero");

-- CreateIndex
CREATE INDEX "PreparacionProduccionDetalle_disenoId_idx" ON "PreparacionProduccionDetalle"("disenoId");

-- CreateIndex
CREATE INDEX "PreparacionProduccionDetalle_telaValorId_idx" ON "PreparacionProduccionDetalle"("telaValorId");

-- CreateIndex
CREATE UNIQUE INDEX "PreparacionProduccionDetalle_preparacionProduccionId_diseno_key" ON "PreparacionProduccionDetalle"("preparacionProduccionId", "disenoId");

-- CreateIndex
CREATE UNIQUE INDEX "ControlProduccion_pedidoId_key" ON "ControlProduccion"("pedidoId");

-- CreateIndex
CREATE INDEX "Notificacion_destinatarioId_leidaEn_idx" ON "Notificacion"("destinatarioId", "leidaEn");

-- CreateIndex
CREATE INDEX "Notificacion_pedidoId_idx" ON "Notificacion"("pedidoId");

-- CreateIndex
CREATE UNIQUE INDEX "Nesting_codigo_key" ON "Nesting"("codigo");

-- CreateIndex
CREATE INDEX "NestingParte_pedidoId_idx" ON "NestingParte"("pedidoId");

-- CreateIndex
CREATE INDEX "NestingParte_preparacionProduccionDetalleId_idx" ON "NestingParte"("preparacionProduccionDetalleId");

-- CreateIndex
CREATE UNIQUE INDEX "NestingParte_nestingId_numeroParte_key" ON "NestingParte"("nestingId", "numeroParte");

-- CreateIndex
CREATE INDEX "RegistroCambio_pedidoId_creadoEn_idx" ON "RegistroCambio"("pedidoId", "creadoEn");

-- CreateIndex
CREATE INDEX "RegistroCambio_entidad_entidadId_idx" ON "RegistroCambio"("entidad", "entidadId");

-- CreateIndex
CREATE INDEX "SolicitudCambio_pedidoId_estado_idx" ON "SolicitudCambio"("pedidoId", "estado");

-- CreateIndex
CREATE INDEX "SolicitudCambio_prendaId_idx" ON "SolicitudCambio"("prendaId");

-- AddForeignKey
ALTER TABLE "ClienteContacto" ADD CONSTRAINT "ClienteContacto_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClienteContacto" ADD CONSTRAINT "ClienteContacto_representacionVerificadaPorId_fkey" FOREIGN KEY ("representacionVerificadaPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_contactoClienteId_clienteId_fkey" FOREIGN KEY ("contactoClienteId", "clienteId") REFERENCES "ClienteContacto"("id", "clienteId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_responsableInternoId_fkey" FOREIGN KEY ("responsableInternoId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_canceladoPorId_fkey" FOREIGN KEY ("canceladoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_entregadoPorId_fkey" FOREIGN KEY ("entregadoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BloquePedido" ADD CONSTRAINT "BloquePedido_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BloquePedido" ADD CONSTRAINT "BloquePedido_cerradoPorUsuarioId_fkey" FOREIGN KEY ("cerradoPorUsuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BloquePedido" ADD CONSTRAINT "BloquePedido_cerradoPorEnlaceId_fkey" FOREIGN KEY ("cerradoPorEnlaceId") REFERENCES "EnlaceClientePedido"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BloquePedido" ADD CONSTRAINT "BloquePedido_reabiertoPorId_fkey" FOREIGN KEY ("reabiertoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VersionBloque" ADD CONSTRAINT "VersionBloque_bloqueId_fkey" FOREIGN KEY ("bloqueId") REFERENCES "BloquePedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VersionBloque" ADD CONSTRAINT "VersionBloque_cerradoPorUsuarioId_fkey" FOREIGN KEY ("cerradoPorUsuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VersionBloque" ADD CONSTRAINT "VersionBloque_cerradoPorEnlaceId_fkey" FOREIGN KEY ("cerradoPorEnlaceId") REFERENCES "EnlaceClientePedido"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AcuseVersionBloque" ADD CONSTRAINT "AcuseVersionBloque_versionBloqueId_fkey" FOREIGN KEY ("versionBloqueId") REFERENCES "VersionBloque"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AcuseVersionBloque" ADD CONSTRAINT "AcuseVersionBloque_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TallaCatalogo" ADD CONSTRAINT "TallaCatalogo_tipoProductoId_fkey" FOREIGN KEY ("tipoProductoId") REFERENCES "TipoProducto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValorAtributo" ADD CONSTRAINT "ValorAtributo_atributoId_fkey" FOREIGN KEY ("atributoId") REFERENCES "Atributo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UbicacionTipoProducto" ADD CONSTRAINT "UbicacionTipoProducto_ubicacionId_fkey" FOREIGN KEY ("ubicacionId") REFERENCES "UbicacionPersonalizacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UbicacionTipoProducto" ADD CONSTRAINT "UbicacionTipoProducto_tipoProductoId_fkey" FOREIGN KEY ("tipoProductoId") REFERENCES "TipoProducto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Grupo" ADD CONSTRAINT "Grupo_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Grupo" ADD CONSTRAINT "Grupo_tipoProductoId_fkey" FOREIGN KEY ("tipoProductoId") REFERENCES "TipoProducto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Participante" ADD CONSTRAINT "Participante_grupoId_fkey" FOREIGN KEY ("grupoId") REFERENCES "Grupo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prenda" ADD CONSTRAINT "Prenda_grupoId_participanteId_fkey" FOREIGN KEY ("grupoId", "participanteId") REFERENCES "Participante"("grupoId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prenda" ADD CONSTRAINT "Prenda_grupoId_tipoProductoId_fkey" FOREIGN KEY ("grupoId", "tipoProductoId") REFERENCES "Grupo"("id", "tipoProductoId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prenda" ADD CONSTRAINT "Prenda_tipoProductoId_fkey" FOREIGN KEY ("tipoProductoId") REFERENCES "TipoProducto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prenda" ADD CONSTRAINT "Prenda_tipoProductoId_tallaId_fkey" FOREIGN KEY ("tipoProductoId", "tallaId") REFERENCES "TallaCatalogo"("tipoProductoId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prenda" ADD CONSTRAINT "Prenda_tipoProductoId_tallaShortId_fkey" FOREIGN KEY ("tipoProductoId", "tallaShortId") REFERENCES "TallaCatalogo"("tipoProductoId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prenda" ADD CONSTRAINT "Prenda_disenoId_fkey" FOREIGN KEY ("disenoId") REFERENCES "Diseno"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Diseno" ADD CONSTRAINT "Diseno_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Diseno" ADD CONSTRAINT "Diseno_versionAprobadaId_fkey" FOREIGN KEY ("versionAprobadaId") REFERENCES "DisenoVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Diseno" ADD CONSTRAINT "Diseno_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConfiguracionDiseno" ADD CONSTRAINT "ConfiguracionDiseno_disenoId_fkey" FOREIGN KEY ("disenoId") REFERENCES "Diseno"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValorConfiguracionDiseno" ADD CONSTRAINT "ValorConfiguracionDiseno_configuracionDisenoId_fkey" FOREIGN KEY ("configuracionDisenoId") REFERENCES "ConfiguracionDiseno"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValorConfiguracionDiseno" ADD CONSTRAINT "ValorConfiguracionDiseno_atributoId_fkey" FOREIGN KEY ("atributoId") REFERENCES "Atributo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValorConfiguracionDiseno" ADD CONSTRAINT "ValorConfiguracionDiseno_atributoId_valorAtributoId_fkey" FOREIGN KEY ("atributoId", "valorAtributoId") REFERENCES "ValorAtributo"("atributoId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisenoVersion" ADD CONSTRAINT "DisenoVersion_disenoId_fkey" FOREIGN KEY ("disenoId") REFERENCES "Diseno"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisenoVersion" ADD CONSTRAINT "DisenoVersion_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisenoVersion" ADD CONSTRAINT "DisenoVersion_propuestoPorId_fkey" FOREIGN KEY ("propuestoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisenoVersion" ADD CONSTRAINT "DisenoVersion_aprobadoPorId_fkey" FOREIGN KEY ("aprobadoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisenoVersion" ADD CONSTRAINT "DisenoVersion_rechazadoPorId_fkey" FOREIGN KEY ("rechazadoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisenoTipoProducto" ADD CONSTRAINT "DisenoTipoProducto_disenoId_fkey" FOREIGN KEY ("disenoId") REFERENCES "Diseno"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisenoTipoProducto" ADD CONSTRAINT "DisenoTipoProducto_tipoProductoId_fkey" FOREIGN KEY ("tipoProductoId") REFERENCES "TipoProducto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ColorPedido" ADD CONSTRAINT "ColorPedido_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisenoVersionColor" ADD CONSTRAINT "DisenoVersionColor_disenoVersionId_fkey" FOREIGN KEY ("disenoVersionId") REFERENCES "DisenoVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisenoVersionColor" ADD CONSTRAINT "DisenoVersionColor_colorPedidoId_fkey" FOREIGN KEY ("colorPedidoId") REFERENCES "ColorPedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExcepcionPrenda" ADD CONSTRAINT "ExcepcionPrenda_prendaId_fkey" FOREIGN KEY ("prendaId") REFERENCES "Prenda"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExcepcionPrenda" ADD CONSTRAINT "ExcepcionPrenda_atributoId_fkey" FOREIGN KEY ("atributoId") REFERENCES "Atributo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExcepcionPrenda" ADD CONSTRAINT "ExcepcionPrenda_atributoId_valorAtributoId_fkey" FOREIGN KEY ("atributoId", "valorAtributoId") REFERENCES "ValorAtributo"("atributoId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExcepcionPrenda" ADD CONSTRAINT "ExcepcionPrenda_creadoPorUsuarioId_fkey" FOREIGN KEY ("creadoPorUsuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExcepcionPrenda" ADD CONSTRAINT "ExcepcionPrenda_creadoPorEnlaceId_fkey" FOREIGN KEY ("creadoPorEnlaceId") REFERENCES "EnlaceClientePedido"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Personalizacion" ADD CONSTRAINT "Personalizacion_prendaId_fkey" FOREIGN KEY ("prendaId") REFERENCES "Prenda"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Personalizacion" ADD CONSTRAINT "Personalizacion_ubicacionId_fkey" FOREIGN KEY ("ubicacionId") REFERENCES "UbicacionPersonalizacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Personalizacion" ADD CONSTRAINT "Personalizacion_creadoPorUsuarioId_fkey" FOREIGN KEY ("creadoPorUsuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Personalizacion" ADD CONSTRAINT "Personalizacion_creadoPorEnlaceId_fkey" FOREIGN KEY ("creadoPorEnlaceId") REFERENCES "EnlaceClientePedido"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Proforma" ADD CONSTRAINT "Proforma_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Proforma" ADD CONSTRAINT "Proforma_versionBloqueDisenoId_fkey" FOREIGN KEY ("versionBloqueDisenoId") REFERENCES "VersionBloque"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Proforma" ADD CONSTRAINT "Proforma_versionBloqueListaId_fkey" FOREIGN KEY ("versionBloqueListaId") REFERENCES "VersionBloque"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Proforma" ADD CONSTRAINT "Proforma_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Proforma" ADD CONSTRAINT "Proforma_emitidaPorId_fkey" FOREIGN KEY ("emitidaPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Proforma" ADD CONSTRAINT "Proforma_confirmadaPorId_fkey" FOREIGN KEY ("confirmadaPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Proforma" ADD CONSTRAINT "Proforma_reemplazaAId_fkey" FOREIGN KEY ("reemplazaAId") REFERENCES "Proforma"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProformaItem" ADD CONSTRAINT "ProformaItem_proformaId_fkey" FOREIGN KEY ("proformaId") REFERENCES "Proforma"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProformaItem" ADD CONSTRAINT "ProformaItem_tarifaId_fkey" FOREIGN KEY ("tarifaId") REFERENCES "Tarifa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_proformaId_fkey" FOREIGN KEY ("proformaId") REFERENCES "Proforma"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DatosEntrega" ADD CONSTRAINT "DatosEntrega_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnlaceClientePedido" ADD CONSTRAINT "EnlaceClientePedido_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnlaceClientePedido" ADD CONSTRAINT "EnlaceClientePedido_renovadoDesdeId_fkey" FOREIGN KEY ("renovadoDesdeId") REFERENCES "EnlaceClientePedido"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnlaceClientePedido" ADD CONSTRAINT "EnlaceClientePedido_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentoFuentePedido" ADD CONSTRAINT "DocumentoFuentePedido_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentoFuentePedido" ADD CONSTRAINT "DocumentoFuentePedido_guardadoPorId_fkey" FOREIGN KEY ("guardadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PreparacionProduccion" ADD CONSTRAINT "PreparacionProduccion_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PreparacionProduccion" ADD CONSTRAINT "PreparacionProduccion_versionBloqueDisenoId_fkey" FOREIGN KEY ("versionBloqueDisenoId") REFERENCES "VersionBloque"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PreparacionProduccion" ADD CONSTRAINT "PreparacionProduccion_versionBloqueListaId_fkey" FOREIGN KEY ("versionBloqueListaId") REFERENCES "VersionBloque"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PreparacionProduccion" ADD CONSTRAINT "PreparacionProduccion_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PreparacionProduccion" ADD CONSTRAINT "PreparacionProduccion_enviadoPorId_fkey" FOREIGN KEY ("enviadoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PreparacionProduccion" ADD CONSTRAINT "PreparacionProduccion_revisadoPorId_fkey" FOREIGN KEY ("revisadoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PreparacionProduccionDetalle" ADD CONSTRAINT "PreparacionProduccionDetalle_preparacionProduccionId_fkey" FOREIGN KEY ("preparacionProduccionId") REFERENCES "PreparacionProduccion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PreparacionProduccionDetalle" ADD CONSTRAINT "PreparacionProduccionDetalle_disenoId_fkey" FOREIGN KEY ("disenoId") REFERENCES "Diseno"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PreparacionProduccionDetalle" ADD CONSTRAINT "PreparacionProduccionDetalle_telaValorId_fkey" FOREIGN KEY ("telaValorId") REFERENCES "ValorAtributo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlProduccion" ADD CONSTRAINT "ControlProduccion_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlProduccion" ADD CONSTRAINT "ControlProduccion_iniciadoPorId_fkey" FOREIGN KEY ("iniciadoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlProduccion" ADD CONSTRAINT "ControlProduccion_finalizadoPorId_fkey" FOREIGN KEY ("finalizadoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notificacion" ADD CONSTRAINT "Notificacion_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notificacion" ADD CONSTRAINT "Notificacion_destinatarioId_fkey" FOREIGN KEY ("destinatarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Nesting" ADD CONSTRAINT "Nesting_telaId_fkey" FOREIGN KEY ("telaId") REFERENCES "ValorAtributo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Nesting" ADD CONSTRAINT "Nesting_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NestingParte" ADD CONSTRAINT "NestingParte_nestingId_fkey" FOREIGN KEY ("nestingId") REFERENCES "Nesting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NestingParte" ADD CONSTRAINT "NestingParte_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NestingParte" ADD CONSTRAINT "NestingParte_preparacionProduccionDetalleId_fkey" FOREIGN KEY ("preparacionProduccionDetalleId") REFERENCES "PreparacionProduccionDetalle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistroCambio" ADD CONSTRAINT "RegistroCambio_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistroCambio" ADD CONSTRAINT "RegistroCambio_autorUsuarioId_fkey" FOREIGN KEY ("autorUsuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistroCambio" ADD CONSTRAINT "RegistroCambio_autorEnlaceId_fkey" FOREIGN KEY ("autorEnlaceId") REFERENCES "EnlaceClientePedido"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitudCambio" ADD CONSTRAINT "SolicitudCambio_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitudCambio" ADD CONSTRAINT "SolicitudCambio_prendaId_fkey" FOREIGN KEY ("prendaId") REFERENCES "Prenda"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitudCambio" ADD CONSTRAINT "SolicitudCambio_solicitadoPorId_fkey" FOREIGN KEY ("solicitadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitudCambio" ADD CONSTRAINT "SolicitudCambio_atendidoPorId_fkey" FOREIGN KEY ("atendidoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;
