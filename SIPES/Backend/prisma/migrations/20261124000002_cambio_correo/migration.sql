ALTER TABLE "Usuario"
  ADD COLUMN "correoPendiente" TEXT,
  ADD COLUMN "cambioCorreoHash" TEXT,
  ADD COLUMN "cambioCorreoExpiraEn" TIMESTAMP(3),
  ADD CONSTRAINT "Usuario_cambio_correo_datos_check" CHECK (
    ("correoPendiente" IS NULL AND "cambioCorreoHash" IS NULL AND "cambioCorreoExpiraEn" IS NULL)
    OR ("correoPendiente" IS NOT NULL AND "cambioCorreoHash" IS NOT NULL AND "cambioCorreoExpiraEn" IS NOT NULL)
  );

CREATE UNIQUE INDEX "Usuario_cambioCorreoHash_key" ON "Usuario"("cambioCorreoHash");
