BEGIN;

-- R-I27: cada tarifa declara sobre qué unidad se multiplica al calcular una proforma
-- automática. PRENDA cobra una vez por prenda (el conjunto completo); CAMISETA cobra una vez
-- por cada camiseta que incluye el producto de la prenda.
CREATE TYPE "BaseTarifa" AS ENUM ('PRENDA', 'CAMISETA');

ALTER TABLE "Tarifa" ADD COLUMN "base" "BaseTarifa" NOT NULL DEFAULT 'PRENDA';

COMMIT;
