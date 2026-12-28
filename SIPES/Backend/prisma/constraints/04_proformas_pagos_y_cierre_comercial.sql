-- Proformas, pagos y cierre comercial automático.
-- Parte de 01_constraints.sql (ver ese archivo para el orden); no se ejecuta suelta.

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

CREATE OR REPLACE FUNCTION sipes_validar_proforma()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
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
    IF NOT sipes_validar_rol(NEW."registradoPorId", ARRAY['DESPACHO']::"RolUsuario"[])
      OR NEW."anulaAPagoId" IS NOT NULL
      OR NOT EXISTS (
        SELECT 1 FROM "Pedido" p JOIN "DatosEntrega" d ON d."pedidoId" = p.id
        WHERE p.id = NEW."pedidoId" AND p.estado = 'LISTO_PARA_ENTREGA' AND d.modalidad = 'RECOJO_EN_LOCAL'
      ) THEN
      RAISE EXCEPTION 'Despacho solo puede registrar pagos de pedidos listos para recojo en local';
    END IF;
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
    RAISE EXCEPTION 'El pago requiere una confirmación firmada del mismo pedido';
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
  IF NEW.tipo IS DISTINCT FROM OLD.tipo THEN
    RAISE EXCEPTION 'El tipo de documento es inmutable';
  END IF;

  IF NEW.estado = OLD.estado THEN
    IF OLD.estado = 'FIRMADA' AND OLD."canalFirma" = 'BOTON' AND OLD."pdfFirmadoUrl" IS NULL
      AND NEW."pdfFirmadoUrl" IS NOT NULL
      AND (to_jsonb(NEW) - 'pdfFirmadoUrl') IS NOT DISTINCT FROM (to_jsonb(OLD) - 'pdfFirmadoUrl') THEN
      RETURN NEW;
    END IF;
    IF OLD.estado <> 'BORRADOR' AND NEW IS DISTINCT FROM OLD THEN
      RAISE EXCEPTION 'Un documento emitido es inmutable';
    END IF;
    RETURN NEW;
  END IF;

  v_transicion_valida := CASE
    WHEN OLD.estado = 'BORRADOR' AND NEW.estado IN ('GENERADA', 'ANULADA') THEN TRUE
    WHEN OLD.estado = 'GENERADA' AND NEW.estado IN ('ENVIADA', 'REEMPLAZADA', 'ANULADA') THEN TRUE
    WHEN OLD.estado = 'GENERADA' AND NEW.estado IN ('FIRMADA', 'RECHAZADA') AND NEW.tipo = 'CONFIRMACION' THEN TRUE
    WHEN OLD.estado = 'ENVIADA' AND NEW.estado IN ('FIRMADA', 'RECHAZADA', 'REEMPLAZADA', 'ANULADA') THEN TRUE
    WHEN OLD.estado = 'FIRMADA' AND NEW.estado IN ('REEMPLAZADA', 'ANULADA') THEN TRUE
    WHEN OLD.estado = 'RECHAZADA' AND NEW.estado IN ('REEMPLAZADA', 'ANULADA') THEN TRUE
    ELSE FALSE
  END;
  IF NOT v_transicion_valida THEN
    RAISE EXCEPTION 'Transición de documento no permitida: % -> %', OLD.estado, NEW.estado;
  END IF;

  IF OLD.estado <> 'BORRADOR' AND (
    to_jsonb(NEW) - ARRAY['estado','pdfFirmadoUrl','confirmadaPorId','confirmadaEn','canalFirma','firmadoPorNombre','firmadoPorTelefono','firmadoPorDni','adelantoExigido','fechaAceptacion','canalAceptacion']
  ) IS DISTINCT FROM (
    to_jsonb(OLD) - ARRAY['estado','pdfFirmadoUrl','confirmadaPorId','confirmadaEn','canalFirma','firmadoPorNombre','firmadoPorTelefono','firmadoPorDni','adelantoExigido','fechaAceptacion','canalAceptacion']
  ) THEN
    RAISE EXCEPTION 'Un documento emitido no admite cambios de contenido';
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
      'motivo', 'Saldo del subtotal completado'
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
CREATE TRIGGER trg_cierre_comercial_por_proforma
AFTER INSERT OR UPDATE OF estado ON "Proforma"
FOR EACH ROW EXECUTE FUNCTION sipes_disparar_cierre_comercial();
CREATE TRIGGER trg_cierre_comercial_por_estado_pedido
AFTER UPDATE OF estado ON "Pedido"
FOR EACH ROW EXECUTE FUNCTION sipes_disparar_cierre_comercial();
