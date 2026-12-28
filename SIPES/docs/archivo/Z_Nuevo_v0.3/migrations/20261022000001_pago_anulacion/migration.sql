BEGIN;

-- R-I26: un pago mal registrado se anula con una contrapartida. El pago original
-- permanece intacto (R-I14, append-only); la anulación es otra fila ligada a él,
-- con monto negativo igual al original, motivo escrito y actor.
ALTER TABLE "Pago"
  ADD COLUMN "anulaAPagoId" TEXT,
  ADD COLUMN "motivoAnulacion" TEXT;

CREATE UNIQUE INDEX "Pago_anulaAPagoId_key" ON "Pago"("anulaAPagoId");

ALTER TABLE "Pago"
  ADD CONSTRAINT "Pago_anulaAPagoId_fkey"
  FOREIGN KEY ("anulaAPagoId") REFERENCES "Pago"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Pago"
  DROP CONSTRAINT pago_monto_positivo,
  ADD CONSTRAINT pago_monto_coherente CHECK (
    ("anulaAPagoId" IS NULL AND monto > 0 AND "motivoAnulacion" IS NULL)
    OR ("anulaAPagoId" IS NOT NULL AND monto < 0 AND NULLIF(BTRIM("motivoAnulacion"), '') IS NOT NULL)
  );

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

-- El snapshot de Comercial lista cada pago; ahora incluye el vínculo y el motivo de las anulaciones.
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
        'agencia', v_entrega.agencia, 'referencia', v_entrega.referencia,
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

COMMIT;
