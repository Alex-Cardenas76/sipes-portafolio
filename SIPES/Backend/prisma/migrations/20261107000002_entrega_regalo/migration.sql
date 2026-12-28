CREATE TABLE "EntregaRegalo" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "pedidoId" TEXT NOT NULL,
 "camisetasEntregadas" INTEGER NOT NULL,
 "cintaEntregada" BOOLEAN NOT NULL,
 "banderolaEntregada" BOOLEAN NOT NULL,
 "observaciones" TEXT,
 "registradoPorId" TEXT NOT NULL,
 "registradoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "actualizadoEn" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "entrega_regalo_camisetas_no_negativas" CHECK ("camisetasEntregadas" >= 0),
 CONSTRAINT "entrega_regalo_algo_o_motivo" CHECK (
  "camisetasEntregadas" > 0 OR "cintaEntregada" OR "banderolaEntregada" OR NULLIF(BTRIM("observaciones"), '') IS NOT NULL
 )
);

CREATE UNIQUE INDEX "EntregaRegalo_pedidoId_key" ON "EntregaRegalo"("pedidoId");

ALTER TABLE "EntregaRegalo"
 ADD CONSTRAINT "EntregaRegalo_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE public."EntregaRegalo" ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON TABLE public."EntregaRegalo" TO sipes_app;
CREATE POLICY sipes_app_select ON public."EntregaRegalo" FOR SELECT TO sipes_app USING (true);
CREATE POLICY sipes_app_insert ON public."EntregaRegalo" FOR INSERT TO sipes_app WITH CHECK (true);
CREATE POLICY sipes_app_update ON public."EntregaRegalo" FOR UPDATE TO sipes_app USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION sipes_validar_entrega_regalo() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE v_estado "EstadoPedido"; v_pide BOOLEAN;
BEGIN
  SELECT estado, "pideRegalo" INTO v_estado, v_pide FROM "Pedido" WHERE id = NEW."pedidoId" FOR UPDATE;
  IF v_estado IN ('ENTREGADO', 'CANCELADO') THEN RAISE EXCEPTION 'Un pedido terminal no admite cambios de entrega'; END IF;
  IF NOT v_pide THEN RAISE EXCEPTION 'El pedido no pide regalo y no admite el registro de su entrega'; END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_entrega_regalo BEFORE INSERT OR UPDATE ON "EntregaRegalo"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_entrega_regalo();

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
    IF NEW."pideRegalo" AND NOT EXISTS (SELECT 1 FROM "EntregaRegalo" WHERE "pedidoId" = NEW.id) THEN
      RAISE EXCEPTION 'Un pedido que pide regalo no admite la entrega sin registrar la entrega del regalo';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
