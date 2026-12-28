-- Regalos acordados (acuerdo de pedido, paso 7). El regalo deja de ser un paquete fijo que se activa con "pideRegalo" y pasa
-- a ser una elección individual: por cada 12 productos de venta se puede acordar un regalo (camiseta, cinta de capitán o
-- banderola), repetible y siempre menor o igual al máximo. La banderola de regalo mide siempre 180 x 100 cm, por eso
-- desaparecen las medidas del pedido.

CREATE TYPE "TipoRegalo" AS ENUM ('CAMISETA', 'CINTA_CAPITAN', 'BANDEROLA');

CREATE TABLE "RegaloAcordado" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "pedidoId" TEXT NOT NULL,
  "tipo" "TipoRegalo" NOT NULL,
  "cantidad" INTEGER NOT NULL,
  "observaciones" TEXT,
  "registradoPorId" TEXT NOT NULL,
  "registradoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "actualizadoEn" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "regalo_acordado_cantidad_positiva" CHECK ("cantidad" > 0)
);

CREATE UNIQUE INDEX "RegaloAcordado_pedidoId_tipo_key" ON "RegaloAcordado"("pedidoId", "tipo");

ALTER TABLE "RegaloAcordado"
  ADD CONSTRAINT "RegaloAcordado_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "RegaloAcordado_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Los pedidos que pedían el regalo completo pasan a tener una cinta y una banderola acordadas, y tantas camisetas como
-- prendas de obsequio tengan registradas.
INSERT INTO "RegaloAcordado" ("id", "pedidoId", "tipo", "cantidad", "registradoPorId", "actualizadoEn")
SELECT gen_random_uuid()::text, p."id", 'CINTA_CAPITAN', 1, p."creadoPorId", CURRENT_TIMESTAMP FROM "Pedido" p WHERE p."pideRegalo";
INSERT INTO "RegaloAcordado" ("id", "pedidoId", "tipo", "cantidad", "registradoPorId", "actualizadoEn")
SELECT gen_random_uuid()::text, p."id", 'BANDEROLA', 1, p."creadoPorId", CURRENT_TIMESTAMP FROM "Pedido" p WHERE p."pideRegalo";
INSERT INTO "RegaloAcordado" ("id", "pedidoId", "tipo", "cantidad", "registradoPorId", "actualizadoEn")
SELECT gen_random_uuid()::text, p."id", 'CAMISETA', obsequios.cantidad, p."creadoPorId", CURRENT_TIMESTAMP
FROM "Pedido" p
JOIN (
  SELECT g."pedidoId", COUNT(*)::int AS cantidad
  FROM "Prenda" pr JOIN "Grupo" g ON g."id" = pr."grupoId"
  WHERE pr."tipoPrenda" = 'OBSEQUIO'
  GROUP BY g."pedidoId"
) obsequios ON obsequios."pedidoId" = p."id"
WHERE p."pideRegalo";

-- Los regalos acordados son parte de la Lista: no cambian con la Lista cerrada ni en un pedido terminal.
CREATE OR REPLACE FUNCTION sipes_validar_regalo_acordado() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  v_pedido TEXT := COALESCE(NEW."pedidoId", OLD."pedidoId");
  v_estado "EstadoPedido";
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW."pedidoId" IS DISTINCT FROM OLD."pedidoId" OR NEW."tipo" IS DISTINCT FROM OLD."tipo") THEN
    RAISE EXCEPTION 'El pedido y el tipo de un regalo acordado son inmutables';
  END IF;
  SELECT estado INTO v_estado FROM "Pedido" WHERE id = v_pedido FOR UPDATE;
  IF v_estado IN ('ENTREGADO', 'CANCELADO') THEN
    RAISE EXCEPTION 'Un pedido terminal no admite cambios en los regalos acordados';
  END IF;
  IF sipes_bloque_cerrado(v_pedido, 'LISTA') THEN
    RAISE EXCEPTION 'Los regalos acordados no cambian con la Lista cerrada; reabra la Lista para modificarlos';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_regalo_acordado BEFORE INSERT OR UPDATE OR DELETE ON "RegaloAcordado"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_regalo_acordado();

ALTER TABLE public."RegaloAcordado" ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."RegaloAcordado" TO sipes_app;
CREATE POLICY sipes_app_select ON public."RegaloAcordado" FOR SELECT TO sipes_app USING (true);
CREATE POLICY sipes_app_insert ON public."RegaloAcordado" FOR INSERT TO sipes_app WITH CHECK (true);
CREATE POLICY sipes_app_update ON public."RegaloAcordado" FOR UPDATE TO sipes_app USING (true) WITH CHECK (true);
CREATE POLICY sipes_app_delete ON public."RegaloAcordado" FOR DELETE TO sipes_app USING (true);

-- La entrega del regalo se registra por cantidades, porque una cinta o una banderola también se puede repetir.
DROP TRIGGER trg_validar_entrega_regalo ON "EntregaRegalo";

ALTER TABLE "EntregaRegalo"
  ADD COLUMN "cintasEntregadas" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "banderolasEntregadas" INTEGER NOT NULL DEFAULT 0;
UPDATE "EntregaRegalo" SET
  "cintasEntregadas" = CASE WHEN "cintaEntregada" THEN 1 ELSE 0 END,
  "banderolasEntregadas" = CASE WHEN "banderolaEntregada" THEN 1 ELSE 0 END;
ALTER TABLE "EntregaRegalo"
  DROP CONSTRAINT "entrega_regalo_algo_o_motivo",
  DROP COLUMN "cintaEntregada",
  DROP COLUMN "banderolaEntregada",
  ADD CONSTRAINT "entrega_regalo_cantidades_no_negativas" CHECK ("cintasEntregadas" >= 0 AND "banderolasEntregadas" >= 0),
  ADD CONSTRAINT "entrega_regalo_algo_o_motivo" CHECK (
    "camisetasEntregadas" > 0 OR "cintasEntregadas" > 0 OR "banderolasEntregadas" > 0 OR NULLIF(BTRIM("observaciones"), '') IS NOT NULL
  );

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

-- Un pedido con regalos acordados no se entrega sin registrar la entrega de sus regalos.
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

-- Las medidas y el interruptor del regalo del pedido ya no existen: el regalo se acuerda por tipo y cantidad.
ALTER TABLE "Pedido"
  DROP CONSTRAINT IF EXISTS "pedido_banderola_regalo",
  DROP CONSTRAINT IF EXISTS "pedido_banderola_ancho",
  DROP COLUMN "pideRegalo",
  DROP COLUMN "banderolaRegaloLargoCm",
  DROP COLUMN "banderolaRegaloAnchoCm";
