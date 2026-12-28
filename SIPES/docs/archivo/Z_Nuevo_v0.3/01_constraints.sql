-- SIPES v0.3 - restricciones PostgreSQL complementarias a schema.prisma.
-- IMPORTANTE: este archivo NO es una migración y no debe ejecutarse todavía.
-- Está diseñado para incorporarse a una migración futura, después de crear las tablas.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- CHECKS BÁSICOS
-- -----------------------------------------------------------------------------

ALTER TABLE "Pedido"
  ADD CONSTRAINT pedido_fecha_compromiso_valida
  CHECK ("fechaCompromiso" IS NULL OR "fechaCompromiso" > "fechaPedido"),
  ADD CONSTRAINT pedido_cancelacion_coherente
  CHECK (
    (estado = 'CANCELADO' AND "canceladoPorId" IS NOT NULL AND "canceladoEn" IS NOT NULL
      AND NULLIF(BTRIM("motivoCancelacion"), '') IS NOT NULL)
    OR
    (estado <> 'CANCELADO' AND "canceladoPorId" IS NULL AND "canceladoEn" IS NULL
      AND "motivoCancelacion" IS NULL)
  ),
  ADD CONSTRAINT pedido_entrega_coherente
  CHECK (
    (estado = 'ENTREGADO' AND "entregadoPorId" IS NOT NULL AND "entregadoEn" IS NOT NULL)
    OR
    (estado <> 'ENTREGADO' AND "entregadoPorId" IS NULL AND "entregadoEn" IS NULL)
  );

ALTER TABLE "Grupo"
  ADD CONSTRAINT grupo_cantidad_contratada_positiva CHECK ("cantidadContratada" > 0);

-- Modelo objetivo de Cliente/ClienteContacto; no altera el backend actual.
ALTER TABLE "Cliente"
  ADD CONSTRAINT cliente_nombre_no_vacio CHECK (
    NULLIF(BTRIM("nombreFacturacion"), '') IS NOT NULL
  ),
  ADD CONSTRAINT cliente_tipo_documento_valido CHECK (
    ("tipo" = 'PARTICULAR' AND "tipoDocumento" = 'DNI')
    OR ("tipo" IN ('EMPRESA', 'COLEGIO') AND "tipoDocumento" = 'RUC')
    OR ("tipo" = 'CLUB' AND "tipoDocumento" = 'RUC')
    OR ("tipo" = 'PROMOCION' AND "tipoDocumento" IN ('DNI', 'RUC'))
  ),
  ADD CONSTRAINT cliente_numero_documento_valido CHECK (
    ("tipoDocumento" = 'DNI' AND "numeroDocumento" ~ '^\d{8}$')
    OR ("tipoDocumento" = 'RUC' AND "numeroDocumento" ~ '^\d{11}$')
  ),
  ADD CONSTRAINT cliente_nombre_comercial_solo_ruc CHECK (
    "nombreComercial" IS NULL OR "tipoDocumento" = 'RUC'
  );

ALTER TABLE "ClienteContacto"
  ADD CONSTRAINT cliente_contacto_nombre_no_vacio CHECK (
    NULLIF(BTRIM("nombreCompleto"), '') IS NOT NULL
  ),
  ADD CONSTRAINT cliente_contacto_telefono_o_correo CHECK (
    (NULLIF(BTRIM(COALESCE("telefono", '')), '') IS NOT NULL)
    OR (NULLIF(BTRIM(COALESCE("email", '')), '') IS NOT NULL)
  ),
  ADD CONSTRAINT cliente_contacto_documento_par CHECK (
    ("tipoDocumento" IS NULL AND "numeroDocumento" IS NULL)
    OR ("tipoDocumento" IS NOT NULL AND "numeroDocumento" IS NOT NULL AND (
      ("tipoDocumento" = 'DNI' AND "numeroDocumento" ~ '^\d{8}$')
      OR ("tipoDocumento" = 'RUC' AND "numeroDocumento" ~ '^\d{11}$')
    ))
  ),
  ADD CONSTRAINT cliente_contacto_representacion_coherente CHECK (
    ("representacionVerificadaEn" IS NULL) = ("representacionVerificadaPorId" IS NULL)
    AND ("representacionVerificadaEn" IS NULL OR "esRepresentanteLegal" = TRUE)
  );

ALTER TABLE "TipoProducto"
  ADD CONSTRAINT tipo_producto_componentes_no_negativos CHECK (
    "cantidadCamisetas" >= 0 AND "cantidadShorts" >= 0
    AND "cantidadParesMedias" >= 0 AND "cantidadFaldas" >= 0
  ),
  ADD CONSTRAINT tipo_producto_al_menos_un_componente CHECK (
    "cantidadCamisetas" + "cantidadShorts" + "cantidadParesMedias" + "cantidadFaldas" > 0
  );

ALTER TABLE "ColorPedido"
  ADD CONSTRAINT color_hex_formato CHECK (
    "codigoHex" IS NULL OR "codigoHex" ~ '^#[0-9A-Fa-f]{6}$'
  ),
  ADD CONSTRAINT color_cmyk_completo CHECK (
    ("cmykC" IS NULL AND "cmykM" IS NULL AND "cmykY" IS NULL AND "cmykK" IS NULL)
    OR
    ("cmykC" BETWEEN 0 AND 100 AND "cmykM" BETWEEN 0 AND 100
      AND "cmykY" BETWEEN 0 AND 100 AND "cmykK" BETWEEN 0 AND 100)
  );

ALTER TABLE "DisenoVersionColor"
  ADD CONSTRAINT diseno_version_color_hex_formato CHECK (
    "codigoHexCongelado" IS NULL OR "codigoHexCongelado" ~ '^#[0-9A-Fa-f]{6}$'
  ),
  ADD CONSTRAINT diseno_version_color_cmyk_completo CHECK (
    ("cmykCCongelado" IS NULL AND "cmykMCongelado" IS NULL
      AND "cmykYCongelado" IS NULL AND "cmykKCongelado" IS NULL)
    OR
    ("cmykCCongelado" BETWEEN 0 AND 100 AND "cmykMCongelado" BETWEEN 0 AND 100
      AND "cmykYCongelado" BETWEEN 0 AND 100 AND "cmykKCongelado" BETWEEN 0 AND 100)
  );

ALTER TABLE "DisenoVersion"
  ADD CONSTRAINT diseno_version_estado_coherente CHECK (
    (estado = 'BORRADOR'
      AND "propuestoPorId" IS NULL AND "propuestoEn" IS NULL
      AND "aprobadoPorId" IS NULL AND "aprobadoEn" IS NULL AND "canalAprobacion" IS NULL
      AND "rechazadoPorId" IS NULL AND "rechazadoEn" IS NULL AND "motivoRechazo" IS NULL)
    OR
    (estado = 'PROPUESTO'
      AND "propuestoPorId" IS NOT NULL AND "propuestoEn" IS NOT NULL
      AND "aprobadoPorId" IS NULL AND "aprobadoEn" IS NULL AND "canalAprobacion" IS NULL
      AND "rechazadoPorId" IS NULL AND "rechazadoEn" IS NULL AND "motivoRechazo" IS NULL)
    OR
    (estado = 'APROBADO'
      AND "propuestoPorId" IS NOT NULL AND "propuestoEn" IS NOT NULL
      AND "aprobadoPorId" IS NOT NULL AND "aprobadoEn" IS NOT NULL AND "canalAprobacion" IS NOT NULL
      AND "rechazadoPorId" IS NULL AND "rechazadoEn" IS NULL AND "motivoRechazo" IS NULL)
    OR
    (estado = 'RECHAZADO'
      AND "propuestoPorId" IS NOT NULL AND "propuestoEn" IS NOT NULL
      AND "aprobadoPorId" IS NULL AND "aprobadoEn" IS NULL AND "canalAprobacion" IS NULL
      AND "rechazadoPorId" IS NOT NULL AND "rechazadoEn" IS NOT NULL
      AND NULLIF(BTRIM("motivoRechazo"), '') IS NOT NULL)
  ),
  ADD CONSTRAINT diseno_version_congelada_solo_aprobada CHECK (
    "congeladaEn" IS NULL OR estado = 'APROBADO'
  );

ALTER TABLE "Proforma"
  ADD CONSTRAINT proforma_subtotal_positivo CHECK (subtotal > 0),
  ADD CONSTRAINT proforma_porcentaje_adelanto_valido CHECK (
    "porcentajeAdelanto" > 0 AND "porcentajeAdelanto" <= 100
  ),
  ADD CONSTRAINT proforma_adelanto_calculado CHECK (
    "montoAdelantoRequerido" = ROUND(subtotal * "porcentajeAdelanto" / 100, 2)
  ),
  ADD CONSTRAINT proforma_firma_coherente CHECK (
    (estado = 'FIRMADA' AND "pdfFirmadoUrl" IS NOT NULL
      AND "confirmadaPorId" IS NOT NULL AND "confirmadaEn" IS NOT NULL)
    OR estado <> 'FIRMADA'
  ),
  ADD CONSTRAINT proforma_emision_coherente CHECK (
    (estado IN ('BORRADOR', 'ANULADA') AND "pdfGeneradoUrl" IS NULL
      AND "emitidaPorId" IS NULL AND "emitidaEn" IS NULL)
    OR
    (estado <> 'BORRADOR' AND "pdfGeneradoUrl" IS NOT NULL
      AND "emitidaPorId" IS NOT NULL AND "emitidaEn" IS NOT NULL)
  );

ALTER TABLE "ProformaItem"
  ADD CONSTRAINT proforma_item_cantidad_positiva CHECK (cantidad > 0),
  ADD CONSTRAINT proforma_item_precio_no_negativo CHECK ("precioUnitario" >= 0),
  ADD CONSTRAINT proforma_item_subtotal_calculado CHECK (
    subtotal = ROUND(cantidad * "precioUnitario", 2)
  );

-- R-I14 y R-I26: un pago original es positivo; solo una anulación (contrapartida ligada
-- por "anulaAPagoId", con motivo escrito) tiene monto negativo.
ALTER TABLE "Pago"
  ADD CONSTRAINT pago_monto_coherente CHECK (
    ("anulaAPagoId" IS NULL AND monto > 0 AND "motivoAnulacion" IS NULL)
    OR ("anulaAPagoId" IS NOT NULL AND monto < 0 AND NULLIF(BTRIM("motivoAnulacion"), '') IS NOT NULL)
  );

ALTER TABLE "Tarifa"
  ADD CONSTRAINT tarifa_valor_no_negativo CHECK (valor >= 0),
  ADD CONSTRAINT tarifa_vigencia_valida CHECK (
    "vigenteHasta" IS NULL OR "vigenteHasta" > "vigenteDesde"
  );

ALTER TABLE "EnlaceClientePedido"
  ADD CONSTRAINT enlace_expiracion_valida CHECK ("expiraEn" > "creadoEn"),
  ADD CONSTRAINT enlace_revocacion_valida CHECK ("revocadoEn" IS NULL OR "revocadoEn" >= "creadoEn");

ALTER TABLE "PreparacionProduccion"
  ADD CONSTRAINT preparacion_numero_positivo CHECK (numero > 0),
  ADD CONSTRAINT preparacion_observada_con_comentario CHECK (
    estado <> 'OBSERVADA' OR NULLIF(BTRIM("comentarioRevision"), '') IS NOT NULL
  ),
  ADD CONSTRAINT preparacion_aprobada_completa CHECK (
    estado <> 'APROBADA'
    OR ("revisadoPorId" IS NOT NULL AND "revisadoEn" IS NOT NULL)
  );

ALTER TABLE "PreparacionProduccionDetalle"
  ADD CONSTRAINT preparacion_detalle_medidas_positivas CHECK (
    "anchoCm" > 0 AND "largoCm" > 0
  ),
  ADD CONSTRAINT preparacion_detalle_preview_no_vacio CHECK (
    NULLIF(BTRIM("imagenPreviewUrl"), '') IS NOT NULL
  );

ALTER TABLE "ControlProduccion"
  ADD CONSTRAINT control_inicio_coherente CHECK (
    ("iniciadoPorId" IS NULL AND "iniciadoEn" IS NULL)
    OR ("iniciadoPorId" IS NOT NULL AND "iniciadoEn" IS NOT NULL)
  ),
  ADD CONSTRAINT control_fin_coherente CHECK (
    ("finalizadoPorId" IS NULL AND "finalizadoEn" IS NULL)
    OR ("finalizadoPorId" IS NOT NULL AND "finalizadoEn" IS NOT NULL
      AND "iniciadoEn" IS NOT NULL AND "finalizadoEn" >= "iniciadoEn")
  );

ALTER TABLE "Nesting"
  ADD CONSTRAINT nesting_geometria_valida CHECK ("anchoImpresionCm" > 0 AND "largoTotalCm" > 0);

ALTER TABLE "NestingParte"
  ADD CONSTRAINT nesting_parte_numero_positivo CHECK ("numeroParte" > 0),
  ADD CONSTRAINT nesting_parte_geometria_valida CHECK ("anchoCm" > 0 AND "largoCm" > 0);

