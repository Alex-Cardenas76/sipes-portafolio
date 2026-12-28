ALTER TABLE public."Cliente"
  ALTER COLUMN "numeroDocumento" DROP NOT NULL,
  ADD CONSTRAINT cliente_documento_obligatorio_segun_tipo CHECK (
    "numeroDocumento" IS NOT NULL OR "tipo" = 'PARTICULAR'
  );
