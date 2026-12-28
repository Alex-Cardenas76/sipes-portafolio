-- Entrega operativa, costos del pedido, documentos desde costos, regalos acordados y banderolas de regalo. Se ejecuta fuera de la transacción del índice, como en el archivo original.
-- Parte de 01_constraints.sql (ver ese archivo para el orden); no se ejecuta suelta.

CREATE OR REPLACE FUNCTION sipes_validar_entrega_operativa() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE v_estado "EstadoPedido"; v_entrega "DatosEntrega"%ROWTYPE;
BEGIN
  IF TG_TABLE_NAME = 'DatosEntrega' THEN
    SELECT estado INTO v_estado FROM "Pedido" WHERE id = COALESCE(NEW."pedidoId", OLD."pedidoId") FOR UPDATE;
    IF v_estado IN ('ENTREGADO', 'CANCELADO') THEN RAISE EXCEPTION 'Un pedido terminal no admite cambios de entrega'; END IF;
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  IF NEW.estado = 'ENTREGADO' AND OLD.estado <> 'ENTREGADO' THEN
    SELECT * INTO v_entrega FROM "DatosEntrega" WHERE "pedidoId" = NEW.id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Registre los datos de entrega antes de confirmar'; END IF;
    IF v_entrega.modalidad = 'RECOJO_EN_LOCAL' AND (NULLIF(BTRIM(v_entrega."nombreCompleto"), '') IS NULL OR COALESCE(v_entrega.dni, '') !~ '^[0-9]{8}$') THEN
      RAISE EXCEPTION 'Registre el nombre y DNI de la persona autorizada para recoger';
    END IF;
    IF EXISTS (SELECT 1 FROM "RegaloAcordado" WHERE "pedidoId" = NEW.id) AND NOT EXISTS (SELECT 1 FROM "EntregaRegalo" WHERE "pedidoId" = NEW.id) THEN
      RAISE EXCEPTION 'Un pedido con regalos acordados no admite la entrega sin registrar la entrega de los regalos';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_validar_entrega_operativa BEFORE INSERT OR UPDATE OR DELETE ON "DatosEntrega" FOR EACH ROW EXECUTE FUNCTION sipes_validar_entrega_operativa();
CREATE TRIGGER trg_validar_pedido_entrega_operativa BEFORE UPDATE OF estado ON "Pedido" FOR EACH ROW EXECUTE FUNCTION sipes_validar_entrega_operativa();

CREATE OR REPLACE FUNCTION sipes_validar_entrega_regalo() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  v_estado "EstadoPedido";
BEGIN
  SELECT estado INTO v_estado FROM "Pedido" WHERE id = NEW."pedidoId" FOR UPDATE;
  IF v_estado IN ('ENTREGADO', 'CANCELADO') THEN RAISE EXCEPTION 'Un pedido terminal no admite cambios de entrega'; END IF;
  IF NOT EXISTS (SELECT 1 FROM "RegaloAcordado" WHERE "pedidoId" = NEW."pedidoId") THEN
    RAISE EXCEPTION 'El pedido no tiene regalos acordados y no admite el registro de su entrega';
  END IF;
  IF NEW."camisetasEntregadas" > COALESCE((SELECT "cantidad" FROM "RegaloAcordado" WHERE "pedidoId" = NEW."pedidoId" AND "tipo" = 'CAMISETA'), 0)
    OR NEW."cintasEntregadas" > COALESCE((SELECT "cantidad" FROM "RegaloAcordado" WHERE "pedidoId" = NEW."pedidoId" AND "tipo" = 'CINTA_CAPITAN'), 0)
    OR NEW."banderolasEntregadas" > COALESCE((SELECT "cantidad" FROM "RegaloAcordado" WHERE "pedidoId" = NEW."pedidoId" AND "tipo" = 'BANDEROLA'), 0) THEN
    RAISE EXCEPTION 'No se pueden entregar más regalos de los acordados';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_entrega_regalo BEFORE INSERT OR UPDATE ON "EntregaRegalo"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_entrega_regalo();