ALTER TABLE "BloquePedido"
  ADD CONSTRAINT bloque_cierre_actor_coherente CHECK (
    (estado <> 'CERRADO' AND "canalCierre" IS NULL AND "cerradoEn" IS NULL
      AND "cerradoPorUsuarioId" IS NULL AND "cerradoPorEnlaceId" IS NULL)
    OR
    (estado = 'CERRADO' AND "cerradoEn" IS NOT NULL AND (
      ("canalCierre" = 'RECEPCIONISTA' AND "cerradoPorUsuarioId" IS NOT NULL AND "cerradoPorEnlaceId" IS NULL)
      OR ("canalCierre" = 'CLIENTE_ENLACE' AND "cerradoPorUsuarioId" IS NULL AND "cerradoPorEnlaceId" IS NOT NULL)
      OR ("canalCierre" = 'SISTEMA' AND "cerradoPorUsuarioId" IS NULL AND "cerradoPorEnlaceId" IS NULL)
    ))
  );

ALTER TABLE "VersionBloque"
  ADD CONSTRAINT version_bloque_numero_positivo CHECK (numero > 0),
  ADD CONSTRAINT version_bloque_actor_coherente CHECK (
    ("canalCierre" = 'RECEPCIONISTA' AND "cerradoPorUsuarioId" IS NOT NULL AND "cerradoPorEnlaceId" IS NULL)
    OR ("canalCierre" = 'CLIENTE_ENLACE' AND "cerradoPorUsuarioId" IS NULL AND "cerradoPorEnlaceId" IS NOT NULL)
    OR ("canalCierre" = 'SISTEMA' AND "cerradoPorUsuarioId" IS NULL AND "cerradoPorEnlaceId" IS NULL)
  );

ALTER TABLE "ExcepcionPrenda"
  ADD CONSTRAINT excepcion_actor_exclusivo CHECK (
    ("creadoPorUsuarioId" IS NOT NULL)::int + ("creadoPorEnlaceId" IS NOT NULL)::int = 1
  );

ALTER TABLE "Personalizacion"
  ADD CONSTRAINT personalizacion_actor_exclusivo CHECK (
    ("creadoPorUsuarioId" IS NOT NULL)::int + ("creadoPorEnlaceId" IS NOT NULL)::int = 1
  ),
  ADD CONSTRAINT personalizacion_contenido_no_vacio CHECK (NULLIF(BTRIM(contenido), '') IS NOT NULL);

ALTER TABLE "RegistroCambio"
  ADD CONSTRAINT registro_cambio_actor_coherente CHECK (
    (origen = 'USUARIO' AND "autorUsuarioId" IS NOT NULL AND "autorEnlaceId" IS NULL)
    OR (origen = 'CLIENTE_ENLACE' AND "autorUsuarioId" IS NULL AND "autorEnlaceId" IS NOT NULL)
    OR (origen = 'SISTEMA' AND "autorUsuarioId" IS NULL AND "autorEnlaceId" IS NULL)
  );

ALTER TABLE "DatosEntrega"
  ADD CONSTRAINT datos_entrega_modalidad_coherente CHECK (
    (
      modalidad = 'RECOJO_EN_LOCAL'
      AND "nombreCompleto" IS NULL AND dni IS NULL AND celular IS NULL
      AND ciudad IS NULL AND agencia IS NULL AND referencia IS NULL AND correo IS NULL
      AND direccion IS NULL
    )
    OR
    (
      modalidad IN ('ENVIO_LOCAL', 'ENVIO_PROVINCIA')
      AND NULLIF(BTRIM("nombreCompleto"), '') IS NOT NULL
      AND NULLIF(BTRIM(dni), '') IS NOT NULL
      AND NULLIF(BTRIM(celular), '') IS NOT NULL
      AND NULLIF(BTRIM(ciudad), '') IS NOT NULL
      AND NULLIF(BTRIM(agencia), '') IS NOT NULL
      AND NULLIF(BTRIM(referencia), '') IS NOT NULL
    )
  );

-- -----------------------------------------------------------------------------
-- ÍNDICES PARCIALES
-- -----------------------------------------------------------------------------

CREATE UNIQUE INDEX prenda_numero_unico_normalizado_por_grupo
ON "Prenda" ("grupoId", UPPER(BTRIM(numero)))
WHERE "politicaNumeracion" = 'UNICA'
  AND numero IS NOT NULL
  AND BTRIM(numero) <> ''
  AND UPPER(BTRIM(numero)) <> 'S/N';

CREATE UNIQUE INDEX enlace_unico_no_revocado_por_pedido
ON "EnlaceClientePedido" ("pedidoId")
WHERE "revocadoEn" IS NULL;

-- A lo sumo un contacto principal por cliente.
CREATE UNIQUE INDEX cliente_contacto_principal_unico
ON "ClienteContacto" ("clienteId")
WHERE "esPrincipal" = true;

-- Al confirmar la transacción debe existir exactamente un contacto principal.
-- La creación de Cliente y su primer contacto se realiza en una sola transacción.
CREATE OR REPLACE FUNCTION sipes_exigir_contacto_principal_cliente()
RETURNS TRIGGER LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cliente_id TEXT;
BEGIN
  IF TG_TABLE_NAME = 'Cliente' THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    v_cliente_id := NEW.id;
  ELSE
    IF TG_OP = 'UPDATE' AND NEW."clienteId" IS DISTINCT FROM OLD."clienteId" THEN
      RAISE EXCEPTION 'No se puede trasladar un contacto a otro cliente';
    END IF;
    IF TG_OP = 'DELETE' THEN
      v_cliente_id := OLD."clienteId";
    ELSE
      v_cliente_id := NEW."clienteId";
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM "Cliente" WHERE id = v_cliente_id)
     AND (SELECT COUNT(*) FROM "ClienteContacto"
          WHERE "clienteId" = v_cliente_id AND "esPrincipal" = TRUE) <> 1 THEN
    RAISE EXCEPTION 'Cada cliente debe tener exactamente un contacto principal';
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

CREATE CONSTRAINT TRIGGER trg_cliente_contacto_principal
AFTER INSERT OR UPDATE ON "Cliente"
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
EXECUTE FUNCTION sipes_exigir_contacto_principal_cliente();

CREATE CONSTRAINT TRIGGER trg_cliente_contacto_principal_contacto
AFTER INSERT OR UPDATE OR DELETE ON "ClienteContacto"
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
EXECUTE FUNCTION sipes_exigir_contacto_principal_cliente();

CREATE UNIQUE INDEX proforma_unica_activa_por_pedido
ON "Proforma" ("pedidoId")
WHERE estado IN ('GENERADA', 'ENVIADA', 'FIRMADA');

CREATE UNIQUE INDEX preparacion_unica_aprobada_por_pedido
ON "PreparacionProduccion" ("pedidoId")
WHERE estado = 'APROBADA';

CREATE UNIQUE INDEX tarifa_unica_activa_por_concepto
ON "Tarifa" (tipo, concepto)
WHERE activo = TRUE AND "vigenteHasta" IS NULL;

-- -----------------------------------------------------------------------------
-- FUNCIONES AUXILIARES
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION sipes_bloque_cerrado(p_pedido_id TEXT, p_tipo "TipoBloque")
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM "BloquePedido"
    WHERE "pedidoId" = p_pedido_id AND tipo = p_tipo AND estado = 'CERRADO'
  );
$$;

CREATE OR REPLACE FUNCTION sipes_es_version_vigente_bloque(
  p_pedido_id TEXT, p_tipo "TipoBloque", p_version_id TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM "VersionBloque" vb
    JOIN "BloquePedido" b ON b.id = vb."bloqueId"
    WHERE vb.id = p_version_id
      AND b."pedidoId" = p_pedido_id
      AND b.tipo = p_tipo
      AND b.estado = 'CERRADO'
      AND vb.numero = (
        SELECT MAX(vb2.numero) FROM "VersionBloque" vb2 WHERE vb2."bloqueId" = b.id
      )
  );
$$;

CREATE OR REPLACE FUNCTION sipes_pedido_bloquea_edicion(p_pedido_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE((
    SELECT estado IN ('EN_PRODUCCION', 'LISTO_PARA_ENTREGA', 'ENTREGADO', 'CANCELADO')
    FROM "Pedido" WHERE id = p_pedido_id
  ), TRUE);
$$;

CREATE OR REPLACE FUNCTION sipes_validar_rol(p_usuario_id TEXT, p_roles "RolUsuario"[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM "Usuario"
    WHERE id = p_usuario_id AND activo = TRUE AND rol = ANY(p_roles)
  );
$$;

-- -----------------------------------------------------------------------------
-- HERENCIA INMUTABLE DE PRODUCTO Y POLÍTICA DEL GRUPO
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION sipes_preparar_prenda_desde_grupo()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tipo TEXT;
  v_politica "PoliticaNumeracion";
BEGIN
  SELECT "tipoProductoId", "politicaNumeracion"
  INTO v_tipo, v_politica
  FROM "Grupo"
  WHERE id = NEW."grupoId";

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Grupo inexistente para la prenda';
  END IF;

  NEW."tipoProductoId" := v_tipo;
  NEW."politicaNumeracion" := v_politica;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_preparar_prenda_desde_grupo
BEFORE INSERT OR UPDATE OF "grupoId" ON "Prenda"
FOR EACH ROW EXECUTE FUNCTION sipes_preparar_prenda_desde_grupo();

CREATE OR REPLACE FUNCTION sipes_grupo_tipo_inmutable_y_sync_politica()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW."tipoProductoId" IS DISTINCT FROM OLD."tipoProductoId" THEN
    RAISE EXCEPTION 'Grupo.tipoProductoId es inmutable; cree otro grupo';
  END IF;

  IF NEW."politicaNumeracion" IS DISTINCT FROM OLD."politicaNumeracion" THEN
    UPDATE "Prenda"
    SET "politicaNumeracion" = NEW."politicaNumeracion"
    WHERE "grupoId" = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_grupo_tipo_inmutable_y_sync_politica
BEFORE UPDATE ON "Grupo"
FOR EACH ROW EXECUTE FUNCTION sipes_grupo_tipo_inmutable_y_sync_politica();

-- -----------------------------------------------------------------------------
-- COMPATIBILIDAD DE DISEÑO, EXCEPCIONES Y PERSONALIZACIONES
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION sipes_validar_diseno_prenda()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_pedido_grupo TEXT;
  v_pedido_diseno TEXT;
  v_tipo_jugador "TipoJugador";
BEGIN
  IF NEW."disenoId" IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT "pedidoId" INTO v_pedido_grupo FROM "Grupo" WHERE id = NEW."grupoId";
  SELECT "pedidoId", "tipoJugador" INTO v_pedido_diseno, v_tipo_jugador
  FROM "Diseno" WHERE id = NEW."disenoId" AND activo = TRUE;

  IF v_pedido_diseno IS NULL OR v_pedido_diseno <> v_pedido_grupo THEN
    RAISE EXCEPTION 'El diseño no pertenece al pedido de la prenda';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM "DisenoTipoProducto"
    WHERE "disenoId" = NEW."disenoId" AND "tipoProductoId" = NEW."tipoProductoId"
  ) THEN
    RAISE EXCEPTION 'El diseño no admite el producto del grupo';
  END IF;

  IF NEW."esArquero" <> (v_tipo_jugador = 'ARQUERO') THEN
    RAISE EXCEPTION 'El tipo jugador/arquero de la prenda y el diseño no coincide';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_diseno_prenda
BEFORE INSERT OR UPDATE OF "disenoId", "grupoId", "esArquero" ON "Prenda"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_diseno_prenda();

CREATE OR REPLACE FUNCTION sipes_validar_version_aprobada_diseno()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW."versionAprobadaId" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM "DisenoVersion"
    WHERE id = NEW."versionAprobadaId" AND "disenoId" = NEW.id AND estado = 'APROBADO'
  ) THEN
    RAISE EXCEPTION 'La versión aprobada debe pertenecer al diseño y estar APROBADA';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_version_aprobada_diseno
BEFORE INSERT OR UPDATE OF "versionAprobadaId" ON "Diseno"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_version_aprobada_diseno();

CREATE OR REPLACE FUNCTION sipes_validar_color_version()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_pedido_version TEXT;
  v_pedido_color TEXT;
  v_version_congelada TIMESTAMP;
  v_color "ColorPedido"%ROWTYPE;
