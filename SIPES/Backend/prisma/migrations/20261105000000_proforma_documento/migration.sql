ALTER TABLE "ProformaItem" ADD COLUMN "desglose" JSONB;
ALTER TABLE "Proforma" ADD COLUMN "numeroCotizacion" INTEGER, ADD COLUMN "documentoCongelado" JSONB;
CREATE UNIQUE INDEX "Proforma_numeroCotizacion_key" ON "Proforma"("numeroCotizacion");

CREATE TABLE "ContadorGlobal" (
 "clave" TEXT NOT NULL PRIMARY KEY,
 "valor" INTEGER NOT NULL,
 CONSTRAINT "contador_valor_no_negativo" CHECK ("valor" >= 0)
);

CREATE TABLE "ConfiguracionEmpresa" (
 "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'unica',
 "razonSocial" TEXT NOT NULL,
 "numeroCuenta" TEXT NOT NULL,
 "cci" TEXT NOT NULL,
 "telefono" TEXT NOT NULL,
 "instagram" TEXT NOT NULL,
 "servicioPorDefecto" TEXT NOT NULL,
 "tiempoEntrega" TEXT NOT NULL,
 "inicioProyecto" TEXT NOT NULL,
 "igvPorcentaje" DECIMAL(5,2) NOT NULL DEFAULT 18,
 "igvIncluido" BOOLEAN NOT NULL DEFAULT FALSE,
 "actualizadoPorId" TEXT NOT NULL,
 "actualizadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "configuracion_empresa_unica" CHECK ("id" = 'unica'),
 CONSTRAINT "configuracion_empresa_textos" CHECK (
  NULLIF(BTRIM("razonSocial"), '') IS NOT NULL AND NULLIF(BTRIM("numeroCuenta"), '') IS NOT NULL
  AND NULLIF(BTRIM("cci"), '') IS NOT NULL AND NULLIF(BTRIM("telefono"), '') IS NOT NULL
  AND NULLIF(BTRIM("instagram"), '') IS NOT NULL AND NULLIF(BTRIM("servicioPorDefecto"), '') IS NOT NULL
  AND NULLIF(BTRIM("tiempoEntrega"), '') IS NOT NULL AND NULLIF(BTRIM("inicioProyecto"), '') IS NOT NULL
 ),
 CONSTRAINT "configuracion_empresa_igv_valido" CHECK ("igvPorcentaje" >= 0 AND "igvPorcentaje" <= 100)
);

-- Las proformas emitidas antes de esta migración no se numeran: los triggers de protección impiden modificarlas y
-- el sistema empieza de cero en producción (D-36). El correlativo arranca en 0.
INSERT INTO "ContadorGlobal" ("clave", "valor") VALUES ('proforma_cotizacion', 0);

ALTER TABLE "Proforma"
 ADD CONSTRAINT proforma_numero_positivo CHECK ("numeroCotizacion" IS NULL OR "numeroCotizacion" > 0),
 ADD CONSTRAINT proforma_numero_coherente CHECK (
  (estado = 'BORRADOR' AND "numeroCotizacion" IS NULL AND "documentoCongelado" IS NULL)
  OR estado = 'ANULADA'
  OR (estado NOT IN ('BORRADOR', 'ANULADA')
    AND (("numeroCotizacion" IS NOT NULL AND "documentoCongelado" IS NOT NULL)
      OR ("numeroCotizacion" IS NULL AND "documentoCongelado" IS NULL)))
 );

ALTER TABLE public."ContadorGlobal" ENABLE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE ON TABLE public."ContadorGlobal" TO sipes_app;
CREATE POLICY sipes_app_select ON public."ContadorGlobal" FOR SELECT TO sipes_app USING (true);
CREATE POLICY sipes_app_update ON public."ContadorGlobal" FOR UPDATE TO sipes_app USING (true) WITH CHECK (true);

ALTER TABLE public."ConfiguracionEmpresa" ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON TABLE public."ConfiguracionEmpresa" TO sipes_app;
CREATE POLICY sipes_app_select ON public."ConfiguracionEmpresa" FOR SELECT TO sipes_app USING (true);
CREATE POLICY sipes_app_insert ON public."ConfiguracionEmpresa" FOR INSERT TO sipes_app WITH CHECK (true);
CREATE POLICY sipes_app_update ON public."ConfiguracionEmpresa" FOR UPDATE TO sipes_app USING (true) WITH CHECK (true);
