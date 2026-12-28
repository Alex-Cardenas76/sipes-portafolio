ALTER TABLE "DatosEntrega" DROP CONSTRAINT "datos_entrega_pago_envio_valido";
ALTER TABLE "DatosEntrega" ADD CONSTRAINT "datos_entrega_pago_envio_valido" CHECK ("pagoEnvio" IS NULL OR "pagoEnvio" IN ('DESTINATARIO', 'SUBLITEX', 'PAGADO'));
