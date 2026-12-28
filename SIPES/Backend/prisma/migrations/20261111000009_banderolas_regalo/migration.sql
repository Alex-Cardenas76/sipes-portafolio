-- Banderolas de regalo con referencia del cliente (guía final).
-- 1. BanderolaRegalo: una fila por banderola acordada (numero 1..cantidad del regalo BANDEROLA) con el contenido que llevará y la
--    imagen de referencia que sube Recepción. No pertenece a un bloque: subirla no exige otra confirmación. La referencia queda
--    bloqueada desde que Recepción aprueba la preparación.
-- 2. PreparacionParte.banderolaNumero: la parte técnica de una banderola (tipo BANDEROLA, siempre 180 x 100 cm, sin tela).
-- 3. Enviar a revisión o aprobar una preparación exige, por cada banderola acordada, su referencia y su parte con vista previa.

CREATE TABLE "BanderolaRegalo" (
  "id" TEXT NOT NULL,
  "pedidoId" TEXT NOT NULL,
  "numero" INTEGER NOT NULL,
  "contenido" TEXT,
  "referenciaUrl" TEXT,
  "registradoPorId" TEXT NOT NULL,
  "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "actualizadoEn" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BanderolaRegalo_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "banderola_regalo_numero_positivo" CHECK ("numero" >= 1)
);

CREATE UNIQUE INDEX "BanderolaRegalo_pedidoId_numero_key" ON "BanderolaRegalo"("pedidoId", "numero");
ALTER TABLE "BanderolaRegalo" ADD CONSTRAINT "BanderolaRegalo_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BanderolaRegalo" ADD CONSTRAINT "BanderolaRegalo_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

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

ALTER TABLE public."BanderolaRegalo" ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."BanderolaRegalo" TO sipes_app;
CREATE POLICY sipes_app_select ON public."BanderolaRegalo" FOR SELECT TO sipes_app USING (true);
CREATE POLICY sipes_app_insert ON public."BanderolaRegalo" FOR INSERT TO sipes_app WITH CHECK (true);
CREATE POLICY sipes_app_update ON public."BanderolaRegalo" FOR UPDATE TO sipes_app USING (true) WITH CHECK (true);
CREATE POLICY sipes_app_delete ON public."BanderolaRegalo" FOR DELETE TO sipes_app USING (true);

ALTER TABLE "PreparacionParte" ADD COLUMN "banderolaNumero" INTEGER;
ALTER TABLE "PreparacionParte" DROP CONSTRAINT "parte_tipo_valido";
ALTER TABLE "PreparacionParte" ADD CONSTRAINT "parte_tipo_valido" CHECK (
  ("tipo" = 'TELA' AND "telaValorId" IS NOT NULL) OR ("tipo" = 'RIB' AND "telaValorId" IS NULL) OR ("tipo" = 'BANDEROLA' AND "telaValorId" IS NULL)
);
-- Una banderola queda pendiente de verificación también cuando Recepción cambia su referencia, no solo cuando se hereda.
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

CREATE OR REPLACE FUNCTION sipes_validar_preparacion_partes_estado() RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.formato = 'PARTES' AND NEW.estado IN ('PARA_REVISION', 'APROBADA') AND (TG_OP = 'INSERT' OR OLD.estado IS DISTINCT FROM NEW.estado) THEN
    IF NOT EXISTS (SELECT 1 FROM "PreparacionParte" WHERE "preparacionProduccionId" = NEW.id AND tipo = 'TELA') THEN
      RAISE EXCEPTION 'La preparación requiere al menos una parte de tela';
    END IF;
    IF EXISTS (SELECT 1 FROM "PreparacionParte" WHERE "preparacionProduccionId" = NEW.id AND "imagenPreviewUrl" IS NULL) THEN
      RAISE EXCEPTION 'Cada parte requiere vista previa antes de enviar a revisión';
    END IF;
    IF EXISTS (SELECT 1 FROM "PreparacionParte" WHERE "preparacionProduccionId" = NEW.id AND "pendienteVerificacion") THEN
      RAISE EXCEPTION 'Verifique o corrija las partes heredadas de la preparación anterior antes de enviar a revisión';
    END IF;
    IF EXISTS (
      SELECT 1
      FROM generate_series(1, COALESCE((SELECT "cantidad" FROM "RegaloAcordado" WHERE "pedidoId" = NEW."pedidoId" AND "tipo" = 'BANDEROLA'), 0)) AS banderola(numero)
      WHERE NOT EXISTS (SELECT 1 FROM "BanderolaRegalo" b WHERE b."pedidoId" = NEW."pedidoId" AND b."numero" = banderola.numero AND b."referenciaUrl" IS NOT NULL)
         OR NOT EXISTS (SELECT 1 FROM "PreparacionParte" p WHERE p."preparacionProduccionId" = NEW.id AND p."banderolaNumero" = banderola.numero)
    ) THEN
      RAISE EXCEPTION 'Cada banderola acordada requiere su referencia y su parte de preparación';
    END IF;
  END IF;
  RETURN NEW;
END; $$;
