-- Recálculo de costos tras una reapertura (acuerdo de pedido, paso 4).
-- 1. Reabrir Lista o Diseño reemplaza los costos vigentes: ya no corresponden a los datos del pedido.
-- 2. Los costos que calcula el sistema al cerrar los bloques no tienen un usuario autor (pueden cerrarlos el cliente
--    por enlace), así que "creadoPorId" admite nulo.
-- 3. Una versión de costos solo se crea o se confirma sobre los cierres vigentes de Lista y Diseño.

ALTER TABLE "CostosPedido" ALTER COLUMN "creadoPorId" DROP NOT NULL;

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

  IF v_estado = 'EN_REVISION' THEN
    UPDATE "Pedido" SET estado = 'EN_RECOLECCION' WHERE id = p_pedido_id;
  END IF;
END;
$$;

-- Una versión de costos solo se crea o se confirma con Lista y Diseño cerrados y sobre sus cierres vigentes.
CREATE OR REPLACE FUNCTION sipes_exigir_cierres_vigentes_costos() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  v_diseno TEXT;
  v_lista TEXT;
BEGIN
  IF TG_OP = 'UPDATE' AND NOT (NEW.estado = 'CONFIRMADO' AND OLD.estado IS DISTINCT FROM 'CONFIRMADO') THEN
    RETURN NEW;
  END IF;
  IF NOT sipes_bloque_cerrado(NEW."pedidoId", 'DISENO') OR NOT sipes_bloque_cerrado(NEW."pedidoId", 'LISTA') THEN
    RAISE EXCEPTION 'Los costos exigen Lista y Diseño cerrados';
  END IF;
  SELECT v.id INTO v_diseno FROM "VersionBloque" v JOIN "BloquePedido" b ON b.id = v."bloqueId"
    WHERE b."pedidoId" = NEW."pedidoId" AND b.tipo = 'DISENO' ORDER BY v.numero DESC LIMIT 1;
  SELECT v.id INTO v_lista FROM "VersionBloque" v JOIN "BloquePedido" b ON b.id = v."bloqueId"
    WHERE b."pedidoId" = NEW."pedidoId" AND b.tipo = 'LISTA' ORDER BY v.numero DESC LIMIT 1;
  IF NEW."versionBloqueDisenoId" IS DISTINCT FROM v_diseno OR NEW."versionBloqueListaId" IS DISTINCT FROM v_lista THEN
    RAISE EXCEPTION 'Los costos deben apoyarse en los cierres vigentes de Lista y Diseño';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_exigir_cierres_vigentes_costos BEFORE INSERT OR UPDATE OF estado ON "CostosPedido"
FOR EACH ROW EXECUTE FUNCTION sipes_exigir_cierres_vigentes_costos();
