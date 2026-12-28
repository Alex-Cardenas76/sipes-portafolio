-- Un descuento autorizado en los costos pasa tal cual a la proforma y a la confirmación.
ALTER TYPE "TipoItemProforma" ADD VALUE IF NOT EXISTS 'DESCUENTO';
