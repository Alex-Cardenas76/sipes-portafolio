-- Un CHECK NOT VALID se vuelve a evaluar al actualizar cualquier fila, así que impedía cambiar de estado (o reemplazar al
-- reabrir) los documentos anteriores a los costos. La exigencia pasa a depender de la fecha de creación del documento.
ALTER TABLE "Proforma" DROP CONSTRAINT proforma_exige_costos;
ALTER TABLE "Proforma"
  ADD CONSTRAINT proforma_exige_costos CHECK ("costosId" IS NOT NULL OR "creadoEn" < TIMESTAMP '2026-11-11 00:00:00');
