-- Costos del pedido: base de importes compartida por la proforma y la confirmación (acuerdo de pedido, paso 3).
-- Una versión de costos se calcula al cerrar Lista y Diseño, Recepción la revisa y la confirma. Los cambios de importe
-- quedan en ajustes trazables (quién, cuándo y motivo). Esta migración solo crea la estructura: los documentos pasan a
-- leer de aquí en un paso posterior.

CREATE TYPE "EstadoCostos" AS ENUM ('BORRADOR', 'CONFIRMADO', 'REEMPLAZADO');
CREATE TYPE "OrigenItemCosto" AS ENUM ('SISTEMA', 'AJUSTE');
CREATE TYPE "TipoItemCosto" AS ENUM ('PRODUCTO', 'RECARGO', 'ADICIONAL', 'ENVIO', 'OTRO', 'DESCUENTO');

CREATE TABLE "CostosPedido" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "pedidoId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "estado" "EstadoCostos" NOT NULL DEFAULT 'BORRADOR',
  "versionBloqueDisenoId" TEXT NOT NULL,
  "versionBloqueListaId" TEXT NOT NULL,
  "subtotal" DECIMAL(10, 2) NOT NULL,
  "porcentajeAdelanto" DECIMAL(5, 2) NOT NULL DEFAULT 50,
  "montoAdelantoRequerido" DECIMAL(10, 2) NOT NULL,
  "advertencias" JSONB NOT NULL DEFAULT '[]',
  "reemplazaAId" TEXT,
  "creadoPorId" TEXT NOT NULL,
  "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "confirmadoPorId" TEXT,
  "confirmadoEn" TIMESTAMP(3),
  CONSTRAINT "costos_porcentaje_adelanto_valido" CHECK ("porcentajeAdelanto" >= 50 AND "porcentajeAdelanto" <= 100),
  CONSTRAINT "costos_adelanto_calculado" CHECK ("montoAdelantoRequerido" = ROUND("subtotal" * "porcentajeAdelanto" / 100, 2)),
  CONSTRAINT "costos_confirmacion_coherente" CHECK (
    ("estado" = 'BORRADOR' AND "confirmadoPorId" IS NULL AND "confirmadoEn" IS NULL)
    OR ("estado" <> 'BORRADOR' AND "estado" <> 'REEMPLAZADO' AND "confirmadoPorId" IS NOT NULL AND "confirmadoEn" IS NOT NULL AND "subtotal" > 0)
    OR "estado" = 'REEMPLAZADO'
  )
);

CREATE UNIQUE INDEX "CostosPedido_pedidoId_version_key" ON "CostosPedido"("pedidoId", "version");
CREATE UNIQUE INDEX "CostosPedido_reemplazaAId_key" ON "CostosPedido"("reemplazaAId");
CREATE UNIQUE INDEX "CostosPedido_vigente_por_pedido" ON "CostosPedido"("pedidoId") WHERE "estado" IN ('BORRADOR', 'CONFIRMADO');
CREATE INDEX "CostosPedido_pedidoId_estado_idx" ON "CostosPedido"("pedidoId", "estado");

