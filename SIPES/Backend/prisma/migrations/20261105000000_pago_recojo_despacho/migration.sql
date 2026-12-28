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
    RAISE EXCEPTION 'El pago requiere una proforma firmada del mismo pedido';
  END IF;

  SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM "Pago" WHERE "pedidoId" = NEW."pedidoId";
  IF v_pagado + NEW.monto > v_subtotal THEN
    RAISE EXCEPTION 'El pago supera el subtotal pendiente';
  END IF;
  RETURN NEW;
END;
$$;
