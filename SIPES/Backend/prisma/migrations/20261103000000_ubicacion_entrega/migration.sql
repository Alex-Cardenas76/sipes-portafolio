ALTER TABLE "DatosEntrega" ADD COLUMN "departamento" TEXT, ADD COLUMN "provincia" TEXT, ADD COLUMN "agenciaDestino" TEXT;
ALTER TABLE "DatosEntrega" DROP CONSTRAINT datos_entrega_modalidad_coherente;
ALTER TABLE "DatosEntrega" ADD CONSTRAINT datos_entrega_modalidad_coherente CHECK (
  (modalidad = 'RECOJO_EN_LOCAL' AND (("nombreCompleto" IS NULL AND dni IS NULL AND celular IS NULL) OR (NULLIF(BTRIM("nombreCompleto"), '') IS NOT NULL AND COALESCE(dni, '') ~ '^[0-9]{8}$')) AND ciudad IS NULL AND distrito IS NULL AND departamento IS NULL AND provincia IS NULL AND "agenciaDestino" IS NULL AND agencia IS NULL AND referencia IS NULL AND direccion IS NULL)
  OR (modalidad IN ('ENVIO_LOCAL','ENVIO_PROVINCIA') AND NULLIF(BTRIM("nombreCompleto"), '') IS NOT NULL AND NULLIF(BTRIM(dni), '') IS NOT NULL AND NULLIF(BTRIM(celular), '') IS NOT NULL AND NULLIF(BTRIM(agencia), '') IS NOT NULL AND ((NULLIF(BTRIM(departamento), '') IS NOT NULL AND NULLIF(BTRIM(provincia), '') IS NOT NULL AND NULLIF(BTRIM(distrito), '') IS NOT NULL) OR (departamento IS NULL AND provincia IS NULL AND NULLIF(BTRIM(ciudad), '') IS NOT NULL)))
);