ALTER TABLE "CostosPedido"
  ADD CONSTRAINT "CostosPedido_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "CostosPedido_versionBloqueDisenoId_fkey" FOREIGN KEY ("versionBloqueDisenoId") REFERENCES "VersionBloque"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "CostosPedido_versionBloqueListaId_fkey" FOREIGN KEY ("versionBloqueListaId") REFERENCES "VersionBloque"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "CostosPedido_reemplazaAId_fkey" FOREIGN KEY ("reemplazaAId") REFERENCES "CostosPedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "CostosPedido_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "CostosPedido_confirmadoPorId_fkey" FOREIGN KEY ("confirmadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "CostosPedidoItem" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "costosId" TEXT NOT NULL,
  "origen" "OrigenItemCosto" NOT NULL,
  "tipo" "TipoItemCosto" NOT NULL,
  "claveConcepto" TEXT NOT NULL,
  "descripcion" TEXT NOT NULL,
  "cantidad" INTEGER NOT NULL,
  "precioCalculado" DECIMAL(10, 2),
  "precioUnitario" DECIMAL(10, 2) NOT NULL,
  "subtotal" DECIMAL(10, 2) NOT NULL,
  "tarifaId" TEXT,
  "valorTarifaCongelado" DECIMAL(10, 2),
  "desglose" JSONB,
  "orden" INTEGER NOT NULL DEFAULT 0,
  "pendienteRevision" BOOLEAN NOT NULL DEFAULT FALSE,
  "precioAnterior" DECIMAL(10, 2),
  "motivo" TEXT,
  "modificadoPorId" TEXT,
  "modificadoEn" TIMESTAMP(3),
  CONSTRAINT "costos_item_cantidad_positiva" CHECK ("cantidad" > 0),
  CONSTRAINT "costos_item_precio_no_negativo" CHECK ("precioUnitario" >= 0),
  CONSTRAINT "costos_item_subtotal_calculado" CHECK (
    "subtotal" = CASE WHEN "tipo" = 'DESCUENTO' THEN -ROUND("cantidad" * "precioUnitario", 2) ELSE ROUND("cantidad" * "precioUnitario", 2) END
  ),
  CONSTRAINT "costos_item_sistema_con_precio_calculado" CHECK ("origen" <> 'SISTEMA' OR "precioCalculado" IS NOT NULL),
  CONSTRAINT "costos_item_descuento_es_ajuste" CHECK ("tipo" <> 'DESCUENTO' OR "origen" = 'AJUSTE'),
  CONSTRAINT "costos_item_ajuste_trazable" CHECK (
    "origen" = 'SISTEMA' AND ("precioUnitario" = "precioCalculado" OR (NULLIF(BTRIM("motivo"), '') IS NOT NULL AND "modificadoPorId" IS NOT NULL AND "modificadoEn" IS NOT NULL))
    OR "origen" = 'AJUSTE' AND NULLIF(BTRIM("motivo"), '') IS NOT NULL AND "modificadoPorId" IS NOT NULL AND "modificadoEn" IS NOT NULL
  )
);

CREATE UNIQUE INDEX "CostosPedidoItem_costosId_claveConcepto_key" ON "CostosPedidoItem"("costosId", "claveConcepto");
CREATE INDEX "CostosPedidoItem_costosId_orden_idx" ON "CostosPedidoItem"("costosId", "orden");

ALTER TABLE "CostosPedidoItem"
  ADD CONSTRAINT "CostosPedidoItem_costosId_fkey" FOREIGN KEY ("costosId") REFERENCES "CostosPedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "CostosPedidoItem_tarifaId_fkey" FOREIGN KEY ("tarifaId") REFERENCES "Tarifa"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "CostosPedidoItem_modificadoPorId_fkey" FOREIGN KEY ("modificadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Ciclo de vida de una versión de costos: BORRADOR -> CONFIRMADO -> REEMPLAZADO (o BORRADOR -> REEMPLAZADO).
-- Una versión confirmada o reemplazada no cambia salvo su paso a REEMPLAZADO, y no se elimina.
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

ALTER TABLE public."CostosPedido" ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON TABLE public."CostosPedido" TO sipes_app;
CREATE POLICY sipes_app_select ON public."CostosPedido" FOR SELECT TO sipes_app USING (true);
CREATE POLICY sipes_app_insert ON public."CostosPedido" FOR INSERT TO sipes_app WITH CHECK (true);
CREATE POLICY sipes_app_update ON public."CostosPedido" FOR UPDATE TO sipes_app USING (true) WITH CHECK (true);

ALTER TABLE public."CostosPedidoItem" ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."CostosPedidoItem" TO sipes_app;
CREATE POLICY sipes_app_select ON public."CostosPedidoItem" FOR SELECT TO sipes_app USING (true);
CREATE POLICY sipes_app_insert ON public."CostosPedidoItem" FOR INSERT TO sipes_app WITH CHECK (true);
CREATE POLICY sipes_app_update ON public."CostosPedidoItem" FOR UPDATE TO sipes_app USING (true) WITH CHECK (true);
CREATE POLICY sipes_app_delete ON public."CostosPedidoItem" FOR DELETE TO sipes_app USING (true);