-- 20261111000000: costos del pedido (los CHECK de las tablas están en la migración; los GRANT a sipes_app no se declaran aquí).
CREATE OR REPLACE FUNCTION sipes_validar_ciclo_costos() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Una versión de costos no se elimina';
  END IF;
  IF NEW."pedidoId" IS DISTINCT FROM OLD."pedidoId" OR NEW."version" IS DISTINCT FROM OLD."version" THEN
    RAISE EXCEPTION 'El pedido y la versión de los costos son inmutables';
  END IF;
  IF NEW.estado = OLD.estado THEN
    IF OLD.estado <> 'BORRADOR' AND NEW IS DISTINCT FROM OLD THEN
      RAISE EXCEPTION 'Una versión de costos confirmada o reemplazada es inmutable';
    END IF;
    RETURN NEW;
  END IF;
  IF NOT (
    (OLD.estado = 'BORRADOR' AND NEW.estado IN ('CONFIRMADO', 'REEMPLAZADO'))
    OR (OLD.estado = 'CONFIRMADO' AND NEW.estado = 'REEMPLAZADO')
  ) THEN
    RAISE EXCEPTION 'Transición de costos no permitida: % -> %', OLD.estado, NEW.estado;
  END IF;
  IF OLD.estado = 'CONFIRMADO' AND NEW.estado = 'REEMPLAZADO'
    AND EXISTS (SELECT 1 FROM "Proforma" WHERE "costosId" = NEW.id AND estado = 'FIRMADA') THEN
    RAISE EXCEPTION 'Los costos aceptados por el cliente están protegidos; un cambio exige reabrir Lista o Diseño';
  END IF;
  IF OLD.estado <> 'BORRADOR' AND (to_jsonb(NEW) - 'estado') IS DISTINCT FROM (to_jsonb(OLD) - 'estado') THEN
    RAISE EXCEPTION 'Al reemplazar una versión de costos solo cambia su estado';
  END IF;
  IF NEW.estado = 'CONFIRMADO' THEN
    IF EXISTS (SELECT 1 FROM "CostosPedidoItem" WHERE "costosId" = NEW.id AND "pendienteRevision") THEN
      RAISE EXCEPTION 'Resuelva los ajustes pendientes de revisión antes de confirmar los costos';
    END IF;
    IF NEW.subtotal IS DISTINCT FROM (SELECT COALESCE(SUM(subtotal), 0) FROM "CostosPedidoItem" WHERE "costosId" = NEW.id) THEN
      RAISE EXCEPTION 'El subtotal de los costos no coincide con la suma de sus ítems';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_ciclo_costos BEFORE UPDATE OR DELETE ON "CostosPedido"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_ciclo_costos();

-- Los ítems solo se modifican mientras la versión está en BORRADOR; un ítem calculado por el sistema no se elimina
-- (un dato equivocado se corrige en su origen y se recalcula).
CREATE OR REPLACE FUNCTION sipes_proteger_items_costos() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  v_costos_id TEXT := COALESCE(NEW."costosId", OLD."costosId");
  v_estado "EstadoCostos";
BEGIN
  SELECT estado INTO v_estado FROM "CostosPedido" WHERE id = v_costos_id FOR UPDATE;
  IF v_estado IS NULL THEN RAISE EXCEPTION 'Versión de costos inexistente'; END IF;
  IF v_estado <> 'BORRADOR' THEN
    RAISE EXCEPTION 'Los ítems de los costos solo se modifican mientras la versión está en BORRADOR';
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD.origen = 'SISTEMA' THEN
      RAISE EXCEPTION 'Un concepto calculado por el sistema no se elimina; corrija el dato de origen y recalcule';
    END IF;
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW."costosId" IS DISTINCT FROM OLD."costosId" OR NEW.origen IS DISTINCT FROM OLD.origen OR NEW.tipo IS DISTINCT FROM OLD.tipo) THEN
    RAISE EXCEPTION 'El origen y el tipo de un ítem de costos son inmutables';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_proteger_items_costos BEFORE INSERT OR UPDATE OR DELETE ON "CostosPedidoItem"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_items_costos();

-- 20261111000001: costos tras reapertura (creadoPorId admite nulo; la función sipes_reabrir_bloque de arriba ya reemplaza los costos vigentes).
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