BEGIN
  SELECT d."pedidoId", dv."congeladaEn" INTO v_pedido_version, v_version_congelada
  FROM "DisenoVersion" dv JOIN "Diseno" d ON d.id = dv."disenoId"
  WHERE dv.id = NEW."disenoVersionId";

  SELECT * INTO v_color FROM "ColorPedido" WHERE id = NEW."colorPedidoId";
  v_pedido_color := v_color."pedidoId";
  IF v_pedido_version IS NULL OR v_pedido_color IS NULL OR v_pedido_version <> v_pedido_color THEN
    RAISE EXCEPTION 'El color y la versión deben pertenecer al mismo pedido';
  END IF;
  IF v_version_congelada IS NOT NULL THEN
    RAISE EXCEPTION 'Los colores de una versión congelada son inmutables';
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW."nombreCongelado" := COALESCE(NULLIF(BTRIM(NEW."nombreCongelado"), ''), v_color.nombre);
    NEW."codigoHexCongelado" := COALESCE(NEW."codigoHexCongelado", v_color."codigoHex");
    NEW."referenciaFisicaCongelada" := COALESCE(
      NEW."referenciaFisicaCongelada", v_color."referenciaFisica"
    );
    NEW."cmykCCongelado" := COALESCE(NEW."cmykCCongelado", v_color."cmykC");
    NEW."cmykMCongelado" := COALESCE(NEW."cmykMCongelado", v_color."cmykM");
    NEW."cmykYCongelado" := COALESCE(NEW."cmykYCongelado", v_color."cmykY");
    NEW."cmykKCongelado" := COALESCE(NEW."cmykKCongelado", v_color."cmykK");
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_color_version
BEFORE INSERT OR UPDATE ON "DisenoVersionColor"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_color_version();

CREATE OR REPLACE FUNCTION sipes_proteger_version_visual()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_transicion_valida BOOLEAN := FALSE;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.estado <> 'BORRADOR' OR NEW."congeladaEn" IS NOT NULL THEN
      RAISE EXCEPTION 'Una versión visual debe crearse en BORRADOR';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD."congeladaEn" IS NOT NULL OR OLD.estado <> 'BORRADOR' THEN
      RAISE EXCEPTION 'Una versión propuesta, resuelta o congelada no se elimina';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD."congeladaEn" IS NOT NULL AND NEW IS DISTINCT FROM OLD THEN
    RAISE EXCEPTION 'Una versión incluida en un cierre de Diseño es inmutable';
  END IF;
  IF NEW."disenoId" IS DISTINCT FROM OLD."disenoId"
    OR NEW.numero IS DISTINCT FROM OLD.numero
    OR NEW."creadoPorId" IS DISTINCT FROM OLD."creadoPorId"
    OR NEW."creadoEn" IS DISTINCT FROM OLD."creadoEn" THEN
    RAISE EXCEPTION 'La identidad y autoría de una versión visual son inmutables';
  END IF;
  IF OLD.estado <> 'BORRADOR' AND NEW."imagenUrl" IS DISTINCT FROM OLD."imagenUrl" THEN
    RAISE EXCEPTION 'La imagen no cambia después de proponer la versión; cree otra versión';
  END IF;
  IF NEW.estado = OLD.estado THEN
    IF NEW."congeladaEn" IS DISTINCT FROM OLD."congeladaEn" THEN
      IF OLD.estado <> 'APROBADO'
        OR OLD."congeladaEn" IS NOT NULL
        OR NEW."congeladaEn" IS NULL
        OR CURRENT_SETTING('sipes.cierre_bloque_autorizado', TRUE) IS DISTINCT FROM '1' THEN
        RAISE EXCEPTION 'Solo el cierre autorizado de Diseño puede congelar una versión aprobada';
      END IF;
      IF (to_jsonb(NEW) - 'congeladaEn') IS DISTINCT FROM (to_jsonb(OLD) - 'congeladaEn') THEN
        RAISE EXCEPTION 'Congelar una versión no admite otros cambios simultáneos';
      END IF;
    ELSIF OLD.estado <> 'BORRADOR' AND NEW IS DISTINCT FROM OLD THEN
      RAISE EXCEPTION 'Una versión propuesta o resuelta no se edita; cree otra versión';
    END IF;
    RETURN NEW;
  END IF;

  v_transicion_valida := CASE
    WHEN OLD.estado = 'BORRADOR' AND NEW.estado = 'PROPUESTO' THEN TRUE
    WHEN OLD.estado = 'PROPUESTO' AND NEW.estado IN ('APROBADO', 'RECHAZADO') THEN TRUE
    ELSE FALSE
  END;
  IF NOT v_transicion_valida THEN
    RAISE EXCEPTION 'Transición de versión visual no permitida: % -> %', OLD.estado, NEW.estado;
  END IF;
  IF NEW."congeladaEn" IS DISTINCT FROM OLD."congeladaEn" THEN
    RAISE EXCEPTION 'La transición visual no puede congelar la versión';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_proteger_version_visual
BEFORE INSERT OR UPDATE OR DELETE ON "DisenoVersion"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_version_visual();

CREATE OR REPLACE FUNCTION sipes_proteger_color_version_congelada()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_version_id TEXT;
BEGIN
  v_version_id := CASE WHEN TG_OP = 'DELETE' THEN OLD."disenoVersionId" ELSE NEW."disenoVersionId" END;
  IF EXISTS (SELECT 1 FROM "DisenoVersion" WHERE id = v_version_id AND "congeladaEn" IS NOT NULL) THEN
    RAISE EXCEPTION 'La paleta de una versión congelada es inmutable';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;

CREATE TRIGGER trg_proteger_color_version_congelada
BEFORE INSERT OR UPDATE OR DELETE ON "DisenoVersionColor"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_color_version_congelada();

CREATE OR REPLACE FUNCTION sipes_copiar_paleta_version_anterior()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_version_anterior TEXT;
BEGIN
  SELECT id INTO v_version_anterior
  FROM "DisenoVersion"
  WHERE "disenoId" = NEW."disenoId" AND numero < NEW.numero
  ORDER BY numero DESC LIMIT 1;
  IF v_version_anterior IS NULL THEN RETURN NEW; END IF;

  INSERT INTO "DisenoVersionColor" (
    id, "disenoVersionId", "colorPedidoId", "nombreCongelado", "codigoHexCongelado",
    "referenciaFisicaCongelada", "cmykCCongelado", "cmykMCongelado",
    "cmykYCongelado", "cmykKCongelado", rol, "rolDetalle", orden
  )
  SELECT REPLACE(gen_random_uuid()::text, '-', ''), NEW.id, "colorPedidoId", "nombreCongelado",
    "codigoHexCongelado", "referenciaFisicaCongelada", "cmykCCongelado", "cmykMCongelado",
    "cmykYCongelado", "cmykKCongelado", rol, "rolDetalle", orden
  FROM "DisenoVersionColor" WHERE "disenoVersionId" = v_version_anterior;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_copiar_paleta_version_anterior
AFTER INSERT ON "DisenoVersion"
FOR EACH ROW EXECUTE FUNCTION sipes_copiar_paleta_version_anterior();

CREATE OR REPLACE FUNCTION sipes_validar_excepcion_prenda()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_diseno TEXT;
  v_valor_base TEXT;
  v_codigo_atributo TEXT;
BEGIN
  SELECT "disenoId" INTO v_diseno FROM "Prenda" WHERE id = NEW."prendaId";
  IF v_diseno IS NULL THEN
    RAISE EXCEPTION 'La prenda necesita un diseño antes de registrar una excepción';
  END IF;

  SELECT codigo INTO v_codigo_atributo FROM "Atributo" WHERE id = NEW."atributoId";
  IF UPPER(v_codigo_atributo) = 'COLOR' THEN
    RAISE EXCEPTION 'Los colores pertenecen a la versión del mockup, no a ExcepcionPrenda';
  END IF;

  SELECT vcd."valorAtributoId" INTO v_valor_base
  FROM "ConfiguracionDiseno" cd
  JOIN "ValorConfiguracionDiseno" vcd ON vcd."configuracionDisenoId" = cd.id
  WHERE cd."disenoId" = v_diseno AND vcd."atributoId" = NEW."atributoId";

  IF v_valor_base IS NULL THEN
    RAISE EXCEPTION 'El mockup no tiene valor base para ese atributo';
  END IF;
  IF v_valor_base = NEW."valorAtributoId" THEN
    RAISE EXCEPTION 'La excepción es redundante con la configuración del mockup';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_excepcion_prenda
BEFORE INSERT OR UPDATE ON "ExcepcionPrenda"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_excepcion_prenda();

CREATE OR REPLACE FUNCTION sipes_validar_ubicacion_personalizacion()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM "Prenda" p
    JOIN "UbicacionTipoProducto" utp ON utp."tipoProductoId" = p."tipoProductoId"
    WHERE p.id = NEW."prendaId" AND utp."ubicacionId" = NEW."ubicacionId"
  ) THEN
    RAISE EXCEPTION 'La ubicación no es compatible con el producto de la prenda';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_ubicacion_personalizacion
BEFORE INSERT OR UPDATE ON "Personalizacion"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_ubicacion_personalizacion();

-- -----------------------------------------------------------------------------
-- CANDADOS DE DISEÑO Y LISTA, INCLUIDO EL BLOQUEO DESDE EN_PRODUCCION
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION sipes_proteger_datos_bloque()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  r JSONB;
  v_pedido TEXT;
  v_tipo "TipoBloque";
BEGIN
  r := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;

  IF TG_TABLE_NAME = 'Grupo' THEN
    v_pedido := r->>'pedidoId';
  ELSIF TG_TABLE_NAME = 'Participante' THEN
    SELECT "pedidoId" INTO v_pedido FROM "Grupo" WHERE id = r->>'grupoId';
    v_tipo := 'LISTA';
  ELSIF TG_TABLE_NAME = 'Prenda' THEN
    SELECT "pedidoId" INTO v_pedido FROM "Grupo" WHERE id = r->>'grupoId';
    v_tipo := 'LISTA';
  ELSIF TG_TABLE_NAME IN ('ExcepcionPrenda', 'Personalizacion') THEN
    SELECT g."pedidoId" INTO v_pedido
    FROM "Prenda" p JOIN "Grupo" g ON g.id = p."grupoId"
    WHERE p.id = r->>'prendaId';
    v_tipo := 'LISTA';
  ELSIF TG_TABLE_NAME = 'Diseno' THEN
    v_pedido := r->>'pedidoId';
    v_tipo := 'DISENO';
  ELSIF TG_TABLE_NAME = 'ConfiguracionDiseno' THEN
    SELECT "pedidoId" INTO v_pedido FROM "Diseno" WHERE id = r->>'disenoId';
    v_tipo := 'DISENO';
  ELSIF TG_TABLE_NAME = 'ValorConfiguracionDiseno' THEN
    SELECT d."pedidoId" INTO v_pedido
    FROM "ConfiguracionDiseno" cd JOIN "Diseno" d ON d.id = cd."disenoId"
    WHERE cd.id = r->>'configuracionDisenoId';
    v_tipo := 'DISENO';
  ELSIF TG_TABLE_NAME = 'DisenoVersion' THEN
    SELECT "pedidoId" INTO v_pedido FROM "Diseno" WHERE id = r->>'disenoId';
    v_tipo := 'DISENO';
  ELSIF TG_TABLE_NAME = 'DisenoTipoProducto' THEN
    SELECT "pedidoId" INTO v_pedido FROM "Diseno" WHERE id = r->>'disenoId';
    v_tipo := 'DISENO';
  ELSIF TG_TABLE_NAME = 'DisenoVersionColor' THEN
    SELECT d."pedidoId" INTO v_pedido
    FROM "DisenoVersion" dv JOIN "Diseno" d ON d.id = dv."disenoId"
    WHERE dv.id = r->>'disenoVersionId';
    v_tipo := 'DISENO';
  ELSIF TG_TABLE_NAME = 'ColorPedido' THEN
    v_pedido := r->>'pedidoId';
    v_tipo := 'DISENO';
  END IF;

  IF v_pedido IS NULL THEN
    RAISE EXCEPTION 'No se pudo resolver el pedido para proteger %', TG_TABLE_NAME;
  END IF;
  -- Todas las mutaciones del pedido toman el mismo candado que cierre/reapertura.
  -- Así una escritura que empezó antes no puede confirmar después de un snapshot.
  PERFORM 1 FROM "Pedido" WHERE id = v_pedido FOR UPDATE;
  IF sipes_pedido_bloquea_edicion(v_pedido) THEN
    RAISE EXCEPTION 'No se permiten cambios desde EN_PRODUCCION ni en estados terminales';
  END IF;
  IF TG_TABLE_NAME = 'Grupo' AND (
    sipes_bloque_cerrado(v_pedido, 'LISTA') OR sipes_bloque_cerrado(v_pedido, 'DISENO')
  ) THEN
    RAISE EXCEPTION 'Grupo protegido por cierre de Diseño o Lista';
  END IF;
  IF sipes_bloque_cerrado(v_pedido, v_tipo) THEN
    RAISE EXCEPTION 'El bloque % está cerrado', v_tipo;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;

