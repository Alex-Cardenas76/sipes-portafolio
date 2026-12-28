-- Estados, cancelación, reapertura y producción; nesting y trazabilidad; históricos append-only y permisos.
-- Parte de 01_constraints.sql (ver ese archivo para el orden); no se ejecuta suelta.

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
    WHEN OLD.estado = 'EN_DISENO' AND NEW.estado IN ('COLA_PRODUCCION', 'EN_RECOLECCION') THEN TRUE
    WHEN OLD.estado = 'COLA_PRODUCCION' AND NEW.estado IN ('EN_PRODUCCION', 'EN_DISENO') THEN TRUE
    WHEN OLD.estado = 'EN_PRODUCCION' AND NEW.estado = 'LISTO_PARA_ENTREGA' THEN TRUE
    WHEN OLD.estado = 'LISTO_PARA_ENTREGA' AND NEW.estado = 'ENTREGADO' THEN TRUE
    ELSE FALSE
  END;
  IF NOT v_permitida THEN RAISE EXCEPTION 'Transición de pedido no permitida: % -> %', OLD.estado, NEW.estado; END IF;

  IF NEW.estado = 'CANCELADO' AND CURRENT_SETTING('sipes.cancelacion_autorizada', TRUE) IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'La cancelación debe ejecutarse mediante sipes_cancelar_pedido';
  END IF;
  IF OLD.estado IN ('EN_REVISION', 'EN_DISENO') AND NEW.estado = 'EN_RECOLECCION'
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
    SELECT "adelantoExigido" INTO v_adelanto FROM "Proforma" pf
    WHERE pf."pedidoId" = NEW.id AND pf.estado = 'FIRMADA'
      AND sipes_es_version_vigente_bloque(NEW.id, 'DISENO', pf."versionBloqueDisenoId")
      AND sipes_es_version_vigente_bloque(NEW.id, 'LISTA', pf."versionBloqueListaId");
    SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM "Pago" WHERE "pedidoId" = NEW.id;
    IF v_adelanto IS NULL OR v_pagado < v_adelanto THEN
      RAISE EXCEPTION 'EN_DISENO exige confirmación firmada y adelanto completo';
    END IF;
  END IF;
  IF NEW.estado = 'COLA_PRODUCCION' THEN
    IF NOT EXISTS (
      SELECT 1 FROM "PreparacionProduccion" pp
      WHERE pp."pedidoId" = NEW.id AND pp.estado = 'APROBADA'
        AND sipes_es_version_vigente_bloque(NEW.id, 'DISENO', pp."versionBloqueDisenoId")
        AND sipes_es_version_vigente_bloque(NEW.id, 'LISTA', pp."versionBloqueListaId")
    ) THEN RAISE EXCEPTION 'COLA_PRODUCCION exige preparación aprobada sobre cierres vigentes'; END IF;
    SELECT "adelantoExigido" INTO v_adelanto FROM "Proforma" pf
    WHERE pf."pedidoId" = NEW.id AND pf.estado = 'FIRMADA'
      AND sipes_es_version_vigente_bloque(NEW.id, 'DISENO', pf."versionBloqueDisenoId")
      AND sipes_es_version_vigente_bloque(NEW.id, 'LISTA', pf."versionBloqueListaId");
    SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM "Pago" WHERE "pedidoId" = NEW.id;
    IF v_adelanto IS NULL OR v_pagado < v_adelanto THEN
      RAISE EXCEPTION 'COLA_PRODUCCION exige confirmación vigente firmada y adelanto completo';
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
    IF NOT EXISTS (SELECT 1 FROM "DatosEntrega" d WHERE d."pedidoId" = NEW.id AND (
      (d.modalidad = 'RECOJO_EN_LOCAL' AND sipes_validar_rol(NEW."entregadoPorId", ARRAY['DESPACHO', 'RECEPCIONISTA', 'ADMINISTRADOR']::"RolUsuario"[])) OR
      (d.modalidad <> 'RECOJO_EN_LOCAL' AND d."entregadoAgenciaEn" IS NOT NULL AND sipes_validar_rol(NEW."entregadoPorId", ARRAY['RECEPCIONISTA', 'ADMINISTRADOR']::"RolUsuario"[]))
    )) THEN RAISE EXCEPTION 'La modalidad de entrega o el usuario no permiten confirmar el pedido'; END IF;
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
  v_requiere_acuse BOOLEAN := FALSE;
