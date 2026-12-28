ALTER TABLE "Usuario"
  ADD COLUMN "recuperacionHash" TEXT,
  ADD COLUMN "recuperacionExpiraEn" TIMESTAMP(3),
  ADD COLUMN "versionSesion" INTEGER NOT NULL DEFAULT 0,
  ADD CONSTRAINT "Usuario_recuperacion_datos_check"
    CHECK (("recuperacionHash" IS NULL) = ("recuperacionExpiraEn" IS NULL));

CREATE UNIQUE INDEX "Usuario_recuperacionHash_key" ON "Usuario"("recuperacionHash");