CREATE TRIGGER trg_proteger_grupo BEFORE INSERT OR UPDATE OR DELETE ON "Grupo"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_participante BEFORE INSERT OR UPDATE OR DELETE ON "Participante"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_prenda BEFORE INSERT OR UPDATE OR DELETE ON "Prenda"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_excepcion BEFORE INSERT OR UPDATE OR DELETE ON "ExcepcionPrenda"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_personalizacion BEFORE INSERT OR UPDATE OR DELETE ON "Personalizacion"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_diseno BEFORE INSERT OR UPDATE OR DELETE ON "Diseno"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_configuracion_diseno BEFORE INSERT OR UPDATE OR DELETE ON "ConfiguracionDiseno"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_valor_configuracion BEFORE INSERT OR UPDATE OR DELETE ON "ValorConfiguracionDiseno"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_diseno_version BEFORE INSERT OR UPDATE OR DELETE ON "DisenoVersion"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_diseno_producto BEFORE INSERT OR UPDATE OR DELETE ON "DisenoTipoProducto"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_diseno_color BEFORE INSERT OR UPDATE OR DELETE ON "DisenoVersionColor"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_color_pedido BEFORE INSERT OR UPDATE OR DELETE ON "ColorPedido"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();

-- -----------------------------------------------------------------------------
-- VALIDACIÓN DE CIERRES
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION sipes_validar_cierre_bloque()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.estado <> 'CERRADO' OR OLD.estado = 'CERRADO' THEN
    RETURN NEW;
  END IF;

  IF NEW.tipo = 'DISENO' THEN
    IF NOT EXISTS (SELECT 1 FROM "Diseno" WHERE "pedidoId" = NEW."pedidoId" AND activo = TRUE) THEN
      RAISE EXCEPTION 'No se puede cerrar Diseño sin mockups activos';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "Diseno" d
      LEFT JOIN "DisenoVersion" dv ON dv.id = d."versionAprobadaId"
      WHERE d."pedidoId" = NEW."pedidoId" AND d.activo = TRUE
        AND (dv.id IS NULL OR dv.estado <> 'APROBADO')
    ) THEN
      RAISE EXCEPTION 'Todos los mockups activos necesitan una versión visual aprobada';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "Diseno" d
      WHERE d."pedidoId" = NEW."pedidoId" AND d.activo = TRUE
        AND NOT EXISTS (SELECT 1 FROM "DisenoTipoProducto" dtp WHERE dtp."disenoId" = d.id)
    ) THEN
      RAISE EXCEPTION 'Todo mockup activo necesita al menos un producto compatible';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "Diseno" d
      CROSS JOIN "Atributo" a
      LEFT JOIN "ConfiguracionDiseno" cd ON cd."disenoId" = d.id
      LEFT JOIN "ValorConfiguracionDiseno" vcd
        ON vcd."configuracionDisenoId" = cd.id AND vcd."atributoId" = a.id
      WHERE d."pedidoId" = NEW."pedidoId" AND d.activo = TRUE
        AND a.activo = TRUE AND a.obligatorio = TRUE AND vcd.id IS NULL
    ) THEN
      RAISE EXCEPTION 'Faltan atributos obligatorios en la configuración de un mockup';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "Diseno" d
      WHERE d."pedidoId" = NEW."pedidoId" AND d.activo = TRUE
        AND NOT EXISTS (
          SELECT 1 FROM "DisenoVersionColor" dvc
          WHERE dvc."disenoVersionId" = d."versionAprobadaId"
        )
    ) THEN
      RAISE EXCEPTION 'Cada versión aprobada necesita al menos un color antes de cerrar Diseño';
    END IF;
    IF EXISTS (
      SELECT 1
      FROM "Diseno" d
      JOIN "DisenoVersionColor" dvc ON dvc."disenoVersionId" = d."versionAprobadaId"
      WHERE d."pedidoId" = NEW."pedidoId" AND d.activo = TRUE
        AND (dvc."codigoHexCongelado" IS NULL OR dvc."cmykCCongelado" IS NULL
          OR dvc."cmykMCongelado" IS NULL OR dvc."cmykYCongelado" IS NULL
          OR dvc."cmykKCongelado" IS NULL)
    ) THEN
      RAISE EXCEPTION 'Cerrar Diseño exige HEX y CMYK completo en cada color utilizado';
    END IF;
  ELSIF NEW.tipo = 'LISTA' THEN
    IF NOT EXISTS (SELECT 1 FROM "Grupo" WHERE "pedidoId" = NEW."pedidoId") THEN
      RAISE EXCEPTION 'No se puede cerrar Lista sin grupos';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "Participante" p
      JOIN "Grupo" g ON g.id = p."grupoId"
      WHERE g."pedidoId" = NEW."pedidoId"
        AND NOT EXISTS (SELECT 1 FROM "Prenda" pr WHERE pr."participanteId" = p.id)
    ) THEN
      RAISE EXCEPTION 'Todo participante debe tener al menos una prenda';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "Prenda" p JOIN "Grupo" g ON g.id = p."grupoId"
      WHERE g."pedidoId" = NEW."pedidoId"
        AND (p."tallaId" IS NULL OR NULLIF(BTRIM(p.numero), '') IS NULL
          OR NULLIF(BTRIM(p."nombreEnPrenda"), '') IS NULL OR p."disenoId" IS NULL)
    ) THEN
      RAISE EXCEPTION 'Lista contiene prendas incompletas';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "Grupo" g
      WHERE g."pedidoId" = NEW."pedidoId"
        AND g."cantidadContratada" <> (SELECT COUNT(*) FROM "Prenda" p WHERE p."grupoId" = g.id)
        AND NULLIF(BTRIM(g."justificacionDiferenciaCantidad"), '') IS NULL
    ) THEN
      RAISE EXCEPTION 'La diferencia contra cantidad contratada debe corregirse o justificarse';
    END IF;
  END IF;

  IF CURRENT_SETTING('sipes.cierre_bloque_autorizado', TRUE) IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'El cierre debe ejecutarse mediante sipes_cerrar_bloque o el cierre Comercial automático';
  END IF;

  IF NEW."canalCierre" = 'CLIENTE_ENLACE' THEN
    IF NEW.tipo <> 'LISTA' THEN
      RAISE EXCEPTION 'El enlace del cliente solo puede cerrar Lista';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM "EnlaceClientePedido" e
      WHERE e.id = NEW."cerradoPorEnlaceId" AND e."pedidoId" = NEW."pedidoId"
        AND e."revocadoEn" IS NULL AND e."expiraEn" > CURRENT_TIMESTAMP
    ) THEN
      RAISE EXCEPTION 'El enlace no es válido para cerrar Lista';
    END IF;
  ELSIF NEW."canalCierre" = 'RECEPCIONISTA' AND NOT sipes_validar_rol(
    NEW."cerradoPorUsuarioId", ARRAY['RECEPCIONISTA','ADMINISTRADOR']::"RolUsuario"[]
  ) THEN
    RAISE EXCEPTION 'Solo Recepción o Administración pueden cerrar manualmente';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_cierre_bloque
BEFORE UPDATE OF estado ON "BloquePedido"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_cierre_bloque();

CREATE OR REPLACE FUNCTION sipes_revocar_enlace_al_cerrar_lista()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.tipo = 'LISTA' AND NEW.estado = 'CERRADO' AND OLD.estado <> 'CERRADO' THEN
    UPDATE "EnlaceClientePedido"
    SET "revocadoEn" = COALESCE("revocadoEn", CURRENT_TIMESTAMP)
    WHERE "pedidoId" = NEW."pedidoId" AND "revocadoEn" IS NULL;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_revocar_enlace_al_cerrar_lista
AFTER UPDATE OF estado ON "BloquePedido"
FOR EACH ROW EXECUTE FUNCTION sipes_revocar_enlace_al_cerrar_lista();

