ALTER TABLE "Pedido"
 ADD COLUMN "telaValorId" TEXT,
 ADD COLUMN "pideRegalo" BOOLEAN NOT NULL DEFAULT FALSE,
 ADD COLUMN "banderolaRegaloLargoCm" INTEGER;

ALTER TABLE "Pedido"
 ADD CONSTRAINT "Pedido_telaValorId_fkey" FOREIGN KEY ("telaValorId") REFERENCES "ValorAtributo"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 ADD CONSTRAINT "pedido_banderola_regalo" CHECK (
  "banderolaRegaloLargoCm" IS NULL OR ("pideRegalo" AND "banderolaRegaloLargoCm" >= 180)
 );

CREATE INDEX "Pedido_telaValorId_idx" ON "Pedido"("telaValorId");

GRANT UPDATE ("telaValorId", "pideRegalo", "banderolaRegaloLargoCm") ON TABLE public."Pedido" TO sipes_app;