-- 20261111000003: los documentos usan una versión de costos confirmada; los costos aceptados están protegidos.
CREATE OR REPLACE FUNCTION sipes_validar_costos_documento() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  v_costos "CostosPedido"%ROWTYPE;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW."costosId" IS DISTINCT FROM OLD."costosId" THEN
      RAISE EXCEPTION 'La versión de costos de un documento es inmutable';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW."costosId" IS NULL THEN RETURN NEW; END IF;
  SELECT * INTO v_costos FROM "CostosPedido" WHERE id = NEW."costosId";
  IF NOT FOUND OR v_costos."pedidoId" <> NEW."pedidoId" THEN
    RAISE EXCEPTION 'Los costos del documento no pertenecen al pedido';
  END IF;
  IF v_costos.estado <> 'CONFIRMADO' THEN
    RAISE EXCEPTION 'El documento exige unos costos confirmados';
  END IF;
  IF v_costos."versionBloqueDisenoId" <> NEW."versionBloqueDisenoId" OR v_costos."versionBloqueListaId" <> NEW."versionBloqueListaId"
    OR v_costos.subtotal <> NEW.subtotal OR v_costos."porcentajeAdelanto" <> NEW."porcentajeAdelanto"
    OR v_costos."montoAdelantoRequerido" <> NEW."montoAdelantoRequerido" THEN
    RAISE EXCEPTION 'El documento debe usar los cierres, el total y el adelanto de sus costos';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_costos_documento BEFORE INSERT OR UPDATE ON "Proforma"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_costos_documento();

-- 20261111000004: los documentos creados desde 2026-11-11 exigen costos; los anteriores no (se pueden seguir actualizando).
ALTER TABLE "Proforma"
  ADD CONSTRAINT proforma_exige_costos CHECK ("costosId" IS NOT NULL OR "creadoEn" < TIMESTAMP '2026-11-11 00:00:00');

-- 20261111000006 y 20261111000008: regalos acordados por tipo y cantidad (la tabla, sus CHECK y los GRANT a sipes_app están en la migración).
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

CREATE TRIGGER trg_validar_regalo_acordado BEFORE INSERT OR UPDATE OR DELETE ON "RegaloAcordado"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_regalo_acordado();

-- 20261111000009: banderolas de regalo con referencia del cliente (la tabla, los GRANT y las RLS están en la migración).
ALTER TABLE "PreparacionParte" DROP CONSTRAINT "parte_tipo_valido";
ALTER TABLE "PreparacionParte" ADD CONSTRAINT "parte_tipo_valido" CHECK (
  ("tipo" = 'TELA' AND "telaValorId" IS NOT NULL) OR ("tipo" = 'RIB' AND "telaValorId" IS NULL) OR ("tipo" = 'BANDEROLA' AND "telaValorId" IS NULL)
);
ALTER TABLE "PreparacionParte" DROP CONSTRAINT "preparacion_parte_pendiente_es_heredada";
ALTER TABLE "PreparacionParte" ADD CONSTRAINT "preparacion_parte_pendiente_es_heredada" CHECK (
  NOT "pendienteVerificacion" OR "heredadaDeParteId" IS NOT NULL OR "tipo" = 'BANDEROLA'
);
ALTER TABLE "PreparacionParte" ADD CONSTRAINT "preparacion_parte_banderola_coherente" CHECK (
  ("tipo" = 'BANDEROLA') = ("banderolaNumero" IS NOT NULL)
  AND ("tipo" <> 'BANDEROLA' OR ("anchoCm" = 180 AND "largoCm" = 100 AND "telaValorId" IS NULL))
);
CREATE UNIQUE INDEX "PreparacionParte_preparacionProduccionId_banderolaNumero_key"
  ON "PreparacionParte"("preparacionProduccionId", "banderolaNumero") WHERE "banderolaNumero" IS NOT NULL;
CREATE OR REPLACE FUNCTION sipes_validar_banderola_regalo() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  v_pedido TEXT := COALESCE(NEW."pedidoId", OLD."pedidoId");
  v_estado "EstadoPedido";
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW."pedidoId" IS DISTINCT FROM OLD."pedidoId" OR NEW."numero" IS DISTINCT FROM OLD."numero") THEN
    RAISE EXCEPTION 'El pedido y el número de una banderola de regalo son inmutables';
  END IF;
  SELECT estado INTO v_estado FROM "Pedido" WHERE id = v_pedido FOR UPDATE;
  IF v_estado IN ('ENTREGADO', 'CANCELADO') THEN
    RAISE EXCEPTION 'Un pedido terminal no admite cambios en las banderolas de regalo';
  END IF;
  IF EXISTS (SELECT 1 FROM "PreparacionProduccion" WHERE "pedidoId" = v_pedido AND "estado" = 'APROBADA') THEN
    RAISE EXCEPTION 'La preparación ya está aprobada; la referencia de la banderola no se puede cambiar';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_banderola_regalo BEFORE INSERT OR UPDATE OR DELETE ON "BanderolaRegalo"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_banderola_regalo();