CREATE OR REPLACE FUNCTION sipes_cerrar_bloque(
  p_pedido_id TEXT,
  p_tipo "TipoBloque",
  p_canal "CanalCierre",
  p_usuario_id TEXT,
  p_enlace_id TEXT,
  p_contenido JSONB,
  p_motivo TEXT DEFAULT NULL
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_bloque_id TEXT;
  v_version_id TEXT;
  v_numero INT;
  v_codigo_pedido TEXT;
  v_cerrado_en TIMESTAMP := CURRENT_TIMESTAMP;
BEGIN
  IF p_tipo NOT IN ('DISENO', 'LISTA') THEN
    RAISE EXCEPTION 'Comercial se cierra únicamente mediante su función automática';
  END IF;
  IF p_contenido IS NULL
    OR p_contenido->>'schemaVersion' <> '1.0'
    OR p_contenido->>'tipoBloque' <> p_tipo::text
    OR p_contenido #>> '{pedido,id}' <> p_pedido_id
    OR jsonb_typeof(p_contenido->'datos') IS DISTINCT FROM 'object'
    OR (p_tipo = 'DISENO' AND jsonb_typeof(p_contenido #> '{datos,disenos}') IS DISTINCT FROM 'array')
    OR (p_tipo = 'LISTA' AND jsonb_typeof(p_contenido #> '{datos,grupos}') IS DISTINCT FROM 'array') THEN
    RAISE EXCEPTION 'El snapshot no cumple el contrato 1.0 o no corresponde al pedido y bloque';
  END IF;

  SELECT codigo INTO v_codigo_pedido FROM "Pedido"
  WHERE id = p_pedido_id FOR UPDATE;
  SELECT id INTO v_bloque_id FROM "BloquePedido"
  WHERE "pedidoId" = p_pedido_id AND tipo = p_tipo FOR UPDATE;
  IF v_bloque_id IS NULL THEN RAISE EXCEPTION 'Bloque inexistente'; END IF;
  IF sipes_bloque_cerrado(p_pedido_id, p_tipo) THEN RAISE EXCEPTION 'El bloque ya está cerrado'; END IF;

  IF p_canal = 'RECEPCIONISTA' THEN
    IF p_usuario_id IS NULL OR p_enlace_id IS NOT NULL THEN
      RAISE EXCEPTION 'El cierre interno exige exclusivamente usuario';
    END IF;
  ELSIF p_canal = 'CLIENTE_ENLACE' THEN
    IF p_tipo <> 'LISTA' OR p_usuario_id IS NOT NULL OR p_enlace_id IS NULL THEN
      RAISE EXCEPTION 'El enlace solo puede cerrar Lista y es actor exclusivo';
    END IF;
  ELSE
    RAISE EXCEPTION 'Diseño y Lista no admiten cierre SISTEMA en este alcance';
  END IF;

  IF p_tipo = 'DISENO' THEN
    IF (SELECT COUNT(*) FROM "Diseno" WHERE "pedidoId" = p_pedido_id AND activo = TRUE)
      <> jsonb_array_length(p_contenido #> '{datos,disenos}')
      OR EXISTS (
        SELECT 1 FROM "Diseno" d
        WHERE d."pedidoId" = p_pedido_id AND d.activo = TRUE
          AND NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements(p_contenido #> '{datos,disenos}') dj
            WHERE dj->>'id' = d.id
              AND dj #>> '{versionAprobada,id}' = d."versionAprobadaId"
              AND jsonb_typeof(dj->'productosPermitidos') = 'array'
              AND jsonb_typeof(dj->'configuracion') = 'array'
              AND jsonb_typeof(dj->'colores') = 'array'
          )
      ) THEN
      RAISE EXCEPTION 'El snapshot de Diseño no cubre exactamente los mockups activos y sus versiones aprobadas';
    END IF;
  ELSE
    IF (SELECT COUNT(*) FROM "Grupo" WHERE "pedidoId" = p_pedido_id)
      <> jsonb_array_length(p_contenido #> '{datos,grupos}')
      OR EXISTS (
        SELECT 1 FROM "Grupo" g
        WHERE g."pedidoId" = p_pedido_id
          AND NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements(p_contenido #> '{datos,grupos}') gj
            WHERE gj->>'id' = g.id AND jsonb_typeof(gj->'participantes') = 'array'
          )
      )
      OR (
        SELECT COALESCE(SUM(jsonb_array_length(gj->'participantes')), 0)
        FROM jsonb_array_elements(p_contenido #> '{datos,grupos}') gj
      ) <> (
        SELECT COUNT(*) FROM "Participante" p JOIN "Grupo" g ON g.id = p."grupoId"
        WHERE g."pedidoId" = p_pedido_id
      )
      OR EXISTS (
        SELECT 1 FROM "Participante" p JOIN "Grupo" g ON g.id = p."grupoId"
        WHERE g."pedidoId" = p_pedido_id
          AND NOT EXISTS (
            SELECT 1
            FROM jsonb_array_elements(p_contenido #> '{datos,grupos}') gj
            CROSS JOIN LATERAL jsonb_array_elements(gj->'participantes') pj
            WHERE gj->>'id' = g.id AND pj->>'id' = p.id
              AND jsonb_typeof(pj->'prendas') = 'array'
          )
      )
      OR (
        SELECT COALESCE(SUM(jsonb_array_length(pj->'prendas')), 0)
        FROM jsonb_array_elements(p_contenido #> '{datos,grupos}') gj
        CROSS JOIN LATERAL jsonb_array_elements(gj->'participantes') pj
      ) <> (
        SELECT COUNT(*) FROM "Prenda" pr JOIN "Grupo" g ON g.id = pr."grupoId"
        WHERE g."pedidoId" = p_pedido_id
      )
      OR EXISTS (
        SELECT 1
        FROM "Prenda" pr JOIN "Grupo" g ON g.id = pr."grupoId"
        WHERE g."pedidoId" = p_pedido_id
          AND NOT EXISTS (
            SELECT 1
            FROM jsonb_array_elements(p_contenido #> '{datos,grupos}') gj
            CROSS JOIN LATERAL jsonb_array_elements(gj->'participantes') pj
            CROSS JOIN LATERAL jsonb_array_elements(pj->'prendas') prj
            WHERE gj->>'id' = g.id AND pj->>'id' = pr."participanteId" AND prj->>'id' = pr.id
          )
      ) THEN
      RAISE EXCEPTION 'El snapshot de Lista no cubre exactamente grupos, participantes y prendas actuales';
    END IF;
  END IF;

  -- La función controla la cabecera para que actor y tiempo coincidan exactamente
  -- con el cierre persistido; el servicio solo aporta los datos ordenados del bloque.
  p_contenido := jsonb_build_object(
    'schemaVersion', '1.0',
    'tipoBloque', p_tipo,
    'pedido', jsonb_build_object('id', p_pedido_id, 'codigo', v_codigo_pedido),
    'cerradoEn', to_char(v_cerrado_en AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'cierre', jsonb_build_object(
      'canal', p_canal,
      'usuarioId', p_usuario_id,
      'enlaceId', p_enlace_id,
      'motivo', NULLIF(BTRIM(p_motivo), '')
    ),
    'datos', p_contenido->'datos'
  );

  SELECT COALESCE(MAX(numero), 0) + 1 INTO v_numero
  FROM "VersionBloque" WHERE "bloqueId" = v_bloque_id;
  v_version_id := REPLACE(gen_random_uuid()::text, '-', '');

  PERFORM SET_CONFIG('sipes.cierre_bloque_autorizado', '1', TRUE);
  IF p_tipo = 'DISENO' THEN
    UPDATE "DisenoVersion" dv
    SET "congeladaEn" = CURRENT_TIMESTAMP
    FROM "Diseno" d
    WHERE d.id = dv."disenoId" AND d."pedidoId" = p_pedido_id
      AND d.activo = TRUE AND d."versionAprobadaId" = dv.id AND dv."congeladaEn" IS NULL;
  END IF;

  UPDATE "BloquePedido"
  SET estado = 'CERRADO', "canalCierre" = p_canal,
      "cerradoPorUsuarioId" = p_usuario_id, "cerradoPorEnlaceId" = p_enlace_id,
      "cerradoEn" = v_cerrado_en
  WHERE id = v_bloque_id;

  INSERT INTO "VersionBloque" (
    id, "bloqueId", numero, contenido, "hashContenido", "canalCierre",
    "cerradoPorUsuarioId", "cerradoPorEnlaceId", "cerradoEn", "motivoCierre"
  ) VALUES (
    v_version_id, v_bloque_id, v_numero, p_contenido,
    ENCODE(DIGEST(p_contenido::text, 'sha256'), 'hex'), p_canal,
    p_usuario_id, p_enlace_id, v_cerrado_en, NULLIF(BTRIM(p_motivo), '')
  );
  RETURN v_version_id;
END;
$$;

-- -----------------------------------------------------------------------------
-- PROFORMAS Y PAGOS
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION sipes_proteger_comercial_cerrado()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  r JSONB;
  v_pedido TEXT;
BEGIN
  r := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  IF TG_TABLE_NAME = 'ProformaItem' THEN
    SELECT "pedidoId" INTO v_pedido FROM "Proforma" WHERE id = r->>'proformaId';
  ELSE
    v_pedido := r->>'pedidoId';
  END IF;
  IF v_pedido IS NULL THEN
    RAISE EXCEPTION 'No se pudo resolver el pedido para proteger %', TG_TABLE_NAME;
  END IF;
  -- Serializa cualquier mutación comercial con el cierre automático.
  PERFORM 1 FROM "Pedido" WHERE id = v_pedido FOR UPDATE;
  IF sipes_bloque_cerrado(v_pedido, 'COMERCIAL') THEN
    RAISE EXCEPTION 'Comercial está cerrado; proformas, ítems, pagos y entrega son inmutables';
  END IF;
  IF TG_TABLE_NAME = 'Proforma' AND TG_OP = 'DELETE' AND r->>'estado' <> 'BORRADOR' THEN
    RAISE EXCEPTION 'Una proforma emitida o histórica no se elimina';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;

CREATE TRIGGER trg_proteger_comercial_proforma
BEFORE INSERT OR UPDATE OR DELETE ON "Proforma"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_comercial_cerrado();
CREATE TRIGGER trg_proteger_comercial_item
BEFORE INSERT OR UPDATE OR DELETE ON "ProformaItem"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_comercial_cerrado();
CREATE TRIGGER trg_proteger_comercial_pago
BEFORE INSERT OR UPDATE OR DELETE ON "Pago"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_comercial_cerrado();
CREATE TRIGGER trg_proteger_comercial_entrega
BEFORE INSERT OR UPDATE OR DELETE ON "DatosEntrega"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_comercial_cerrado();

CREATE OR REPLACE FUNCTION sipes_validar_proforma()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_pagado NUMERIC(10,2);
  v_total_items NUMERIC(10,2);
BEGIN
  IF (SELECT estado FROM "Pedido" WHERE id = NEW."pedidoId") IN ('CANCELADO', 'ENTREGADO') THEN
    RAISE EXCEPTION 'No se admiten proformas en un pedido terminal';
  END IF;

  IF NOT sipes_es_version_vigente_bloque(NEW."pedidoId", 'DISENO', NEW."versionBloqueDisenoId")
    OR NOT sipes_es_version_vigente_bloque(NEW."pedidoId", 'LISTA', NEW."versionBloqueListaId") THEN
    RAISE EXCEPTION 'La proforma debe usar los cierres vigentes de Diseño y Lista';
  END IF;

  IF NEW.estado IN ('GENERADA', 'ENVIADA', 'FIRMADA') THEN
    SELECT COALESCE(SUM(subtotal), 0) INTO v_total_items
    FROM "ProformaItem" WHERE "proformaId" = NEW.id;
    IF v_total_items <> NEW.subtotal THEN
      RAISE EXCEPTION 'El subtotal de la proforma debe coincidir con la suma de sus ítems';
    END IF;
    SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM "Pago" WHERE "pedidoId" = NEW."pedidoId";
    IF NEW.subtotal < v_pagado THEN
      RAISE EXCEPTION 'La proforma no puede activarse por debajo del monto ya pagado';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_proforma
BEFORE INSERT OR UPDATE ON "Proforma"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_proforma();

CREATE OR REPLACE FUNCTION sipes_proteger_items_proforma()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  r JSONB;
  v_estado "EstadoProforma";
BEGIN
  r := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  SELECT estado INTO v_estado FROM "Proforma" WHERE id = r->>'proformaId' FOR UPDATE;
  IF v_estado IS NULL THEN RAISE EXCEPTION 'Proforma inexistente'; END IF;
  IF v_estado <> 'BORRADOR' THEN
    RAISE EXCEPTION 'Los ítems solo se modifican mientras la proforma está en BORRADOR';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;

CREATE TRIGGER trg_proteger_items_proforma
BEFORE INSERT OR UPDATE OR DELETE ON "ProformaItem"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_items_proforma();

CREATE OR REPLACE FUNCTION sipes_validar_pago()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_subtotal NUMERIC(10,2);
  v_pagado NUMERIC(10,2);
  v_original "Pago"%ROWTYPE;
BEGIN
  PERFORM 1 FROM "Pedido" WHERE id = NEW."pedidoId" FOR UPDATE;
  IF (SELECT estado FROM "Pedido" WHERE id = NEW."pedidoId") IN ('CANCELADO', 'ENTREGADO') THEN
    RAISE EXCEPTION 'No se admiten pagos en un pedido terminal';
  END IF;
  IF NOT sipes_validar_rol(NEW."registradoPorId", ARRAY['RECEPCIONISTA','ADMINISTRADOR']::"RolUsuario"[]) THEN
    RAISE EXCEPTION 'Solo Recepción o Administración pueden registrar pagos';
  END IF;

  IF NEW."anulaAPagoId" IS NOT NULL THEN
    SELECT * INTO v_original FROM "Pago" WHERE id = NEW."anulaAPagoId";
    IF NOT FOUND OR v_original."pedidoId" <> NEW."pedidoId" THEN
      RAISE EXCEPTION 'La anulación debe referirse a un pago del mismo pedido';
    END IF;
    IF v_original."anulaAPagoId" IS NOT NULL THEN
      RAISE EXCEPTION 'Una anulación no se puede anular';
    END IF;
    IF EXISTS (SELECT 1 FROM "Pago" WHERE "anulaAPagoId" = v_original.id) THEN
      RAISE EXCEPTION 'El pago ya fue anulado';
    END IF;
    IF NEW.monto <> -v_original.monto OR NEW."proformaId" <> v_original."proformaId" THEN
      RAISE EXCEPTION 'La anulación debe compensar exactamente el pago original';
    END IF;
    RETURN NEW;
  END IF;

  SELECT subtotal INTO v_subtotal FROM "Proforma"
  WHERE id = NEW."proformaId" AND "pedidoId" = NEW."pedidoId" AND estado = 'FIRMADA';
  IF v_subtotal IS NULL THEN
    RAISE EXCEPTION 'El pago requiere una proforma firmada del mismo pedido';
  END IF;

  SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM "Pago" WHERE "pedidoId" = NEW."pedidoId";
  IF v_pagado + NEW.monto > v_subtotal THEN
    RAISE EXCEPTION 'El pago supera el subtotal pendiente';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_pago
BEFORE INSERT ON "Pago"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_pago();

CREATE OR REPLACE FUNCTION sipes_pago_append_only()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'Pago es append-only; no se permite UPDATE ni DELETE';
END;
$$;

CREATE TRIGGER trg_pago_append_only
BEFORE UPDATE OR DELETE ON "Pago"
FOR EACH ROW EXECUTE FUNCTION sipes_pago_append_only();

CREATE OR REPLACE FUNCTION sipes_validar_ciclo_proforma()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_transicion_valida BOOLEAN := FALSE;
BEGIN
  IF NEW.estado = OLD.estado THEN
    IF OLD.estado <> 'BORRADOR' AND NEW IS DISTINCT FROM OLD THEN
      RAISE EXCEPTION 'Una proforma emitida es inmutable';
    END IF;
    RETURN NEW;
  END IF;

  v_transicion_valida := CASE
    WHEN OLD.estado = 'BORRADOR' AND NEW.estado IN ('GENERADA', 'ANULADA') THEN TRUE
    WHEN OLD.estado = 'GENERADA' AND NEW.estado IN ('ENVIADA', 'REEMPLAZADA', 'ANULADA') THEN TRUE
    WHEN OLD.estado = 'ENVIADA' AND NEW.estado IN ('FIRMADA', 'RECHAZADA', 'REEMPLAZADA', 'ANULADA') THEN TRUE
    WHEN OLD.estado = 'FIRMADA' AND NEW.estado IN ('REEMPLAZADA', 'ANULADA') THEN TRUE
    WHEN OLD.estado = 'RECHAZADA' AND NEW.estado IN ('REEMPLAZADA', 'ANULADA') THEN TRUE
    ELSE FALSE
  END;
  IF NOT v_transicion_valida THEN
    RAISE EXCEPTION 'Transición de proforma no permitida: % -> %', OLD.estado, NEW.estado;
  END IF;

  IF OLD.estado <> 'BORRADOR' AND (
    to_jsonb(NEW) - ARRAY['estado','pdfFirmadoUrl','confirmadaPorId','confirmadaEn']
  ) IS DISTINCT FROM (
    to_jsonb(OLD) - ARRAY['estado','pdfFirmadoUrl','confirmadaPorId','confirmadaEn']
  ) THEN
    RAISE EXCEPTION 'Una proforma emitida no admite cambios de contenido';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_ciclo_proforma
BEFORE UPDATE ON "Proforma"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_ciclo_proforma();

-- -----------------------------------------------------------------------------
-- CIERRE COMERCIAL AUTOMÁTICO
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION sipes_intentar_cierre_comercial(p_pedido_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_proforma "Proforma"%ROWTYPE;
  v_entrega "DatosEntrega"%ROWTYPE;
  v_codigo_pedido TEXT;
  v_estado_pedido "EstadoPedido";
  v_bloque_id TEXT;
  v_numero INT;
  v_pagado NUMERIC(10,2);
  v_contenido JSONB;
  v_cerrado_en TIMESTAMP := CURRENT_TIMESTAMP;
BEGIN
  SELECT codigo, estado INTO v_codigo_pedido, v_estado_pedido
  FROM "Pedido" WHERE id = p_pedido_id FOR UPDATE;
  IF v_estado_pedido NOT IN ('EN_PRODUCCION', 'LISTO_PARA_ENTREGA') THEN RETURN; END IF;

  SELECT * INTO v_proforma FROM "Proforma"
  WHERE "pedidoId" = p_pedido_id AND estado = 'FIRMADA';
  IF NOT FOUND THEN RETURN; END IF;

  SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM "Pago" WHERE "pedidoId" = p_pedido_id;
  IF v_pagado <> v_proforma.subtotal THEN RETURN; END IF;

  SELECT * INTO v_entrega FROM "DatosEntrega" WHERE "pedidoId" = p_pedido_id;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT id INTO v_bloque_id FROM "BloquePedido"
  WHERE "pedidoId" = p_pedido_id AND tipo = 'COMERCIAL' FOR UPDATE;
  IF v_bloque_id IS NULL OR EXISTS (
    SELECT 1 FROM "BloquePedido" WHERE id = v_bloque_id AND estado = 'CERRADO'
  ) THEN RETURN; END IF;

  SELECT COALESCE(MAX(numero), 0) + 1 INTO v_numero
  FROM "VersionBloque" WHERE "bloqueId" = v_bloque_id;

  v_contenido := jsonb_build_object(
    'schemaVersion', '1.0',
    'tipoBloque', 'COMERCIAL',
    'pedido', jsonb_build_object('id', p_pedido_id, 'codigo', v_codigo_pedido),
    'cerradoEn', to_char(v_cerrado_en AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'cierre', jsonb_build_object(
      'canal', 'SISTEMA', 'usuarioId', NULL, 'enlaceId', NULL,
      'motivo', 'Saldo del subtotal completado y entrega válida'
    ),
    'datos', jsonb_build_object(
      'proforma', jsonb_build_object(
        'id', v_proforma.id,
        'version', v_proforma.version,
        'estado', v_proforma.estado,
        'versionBloqueDisenoId', v_proforma."versionBloqueDisenoId",
        'versionBloqueListaId', v_proforma."versionBloqueListaId",
        'subtotal', to_char(v_proforma.subtotal, 'FM9999999990.00'),
        'porcentajeAdelanto', to_char(v_proforma."porcentajeAdelanto", 'FM990.00'),
        'montoAdelantoRequerido', to_char(v_proforma."montoAdelantoRequerido", 'FM9999999990.00'),
        'pdfGeneradoUrl', v_proforma."pdfGeneradoUrl",
        'pdfFirmadoUrl', v_proforma."pdfFirmadoUrl",
        'confirmadaEn', v_proforma."confirmadaEn",
        'items', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'id', i.id, 'tipo', i.tipo, 'descripcion', i."descripcionCongelada",
            'cantidad', i.cantidad,
            'precioUnitario', to_char(i."precioUnitario", 'FM9999999990.00'),
            'subtotal', to_char(i.subtotal, 'FM9999999990.00'),
            'tarifaId', i."tarifaId",
            'valorTarifaCongelado', CASE WHEN i."valorTarifaCongelado" IS NULL THEN NULL
              ELSE to_char(i."valorTarifaCongelado", 'FM9999999990.00') END
          ) ORDER BY i.orden, i.id)
          FROM "ProformaItem" i WHERE i."proformaId" = v_proforma.id
        ), '[]'::jsonb)
      ),
      'pagos', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id', p.id, 'proformaOrigenId', p."proformaId",
          'monto', to_char(p.monto, 'FM9999999990.00'), 'medio', p.medio,
          'numeroOperacion', p."numeroOperacion", 'comprobanteUrl', p."comprobanteUrl",
          'fechaPago', p."fechaPago",
          'anulaAPagoId', p."anulaAPagoId", 'motivoAnulacion', p."motivoAnulacion"
        ) ORDER BY p."fechaPago", p.id)
        FROM "Pago" p WHERE p."pedidoId" = p_pedido_id
      ), '[]'::jsonb),
      'totales', jsonb_build_object(
        'subtotal', to_char(v_proforma.subtotal, 'FM9999999990.00'),
        'pagado', to_char(v_pagado, 'FM9999999990.00'),
        'saldo', '0.00'
      ),
      'entrega', jsonb_build_object(
        'modalidad', v_entrega.modalidad, 'nombreCompleto', v_entrega."nombreCompleto",
        'dni', v_entrega.dni, 'celular', v_entrega.celular, 'ciudad', v_entrega.ciudad,
        'agencia', v_entrega.agencia, 'direccion', v_entrega.direccion, 'referencia', v_entrega.referencia,
        'correo', v_entrega.correo, 'codigoRecojo', v_entrega."codigoRecojo"
      )
    )
  );

  PERFORM SET_CONFIG('sipes.cierre_bloque_autorizado', '1', TRUE);
  UPDATE "BloquePedido"
  SET estado = 'CERRADO', "canalCierre" = 'SISTEMA', "cerradoEn" = v_cerrado_en,
      "cerradoPorUsuarioId" = NULL, "cerradoPorEnlaceId" = NULL
  WHERE id = v_bloque_id;

  INSERT INTO "VersionBloque" (
    id, "bloqueId", numero, contenido, "hashContenido", "canalCierre", "cerradoEn"
  ) VALUES (
    REPLACE(gen_random_uuid()::text, '-', ''), v_bloque_id, v_numero, v_contenido,
    ENCODE(DIGEST(v_contenido::text, 'sha256'), 'hex'), 'SISTEMA', v_cerrado_en
  );
END;
$$;

CREATE OR REPLACE FUNCTION sipes_disparar_cierre_comercial()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_pedido_id TEXT;
BEGIN
  IF TG_TABLE_NAME = 'Pedido' THEN
    v_pedido_id := NEW.id;
  ELSE
    v_pedido_id := NEW."pedidoId";
  END IF;
  PERFORM sipes_intentar_cierre_comercial(v_pedido_id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_cierre_comercial_por_pago
AFTER INSERT ON "Pago"
FOR EACH ROW EXECUTE FUNCTION sipes_disparar_cierre_comercial();
CREATE TRIGGER trg_cierre_comercial_por_entrega
AFTER INSERT OR UPDATE ON "DatosEntrega"
FOR EACH ROW EXECUTE FUNCTION sipes_disparar_cierre_comercial();
CREATE TRIGGER trg_cierre_comercial_por_proforma
AFTER INSERT OR UPDATE OF estado ON "Proforma"
FOR EACH ROW EXECUTE FUNCTION sipes_disparar_cierre_comercial();
CREATE TRIGGER trg_cierre_comercial_por_estado_pedido
AFTER UPDATE OF estado ON "Pedido"
FOR EACH ROW EXECUTE FUNCTION sipes_disparar_cierre_comercial();

-- -----------------------------------------------------------------------------
-- ESTADOS, CANCELACIÓN, REAPERTURA Y PRODUCCIÓN
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION sipes_validar_transicion_pedido()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_permitida BOOLEAN := FALSE;
  v_pagado NUMERIC(10,2);
  v_adelanto NUMERIC(10,2);
BEGIN
  IF NEW.estado = OLD.estado THEN
    IF OLD.estado IN ('CANCELADO', 'ENTREGADO') THEN
      RAISE EXCEPTION 'Un pedido terminal es inmutable';
    END IF;
    RETURN NEW;
  END IF;

  v_permitida := CASE
    WHEN OLD.estado = 'BORRADOR' AND NEW.estado IN ('EN_CONFIGURACION', 'CANCELADO') THEN TRUE
    WHEN OLD.estado = 'EN_CONFIGURACION' AND NEW.estado IN ('EN_RECOLECCION', 'CANCELADO') THEN TRUE
    WHEN OLD.estado = 'EN_RECOLECCION' AND NEW.estado IN ('EN_REVISION', 'CANCELADO') THEN TRUE
    WHEN OLD.estado = 'EN_REVISION' AND NEW.estado IN ('EN_DISENO', 'EN_RECOLECCION', 'CANCELADO') THEN TRUE
    WHEN OLD.estado = 'EN_DISENO' AND NEW.estado = 'COLA_PRODUCCION' THEN TRUE
    WHEN OLD.estado = 'COLA_PRODUCCION' AND NEW.estado IN ('EN_PRODUCCION', 'EN_DISENO') THEN TRUE
    WHEN OLD.estado = 'EN_PRODUCCION' AND NEW.estado = 'LISTO_PARA_ENTREGA' THEN TRUE
    WHEN OLD.estado = 'LISTO_PARA_ENTREGA' AND NEW.estado = 'ENTREGADO' THEN TRUE
    ELSE FALSE
  END;
  IF NOT v_permitida THEN RAISE EXCEPTION 'Transición de pedido no permitida: % -> %', OLD.estado, NEW.estado; END IF;

  IF NEW.estado = 'CANCELADO' AND CURRENT_SETTING('sipes.cancelacion_autorizada', TRUE) IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'La cancelación debe ejecutarse mediante sipes_cancelar_pedido';
  END IF;
  IF OLD.estado = 'EN_REVISION' AND NEW.estado = 'EN_RECOLECCION'
    AND CURRENT_SETTING('sipes.reapertura_autorizada', TRUE) IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'El retroceso requiere una reapertura autorizada';
  END IF;
  IF OLD.estado = 'COLA_PRODUCCION' AND NEW.estado = 'EN_DISENO'
    AND CURRENT_SETTING('sipes.reapertura_autorizada', TRUE) IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'El retroceso requiere una reapertura autorizada';
  END IF;

  IF NEW.estado = 'EN_REVISION' AND (
    NOT sipes_bloque_cerrado(NEW.id, 'DISENO') OR NOT sipes_bloque_cerrado(NEW.id, 'LISTA')
  ) THEN RAISE EXCEPTION 'EN_REVISION exige Diseño y Lista cerrados'; END IF;

  IF NEW.estado = 'EN_DISENO' AND OLD.estado = 'EN_REVISION' THEN
    SELECT "montoAdelantoRequerido" INTO v_adelanto FROM "Proforma" pf
    WHERE pf."pedidoId" = NEW.id AND pf.estado = 'FIRMADA'
      AND sipes_es_version_vigente_bloque(NEW.id, 'DISENO', pf."versionBloqueDisenoId")
      AND sipes_es_version_vigente_bloque(NEW.id, 'LISTA', pf."versionBloqueListaId");
    SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM "Pago" WHERE "pedidoId" = NEW.id;
    IF v_adelanto IS NULL OR v_pagado < v_adelanto THEN
      RAISE EXCEPTION 'EN_DISENO exige proforma firmada y adelanto completo';
    END IF;
  END IF;
  IF NEW.estado = 'COLA_PRODUCCION' THEN
    IF NOT EXISTS (
      SELECT 1 FROM "PreparacionProduccion" pp
      WHERE pp."pedidoId" = NEW.id AND pp.estado = 'APROBADA'
        AND sipes_es_version_vigente_bloque(NEW.id, 'DISENO', pp."versionBloqueDisenoId")
        AND sipes_es_version_vigente_bloque(NEW.id, 'LISTA', pp."versionBloqueListaId")
    ) THEN RAISE EXCEPTION 'COLA_PRODUCCION exige preparación aprobada sobre cierres vigentes'; END IF;
    SELECT "montoAdelantoRequerido" INTO v_adelanto FROM "Proforma" pf
    WHERE pf."pedidoId" = NEW.id AND pf.estado = 'FIRMADA'
      AND sipes_es_version_vigente_bloque(NEW.id, 'DISENO', pf."versionBloqueDisenoId")
      AND sipes_es_version_vigente_bloque(NEW.id, 'LISTA', pf."versionBloqueListaId");
    SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM "Pago" WHERE "pedidoId" = NEW.id;
    IF v_adelanto IS NULL OR v_pagado < v_adelanto THEN
      RAISE EXCEPTION 'COLA_PRODUCCION exige proforma vigente firmada y adelanto completo';
    END IF;
  END IF;
  IF NEW.estado = 'EN_PRODUCCION' AND NOT EXISTS (
    SELECT 1 FROM "ControlProduccion" WHERE "pedidoId" = NEW.id AND "iniciadoEn" IS NOT NULL
  ) THEN RAISE EXCEPTION 'EN_PRODUCCION exige registrar el inicio'; END IF;
  IF NEW.estado = 'LISTO_PARA_ENTREGA' AND NOT EXISTS (
    SELECT 1 FROM "ControlProduccion" WHERE "pedidoId" = NEW.id AND "finalizadoEn" IS NOT NULL
  ) THEN RAISE EXCEPTION 'LISTO_PARA_ENTREGA exige registrar la finalización'; END IF;
  IF NEW.estado = 'ENTREGADO' THEN
    IF NOT sipes_bloque_cerrado(NEW.id, 'COMERCIAL') THEN RAISE EXCEPTION 'ENTREGADO exige Comercial cerrado'; END IF;
    IF NOT sipes_validar_rol(NEW."entregadoPorId", ARRAY['DESPACHO']::"RolUsuario"[]) THEN
      RAISE EXCEPTION 'Solo DESPACHO puede marcar ENTREGADO';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_transicion_pedido
BEFORE UPDATE ON "Pedido"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_transicion_pedido();

CREATE OR REPLACE FUNCTION sipes_cancelar_pedido(p_pedido_id TEXT, p_usuario_id TEXT, p_motivo TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_estado "EstadoPedido";
BEGIN
  IF NOT sipes_validar_rol(p_usuario_id, ARRAY['RECEPCIONISTA','ADMINISTRADOR']::"RolUsuario"[]) THEN
    RAISE EXCEPTION 'Usuario no autorizado para cancelar';
  END IF;
  IF NULLIF(BTRIM(p_motivo), '') IS NULL THEN RAISE EXCEPTION 'El motivo es obligatorio'; END IF;

  SELECT estado INTO v_estado FROM "Pedido" WHERE id = p_pedido_id FOR UPDATE;
  IF v_estado NOT IN ('BORRADOR', 'EN_CONFIGURACION', 'EN_RECOLECCION', 'EN_REVISION') THEN
    RAISE EXCEPTION 'El pedido ya no puede cancelarse desde %', v_estado;
  END IF;

  PERFORM SET_CONFIG('sipes.cancelacion_autorizada', '1', TRUE);
  UPDATE "Pedido" SET estado = 'CANCELADO', "canceladoPorId" = p_usuario_id,
    "canceladoEn" = CURRENT_TIMESTAMP, "motivoCancelacion" = BTRIM(p_motivo)
  WHERE id = p_pedido_id;
  UPDATE "EnlaceClientePedido" SET "revocadoEn" = COALESCE("revocadoEn", CURRENT_TIMESTAMP)
  WHERE "pedidoId" = p_pedido_id AND "revocadoEn" IS NULL;
  INSERT INTO "RegistroCambio" (
    id, "pedidoId", entidad, "entidadId", campo, "valorAnterior", "valorNuevo",
    motivo, origen, "autorUsuarioId", "creadoEn"
  ) VALUES (
    REPLACE(gen_random_uuid()::text, '-', ''), p_pedido_id, 'Pedido', p_pedido_id, 'estado',
    to_jsonb(v_estado::text), to_jsonb('CANCELADO'::text), BTRIM(p_motivo),
    'USUARIO', p_usuario_id, CURRENT_TIMESTAMP
  );
END;
$$;

CREATE OR REPLACE FUNCTION sipes_reabrir_bloque(
  p_pedido_id TEXT, p_tipo "TipoBloque", p_usuario_id TEXT, p_motivo TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_estado "EstadoPedido";
BEGIN
  IF p_tipo NOT IN ('DISENO', 'LISTA') THEN RAISE EXCEPTION 'Comercial no admite reapertura ordinaria'; END IF;
  IF NOT sipes_validar_rol(p_usuario_id, ARRAY['RECEPCIONISTA','ADMINISTRADOR']::"RolUsuario"[]) THEN
    RAISE EXCEPTION 'Usuario no autorizado para reabrir';
  END IF;
  IF NULLIF(BTRIM(p_motivo), '') IS NULL THEN RAISE EXCEPTION 'El motivo es obligatorio'; END IF;

  SELECT estado INTO v_estado FROM "Pedido" WHERE id = p_pedido_id FOR UPDATE;
  IF v_estado IN ('EN_PRODUCCION', 'LISTO_PARA_ENTREGA', 'ENTREGADO', 'CANCELADO') THEN
    RAISE EXCEPTION 'No se admiten reaperturas desde %', v_estado;
  END IF;
  IF NOT sipes_bloque_cerrado(p_pedido_id, p_tipo) THEN RAISE EXCEPTION 'El bloque no está cerrado'; END IF;

  UPDATE "Proforma" SET estado = 'ANULADA'
  WHERE "pedidoId" = p_pedido_id AND estado = 'BORRADOR';
  UPDATE "Proforma" SET estado = 'REEMPLAZADA'
  WHERE "pedidoId" = p_pedido_id AND estado IN ('GENERADA', 'ENVIADA', 'FIRMADA');

  UPDATE "BloquePedido" SET estado = 'ABIERTO', "canalCierre" = NULL,
    "cerradoPorUsuarioId" = NULL, "cerradoPorEnlaceId" = NULL, "cerradoEn" = NULL,
    "reabiertoPorId" = p_usuario_id, "reabiertoEn" = CURRENT_TIMESTAMP,
    "motivoReapertura" = BTRIM(p_motivo)
  WHERE "pedidoId" = p_pedido_id AND tipo = p_tipo;

  PERFORM SET_CONFIG('sipes.reapertura_autorizada', '1', TRUE);

  UPDATE "PreparacionProduccion" SET estado = 'INVALIDADA'
  WHERE "pedidoId" = p_pedido_id AND estado = 'APROBADA';

  IF v_estado = 'EN_REVISION' THEN
    UPDATE "Pedido" SET estado = 'EN_RECOLECCION' WHERE id = p_pedido_id;
  ELSIF v_estado = 'COLA_PRODUCCION' THEN
    UPDATE "Pedido" SET estado = 'EN_DISENO' WHERE id = p_pedido_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION sipes_validar_preparacion_produccion()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_estado "EstadoPedido";
  v_pagado NUMERIC(10,2);
  v_adelanto NUMERIC(10,2);
  v_transicion_valida BOOLEAN := FALSE;
BEGIN
  SELECT estado INTO v_estado FROM "Pedido" WHERE id = NEW."pedidoId";

  IF TG_OP = 'UPDATE' AND NEW.estado = 'INVALIDADA'
    AND CURRENT_SETTING('sipes.reapertura_autorizada', TRUE) = '1' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' AND v_estado <> 'EN_DISENO' THEN
    RAISE EXCEPTION 'La preparación solo se crea durante EN_DISENO';
  END IF;
  IF TG_OP = 'INSERT' AND NEW.estado <> 'BORRADOR' THEN
    RAISE EXCEPTION 'La preparación debe crearse en BORRADOR';
  END IF;
  IF v_estado IN ('EN_PRODUCCION', 'LISTO_PARA_ENTREGA', 'ENTREGADO', 'CANCELADO') THEN
    RAISE EXCEPTION 'La preparación no se modifica desde Producción ni en estados terminales';
  END IF;
  IF v_estado = 'COLA_PRODUCCION'
    AND NOT (TG_OP = 'UPDATE' AND NEW.estado = 'INVALIDADA'
      AND CURRENT_SETTING('sipes.reapertura_autorizada', TRUE) = '1') THEN
    RAISE EXCEPTION 'Para corregir una preparación debe volver el pedido a EN_DISENO';
  END IF;

  IF NOT sipes_es_version_vigente_bloque(NEW."pedidoId", 'DISENO', NEW."versionBloqueDisenoId")
    OR NOT sipes_es_version_vigente_bloque(NEW."pedidoId", 'LISTA', NEW."versionBloqueListaId") THEN
    RAISE EXCEPTION 'La preparación debe consumir los cierres vigentes de Diseño y Lista';
  END IF;

  SELECT "montoAdelantoRequerido" INTO v_adelanto FROM "Proforma"
  WHERE "pedidoId" = NEW."pedidoId" AND estado = 'FIRMADA'
    AND "versionBloqueDisenoId" = NEW."versionBloqueDisenoId"
    AND "versionBloqueListaId" = NEW."versionBloqueListaId";
  SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM "Pago" WHERE "pedidoId" = NEW."pedidoId";
  IF v_adelanto IS NULL OR v_pagado < v_adelanto THEN
    RAISE EXCEPTION 'La preparación exige proforma vigente firmada y adelanto completo';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW."pedidoId" IS DISTINCT FROM OLD."pedidoId"
      OR NEW.numero IS DISTINCT FROM OLD.numero
      OR NEW."versionBloqueDisenoId" IS DISTINCT FROM OLD."versionBloqueDisenoId"
      OR NEW."versionBloqueListaId" IS DISTINCT FROM OLD."versionBloqueListaId"
      OR NEW."creadoPorId" IS DISTINCT FROM OLD."creadoPorId" THEN
      RAISE EXCEPTION 'La identidad y fuentes de una preparación son inmutables';
    END IF;
    IF NEW.estado <> OLD.estado THEN
      v_transicion_valida := CASE
        WHEN OLD.estado = 'BORRADOR' AND NEW.estado = 'PARA_REVISION' THEN TRUE
        WHEN OLD.estado = 'PARA_REVISION' AND NEW.estado IN ('OBSERVADA', 'APROBADA') THEN TRUE
        WHEN OLD.estado = 'OBSERVADA' AND NEW.estado = 'PARA_REVISION' THEN TRUE
        ELSE FALSE
      END;
      IF NOT v_transicion_valida THEN
        RAISE EXCEPTION 'Transición de preparación no permitida: % -> %', OLD.estado, NEW.estado;
      END IF;
    END IF;
  END IF;

  IF NOT sipes_validar_rol(NEW."creadoPorId", ARRAY['DISENO','ADMINISTRADOR']::"RolUsuario"[]) THEN
    RAISE EXCEPTION 'Solo Diseño o Administración pueden crear una preparación';
  END IF;
  IF NEW.estado = 'PARA_REVISION' AND NOT sipes_validar_rol(
    NEW."enviadoPorId", ARRAY['DISENO','ADMINISTRADOR']::"RolUsuario"[]
  ) THEN
    RAISE EXCEPTION 'El envío a revisión requiere un actor de Diseño';
  END IF;
  IF NEW.estado IN ('OBSERVADA', 'APROBADA') AND NOT sipes_validar_rol(
    NEW."revisadoPorId", ARRAY['RECEPCIONISTA','ADMINISTRADOR']::"RolUsuario"[]
  ) THEN
    RAISE EXCEPTION 'La revisión de la preparación corresponde a Recepción';
  END IF;
  IF NEW.estado = 'APROBADA' THEN
    IF NOT EXISTS (
      SELECT 1 FROM "PreparacionProduccionDetalle"
      WHERE "preparacionProduccionId" = NEW.id
    ) THEN
      RAISE EXCEPTION 'La preparación aprobada necesita al menos un detalle por diseño';
    END IF;
    IF EXISTS (
      SELECT DISTINCT p."disenoId"
      FROM "Prenda" p JOIN "Grupo" g ON g.id = p."grupoId"
      WHERE g."pedidoId" = NEW."pedidoId" AND p."disenoId" IS NOT NULL
      EXCEPT
      SELECT d."disenoId" FROM "PreparacionProduccionDetalle" d
      WHERE d."preparacionProduccionId" = NEW.id
    ) THEN
      RAISE EXCEPTION 'Falta detalle técnico para un diseño usado por las prendas';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_preparacion_produccion
BEFORE INSERT OR UPDATE ON "PreparacionProduccion"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_preparacion_produccion();

CREATE OR REPLACE FUNCTION sipes_validar_preparacion_detalle()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  r JSONB;
  v_preparacion_id TEXT;
  v_pedido_id TEXT;
  v_estado_preparacion "EstadoPreparacionProduccion";
  v_estado_pedido "EstadoPedido";
BEGIN
  r := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  v_preparacion_id := r->>'preparacionProduccionId';
  SELECT pp."pedidoId", pp.estado, p.estado
  INTO v_pedido_id, v_estado_preparacion, v_estado_pedido
  FROM "PreparacionProduccion" pp JOIN "Pedido" p ON p.id = pp."pedidoId"
  WHERE pp.id = v_preparacion_id FOR UPDATE OF pp;

  IF v_estado_pedido <> 'EN_DISENO' OR v_estado_preparacion NOT IN ('BORRADOR', 'OBSERVADA') THEN
    RAISE EXCEPTION 'Los detalles solo se editan en EN_DISENO y con preparación BORRADOR u OBSERVADA';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM "Diseno" d WHERE d.id = r->>'disenoId' AND d."pedidoId" = v_pedido_id
  ) THEN
    RAISE EXCEPTION 'El diseño del detalle no pertenece al pedido';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM "Prenda" p JOIN "Grupo" g ON g.id = p."grupoId"
    WHERE g."pedidoId" = v_pedido_id AND p."disenoId" = r->>'disenoId'
  ) THEN
    RAISE EXCEPTION 'El detalle debe corresponder a un diseño usado por al menos una prenda';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM "ConfiguracionDiseno" cd
    JOIN "ValorConfiguracionDiseno" vcd ON vcd."configuracionDisenoId" = cd.id
    JOIN "Atributo" a ON a.id = vcd."atributoId" AND UPPER(a.codigo) = 'TELA'
    WHERE cd."disenoId" = r->>'disenoId' AND vcd."valorAtributoId" = r->>'telaValorId'
  ) THEN
    RAISE EXCEPTION 'La tela del detalle debe ser la configurada para ese diseño';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;

CREATE TRIGGER trg_validar_preparacion_detalle
BEFORE INSERT OR UPDATE OR DELETE ON "PreparacionProduccionDetalle"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_preparacion_detalle();

CREATE OR REPLACE FUNCTION sipes_validar_control_produccion()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_estado "EstadoPedido";
BEGIN
  SELECT estado INTO v_estado FROM "Pedido" WHERE id = NEW."pedidoId";
  IF NEW."iniciadoEn" IS NOT NULL
    AND (TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND OLD."iniciadoEn" IS NULL)) THEN
    IF v_estado <> 'COLA_PRODUCCION' OR NOT sipes_validar_rol(
      NEW."iniciadoPorId", ARRAY['OPERARIO_PRODUCCION']::"RolUsuario"[]
    ) THEN RAISE EXCEPTION 'Inicio inválido de Producción'; END IF;
  END IF;
  IF NEW."finalizadoEn" IS NOT NULL
    AND (TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND OLD."finalizadoEn" IS NULL)) THEN
    IF v_estado <> 'EN_PRODUCCION' OR NOT sipes_validar_rol(
      NEW."finalizadoPorId", ARRAY['OPERARIO_PRODUCCION']::"RolUsuario"[]
    ) THEN RAISE EXCEPTION 'Finalización inválida de Producción'; END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_control_produccion
BEFORE INSERT OR UPDATE ON "ControlProduccion"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_control_produccion();

-- -----------------------------------------------------------------------------
-- NESTING Y TRAZABILIDAD
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION sipes_validar_nesting_parte()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_pedido_preparacion TEXT;
  v_tela_preparacion TEXT;
  v_tela_nesting TEXT;
  v_ancho_nesting INT;
BEGIN
  SELECT pp."pedidoId", ppd."telaValorId" INTO v_pedido_preparacion, v_tela_preparacion
  FROM "PreparacionProduccionDetalle" ppd
  JOIN "PreparacionProduccion" pp ON pp.id = ppd."preparacionProduccionId"
  WHERE ppd.id = NEW."preparacionProduccionDetalleId" AND pp.estado = 'APROBADA';
  SELECT "telaId", "anchoImpresionCm" INTO v_tela_nesting, v_ancho_nesting
  FROM "Nesting" WHERE id = NEW."nestingId";

  IF v_pedido_preparacion IS NULL OR v_pedido_preparacion <> NEW."pedidoId" THEN
    RAISE EXCEPTION 'La parte debe usar un detalle de la preparación aprobada del mismo pedido';
  END IF;
  IF v_tela_preparacion IS DISTINCT FROM v_tela_nesting THEN
    RAISE EXCEPTION 'La tela de la preparación y del nesting no coincide';
  END IF;
  IF NEW."anchoCm" > v_ancho_nesting THEN
    RAISE EXCEPTION 'La parte excede el ancho del nesting';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_nesting_parte
BEFORE INSERT OR UPDATE ON "NestingParte"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_nesting_parte();

-- -----------------------------------------------------------------------------
-- HISTÓRICOS APPEND-ONLY Y PERMISOS
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION sipes_rechazar_mutacion_historica()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION '% es histórico y append-only', TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER trg_version_bloque_append_only BEFORE UPDATE OR DELETE ON "VersionBloque"
FOR EACH ROW EXECUTE FUNCTION sipes_rechazar_mutacion_historica();
CREATE TRIGGER trg_registro_cambio_append_only BEFORE UPDATE OR DELETE ON "RegistroCambio"
FOR EACH ROW EXECUTE FUNCTION sipes_rechazar_mutacion_historica();
CREATE TRIGGER trg_documento_fuente_append_only BEFORE UPDATE OR DELETE ON "DocumentoFuentePedido"
FOR EACH ROW EXECUTE FUNCTION sipes_rechazar_mutacion_historica();

-- Añadido 2026-10-19: AcuseVersionBloque es append-only igual que el resto
-- del historial de cierres (R-H20). SolicitudCambio NO es append-only en el
-- mismo sentido (admite la transición ABIERTA -> ATENDIDA, R-M02); solo se
-- protege contra DELETE y contra editar una solicitud ya ATENDIDA (R-M03).
CREATE TRIGGER trg_acuse_version_bloque_append_only BEFORE UPDATE OR DELETE ON "AcuseVersionBloque"
FOR EACH ROW EXECUTE FUNCTION sipes_rechazar_mutacion_historica();

CREATE OR REPLACE FUNCTION sipes_proteger_solicitud_cambio()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'SolicitudCambio no se elimina; márquela ATENDIDA';
  END IF;
  IF OLD.estado = 'ATENDIDA' AND NEW IS DISTINCT FROM OLD THEN
    RAISE EXCEPTION 'Una solicitud ya ATENDIDA es inmutable';
  END IF;
  IF NEW.estado = 'ATENDIDA' AND (NEW."atendidoPorId" IS NULL OR NEW."atendidoEn" IS NULL) THEN
    RAISE EXCEPTION 'Marcar ATENDIDA exige atendidoPorId y atendidoEn';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_proteger_solicitud_cambio BEFORE UPDATE OR DELETE ON "SolicitudCambio"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_solicitud_cambio();

REVOKE INSERT, UPDATE, DELETE ON "VersionBloque" FROM PUBLIC;
REVOKE UPDATE, DELETE ON "RegistroCambio" FROM PUBLIC;
REVOKE UPDATE, DELETE ON "Pago" FROM PUBLIC;
REVOKE UPDATE, DELETE ON "DocumentoFuentePedido" FROM PUBLIC;
REVOKE UPDATE, DELETE ON "AcuseVersionBloque" FROM PUBLIC;
REVOKE DELETE ON "SolicitudCambio" FROM PUBLIC;

-- Las funciones con privilegios del propietario no deben quedar ejecutables
-- por cualquier rol. El GRANT al rol no propietario de la aplicación se
-- definirá tras comprobar su identidad y permisos en el proyecto nuevo.
REVOKE EXECUTE ON FUNCTION sipes_cerrar_bloque(TEXT, "TipoBloque", "CanalCierre", TEXT, TEXT, JSONB, TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION sipes_intentar_cierre_comercial(TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION sipes_cancelar_pedido(TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION sipes_reabrir_bloque(TEXT, "TipoBloque", TEXT, TEXT) FROM PUBLIC;

-- INICIO objetos añadidos por migraciones posteriores (7, 14 y 16)
-- Estos objetos nacieron en migraciones posteriores a la instalación inicial y se copian aquí
-- textualmente para que este archivo siga siendo el estado vigente. Los GRANT que esas
-- migraciones conceden a sipes_app no se declaran aquí.

-- 20261021000000 (BK1): los tres bloques de cada pedido se crean al insertarlo.
CREATE OR REPLACE FUNCTION sipes_crear_bloques_pedido()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO "BloquePedido" (id, "pedidoId", tipo) VALUES
    (REPLACE(gen_random_uuid()::text, '-', ''), NEW.id, 'DISENO'),
    (REPLACE(gen_random_uuid()::text, '-', ''), NEW.id, 'LISTA'),
    (REPLACE(gen_random_uuid()::text, '-', ''), NEW.id, 'COMERCIAL');
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_crear_bloques_pedido
AFTER INSERT ON "Pedido"
FOR EACH ROW EXECUTE FUNCTION sipes_crear_bloques_pedido();

REVOKE EXECUTE ON FUNCTION sipes_crear_bloques_pedido() FROM PUBLIC;

-- 20261021000000 (BK1): avance de estado con validación de rol (R-A06, R-B02 a R-B05).
CREATE OR REPLACE FUNCTION sipes_avanzar_estado_pedido(
  p_pedido_id TEXT,
  p_nuevo_estado "EstadoPedido",
  p_usuario_id TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_estado "EstadoPedido";
  v_roles "RolUsuario"[];
BEGIN
  v_roles := CASE
    WHEN p_nuevo_estado IN ('EN_CONFIGURACION', 'EN_RECOLECCION', 'EN_REVISION', 'EN_DISENO')
      THEN ARRAY['RECEPCIONISTA', 'ADMINISTRADOR']::"RolUsuario"[]
    WHEN p_nuevo_estado = 'COLA_PRODUCCION'
      THEN ARRAY['DISENO', 'ADMINISTRADOR']::"RolUsuario"[]
    WHEN p_nuevo_estado IN ('EN_PRODUCCION', 'LISTO_PARA_ENTREGA')
      THEN ARRAY['OPERARIO_PRODUCCION', 'ADMINISTRADOR']::"RolUsuario"[]
    WHEN p_nuevo_estado = 'ENTREGADO'
      THEN ARRAY['DESPACHO']::"RolUsuario"[]
    ELSE NULL
  END;

  IF v_roles IS NULL THEN
    RAISE EXCEPTION 'El estado % no se alcanza mediante esta operación', p_nuevo_estado;
  END IF;
  IF NOT sipes_validar_rol(p_usuario_id, v_roles) THEN
    RAISE EXCEPTION 'Usuario no autorizado para pasar el pedido a %', p_nuevo_estado;
  END IF;

  SELECT estado INTO v_estado FROM "Pedido" WHERE id = p_pedido_id FOR UPDATE;
  IF v_estado IS NULL THEN
    RAISE EXCEPTION 'Pedido inexistente';
  END IF;

  IF p_nuevo_estado = 'ENTREGADO' THEN
    UPDATE "Pedido"
    SET estado = p_nuevo_estado, "entregadoPorId" = p_usuario_id,
        "entregadoEn" = CURRENT_TIMESTAMP, "actualizadoEn" = CURRENT_TIMESTAMP
    WHERE id = p_pedido_id;
  ELSE
    UPDATE "Pedido"
    SET estado = p_nuevo_estado, "actualizadoEn" = CURRENT_TIMESTAMP
    WHERE id = p_pedido_id;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION sipes_avanzar_estado_pedido(TEXT, "EstadoPedido", TEXT) FROM PUBLIC;

-- 20261026000000: ficha del pedido y diseñadores (R-A13, R-A14).
ALTER TABLE "Pedido"
  ADD CONSTRAINT pedido_codigo_legado_no_vacio CHECK ("codigoLegado" IS NULL OR BTRIM("codigoLegado") <> ''),
  ADD CONSTRAINT pedido_disenadores_coherentes CHECK (
    "coDisenadorId" IS NULL
    OR ("disenadorId" IS NOT NULL AND "disenadorId" <> "coDisenadorId")
  );

CREATE OR REPLACE FUNCTION sipes_validar_disenadores_pedido()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW."disenadorId" IS NOT NULL
    AND NEW."disenadorId" IS DISTINCT FROM (CASE WHEN TG_OP = 'UPDATE' THEN OLD."disenadorId" END)
    AND NOT sipes_validar_rol(NEW."disenadorId", ARRAY['DISENO']::"RolUsuario"[]) THEN
    RAISE EXCEPTION 'El diseñador del pedido debe ser un usuario DISENO activo';
  END IF;
  IF NEW."coDisenadorId" IS NOT NULL
    AND NEW."coDisenadorId" IS DISTINCT FROM (CASE WHEN TG_OP = 'UPDATE' THEN OLD."coDisenadorId" END)
    AND NOT sipes_validar_rol(NEW."coDisenadorId", ARRAY['DISENO']::"RolUsuario"[]) THEN
    RAISE EXCEPTION 'El diseñador de apoyo del pedido debe ser un usuario DISENO activo';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_disenadores_pedido
BEFORE INSERT OR UPDATE OF "disenadorId", "coDisenadorId" ON "Pedido"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_disenadores_pedido();

-- 20261028000000: es una función de trigger y no debe poder invocarse directamente (R-L08, R-L09).
REVOKE EXECUTE ON FUNCTION sipes_validar_disenadores_pedido() FROM PUBLIC;
-- FIN objetos añadidos por migraciones posteriores

-- El rol sipes_app se crea y recibe sus permisos en las migraciones posteriores, no en este
-- archivo. Estado vigente de lo que esas migraciones aplican y este archivo no puede declarar:
--   20261022000002: REVOKE DELETE ON "Usuario", "Cliente" FROM sipes_app (R-B10, R-C16).
--   Las llaves "Pago_anulaAPagoId_key" y "Pago_anulaAPagoId_fkey" ya salen de schema.prisma.

-- El rol real de la aplicación deberá ser no propietario. Ejemplo futuro:
-- GRANT SELECT ON "VersionBloque" TO sipes_app;
-- GRANT SELECT, INSERT ON "RegistroCambio", "Pago", "DocumentoFuentePedido" TO sipes_app;
-- La aplicación no recibe INSERT directo sobre "VersionBloque"; usa sipes_cerrar_bloque.
-- GRANT EXECUTE ON FUNCTION sipes_cerrar_bloque(TEXT, "TipoBloque", "CanalCierre", TEXT, TEXT, JSONB, TEXT) TO sipes_app;
-- GRANT EXECUTE ON FUNCTION sipes_cancelar_pedido(TEXT, TEXT, TEXT) TO sipes_app;
-- GRANT EXECUTE ON FUNCTION sipes_reabrir_bloque(TEXT, "TipoBloque", TEXT, TEXT) TO sipes_app;

COMMIT;
