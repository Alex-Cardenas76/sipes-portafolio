-- Adelanto y saldo (acuerdo de pedido, paso 6). Una confirmación nueva puede tener un total menor que lo ya pagado: los
-- pagos se conservan, el sistema informa la diferencia como excedente y Administración la resuelve a mano. Por eso
-- se quita la regla que impedía activar un documento por debajo del monto pagado.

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