BEGIN
  IF p_tipo NOT IN ('DISENO', 'LISTA') THEN RAISE EXCEPTION 'Comercial no admite reapertura ordinaria'; END IF;
  IF NOT sipes_validar_rol(p_usuario_id, ARRAY['RECEPCIONISTA','ADMINISTRADOR']::"RolUsuario"[]) THEN
    RAISE EXCEPTION 'Usuario no autorizado para reabrir';
  END IF;
  IF NULLIF(BTRIM(p_motivo), '') IS NULL THEN RAISE EXCEPTION 'El motivo es obligatorio'; END IF;

  SELECT estado INTO v_estado FROM "Pedido" WHERE id = p_pedido_id FOR UPDATE;
  IF v_estado IN ('COLA_PRODUCCION', 'EN_PRODUCCION', 'LISTO_PARA_ENTREGA', 'ENTREGADO', 'CANCELADO') THEN
    RAISE EXCEPTION 'No se admiten reaperturas desde %', v_estado;
  END IF;
  IF NOT sipes_bloque_cerrado(p_pedido_id, p_tipo) THEN RAISE EXCEPTION 'El bloque no está cerrado'; END IF;

  SELECT (v."requiereAcuseDiseno" AND NOT EXISTS (
    SELECT 1 FROM "AcuseVersionBloque" a WHERE a."versionBloqueId" = v.id AND a.area = 'DISENO'
  )) OR EXISTS (
    SELECT 1 FROM "PreparacionProduccion" p WHERE p."pedidoId" = p_pedido_id
      AND ((p_tipo = 'LISTA' AND p."versionBloqueListaId" = v.id)
        OR (p_tipo = 'DISENO' AND p."versionBloqueDisenoId" = v.id))
  ) INTO v_requiere_acuse
  FROM "VersionBloque" v JOIN "BloquePedido" b ON b.id = v."bloqueId"
  WHERE b."pedidoId" = p_pedido_id AND b.tipo = p_tipo
  ORDER BY v.numero DESC LIMIT 1;

  UPDATE "Proforma" SET estado = 'ANULADA'
  WHERE "pedidoId" = p_pedido_id AND estado = 'BORRADOR';
  UPDATE "Proforma" SET estado = 'REEMPLAZADA'
  WHERE "pedidoId" = p_pedido_id AND estado IN ('GENERADA', 'ENVIADA', 'FIRMADA');
  UPDATE "CostosPedido" SET estado = 'REEMPLAZADO'
  WHERE "pedidoId" = p_pedido_id AND estado IN ('BORRADOR', 'CONFIRMADO');

  UPDATE "BloquePedido" SET estado = 'ABIERTO', "canalCierre" = NULL,
    "cerradoPorUsuarioId" = NULL, "cerradoPorEnlaceId" = NULL, "cerradoEn" = NULL,
    "reabiertoPorId" = p_usuario_id, "reabiertoEn" = CURRENT_TIMESTAMP,
    "motivoReapertura" = BTRIM(p_motivo), "requiereAcuseDiseno" = COALESCE(v_requiere_acuse, FALSE)
  WHERE "pedidoId" = p_pedido_id AND tipo = p_tipo;

  PERFORM SET_CONFIG('sipes.reapertura_autorizada', '1', TRUE);

  UPDATE "PreparacionProduccion" SET estado = 'INVALIDADA'
  WHERE "pedidoId" = p_pedido_id AND estado IN ('BORRADOR', 'PARA_REVISION', 'OBSERVADA', 'APROBADA');

  IF v_estado IN ('EN_REVISION', 'EN_DISENO') THEN
    UPDATE "Pedido" SET estado = 'EN_RECOLECCION' WHERE id = p_pedido_id;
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

  SELECT "adelantoExigido" INTO v_adelanto FROM "Proforma"
  WHERE "pedidoId" = NEW."pedidoId" AND estado = 'FIRMADA'
    AND "versionBloqueDisenoId" = NEW."versionBloqueDisenoId"
    AND "versionBloqueListaId" = NEW."versionBloqueListaId";
  SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM "Pago" WHERE "pedidoId" = NEW."pedidoId";
  IF v_adelanto IS NULL OR v_pagado < v_adelanto THEN
    RAISE EXCEPTION 'La preparación exige confirmación vigente firmada y adelanto completo';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW."pedidoId" IS DISTINCT FROM OLD."pedidoId"
      OR NEW.numero IS DISTINCT FROM OLD.numero
      OR NEW."versionBloqueDisenoId" IS DISTINCT FROM OLD."versionBloqueDisenoId"
      OR NEW."versionBloqueListaId" IS DISTINCT FROM OLD."versionBloqueListaId"
      OR NEW."creadoPorId" IS DISTINCT FROM OLD."creadoPorId"
      OR NEW.formato IS DISTINCT FROM OLD.formato THEN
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
  IF NEW.estado = 'APROBADA' AND NEW.formato = 'LEGADO' THEN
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
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  v_pedido_preparacion TEXT;
  v_tela_preparacion TEXT;
  v_tela_nesting TEXT;
  v_ancho_nesting INT;
  v_ancho_parte INT;
  v_largo_parte INT;
BEGIN
  IF NEW."preparacionParteId" IS NOT NULL THEN
    SELECT pp."pedidoId", parte."telaValorId", parte."anchoCm", parte."largoCm"
      INTO v_pedido_preparacion, v_tela_preparacion, v_ancho_parte, v_largo_parte
    FROM "PreparacionParte" parte JOIN "PreparacionProduccion" pp ON pp.id = parte."preparacionProduccionId"
    WHERE parte.id = NEW."preparacionParteId" AND pp.estado = 'APROBADA' AND parte.tipo = 'TELA';
    IF NEW."anchoCm" IS DISTINCT FROM v_ancho_parte OR NEW."largoCm" IS DISTINCT FROM v_largo_parte OR NEW."esRib" THEN
      RAISE EXCEPTION 'El nesting debe usar las medidas aprobadas de la parte TIF';
    END IF;
  ELSE
    SELECT pp."pedidoId", ppd."telaValorId" INTO v_pedido_preparacion, v_tela_preparacion
    FROM "PreparacionProduccionDetalle" ppd JOIN "PreparacionProduccion" pp ON pp.id = ppd."preparacionProduccionId"
    WHERE ppd.id = NEW."preparacionProduccionDetalleId" AND pp.estado = 'APROBADA';
  END IF;
  SELECT "telaId", "anchoImpresionCm" INTO v_tela_nesting, v_ancho_nesting FROM "Nesting" WHERE id = NEW."nestingId";
  IF v_pedido_preparacion IS NULL OR v_pedido_preparacion <> NEW."pedidoId" THEN
    RAISE EXCEPTION 'La parte debe usar una preparación aprobada del mismo pedido';
  END IF;
  IF v_tela_preparacion IS DISTINCT FROM v_tela_nesting THEN RAISE EXCEPTION 'La tela de la preparación y del nesting no coincide'; END IF;
  IF NEW."anchoCm" > v_ancho_nesting THEN RAISE EXCEPTION 'La parte excede el ancho del nesting'; END IF;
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
