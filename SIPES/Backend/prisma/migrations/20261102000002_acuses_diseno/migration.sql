ALTER TABLE "BloquePedido" ADD COLUMN "requiereAcuseDiseno" BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE "VersionBloque" ADD COLUMN "requiereAcuseDiseno" BOOLEAN NOT NULL DEFAULT FALSE;

CREATE OR REPLACE FUNCTION sipes_version_requiere_acuse_diseno() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  SELECT "requiereAcuseDiseno" INTO NEW."requiereAcuseDiseno" FROM "BloquePedido" WHERE id = NEW."bloqueId";
  NEW."requiereAcuseDiseno" := COALESCE(NEW."requiereAcuseDiseno", FALSE);
  RETURN NEW;
END;
$$;
CREATE TRIGGER version_requiere_acuse_diseno BEFORE INSERT ON "VersionBloque"
FOR EACH ROW EXECUTE FUNCTION sipes_version_requiere_acuse_diseno();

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
