ALTER TABLE "Usuario"
  ADD COLUMN "invitacionHash" TEXT,
  ADD COLUMN "invitacionExpiraEn" TIMESTAMP(3),
  ADD COLUMN "correoVerificadoEn" TIMESTAMP(3),
  ADD CONSTRAINT "Usuario_invitacion_pendiente_check" CHECK (
    ("invitacionHash" IS NULL AND "invitacionExpiraEn" IS NULL)
    OR ("invitacionHash" IS NOT NULL AND "invitacionExpiraEn" IS NOT NULL AND NOT activo AND "passwordHash" = '')
  );
CREATE UNIQUE INDEX "Usuario_invitacionHash_key" ON "Usuario"("invitacionHash");
