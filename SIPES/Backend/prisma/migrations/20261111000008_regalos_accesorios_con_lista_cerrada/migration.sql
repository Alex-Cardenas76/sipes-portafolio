-- Los regalos de cinta de capitán y banderola se gestionan fuera de los bloques (guía final): cambiarlos no exige reabrir la
-- Lista ni una nueva confirmación. La camiseta de regalo sigue la reapertura de la Lista porque es una prenda de ella. La banderola
-- ya no cambia desde que Recepción aprueba la preparación. El máximo de un regalo por cada 12 productos lo valida el servicio.

CREATE OR REPLACE FUNCTION sipes_validar_regalo_acordado() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  v_pedido TEXT := COALESCE(NEW."pedidoId", OLD."pedidoId");
  v_tipo "TipoRegalo" := COALESCE(NEW."tipo", OLD."tipo");
  v_estado "EstadoPedido";
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW."pedidoId" IS DISTINCT FROM OLD."pedidoId" OR NEW."tipo" IS DISTINCT FROM OLD."tipo") THEN
    RAISE EXCEPTION 'El pedido y el tipo de un regalo acordado son inmutables';
  END IF;
  SELECT estado INTO v_estado FROM "Pedido" WHERE id = v_pedido FOR UPDATE;
  IF v_estado IN ('ENTREGADO', 'CANCELADO') THEN
    RAISE EXCEPTION 'Un pedido terminal no admite cambios en los regalos acordados';
  END IF;
  -- La camiseta de regalo es una prenda de la Lista; la cinta y la banderola se gestionan fuera de los bloques.
  IF v_tipo = 'CAMISETA' AND sipes_bloque_cerrado(v_pedido, 'LISTA') THEN
    RAISE EXCEPTION 'Los regalos de camiseta no cambian con la Lista cerrada; reabra la Lista para modificarlos';
  END IF;
  IF v_tipo = 'BANDEROLA' AND EXISTS (SELECT 1 FROM "PreparacionProduccion" WHERE "pedidoId" = v_pedido AND "estado" = 'APROBADA') THEN
    RAISE EXCEPTION 'La preparación ya está aprobada; la banderola de regalo no se puede cambiar';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
