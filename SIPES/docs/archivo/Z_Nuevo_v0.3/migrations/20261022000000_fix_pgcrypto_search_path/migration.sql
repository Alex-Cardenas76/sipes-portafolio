BEGIN;

-- Supabase instala pgcrypto en el esquema extensions. Las funciones mantienen
-- un search_path fijo y agregan solo ese esquema confiable para resolver digest().
ALTER FUNCTION sipes_cerrar_bloque(
  TEXT, "TipoBloque", "CanalCierre", TEXT, TEXT, JSONB, TEXT
) SET search_path = public, extensions, pg_temp;

ALTER FUNCTION sipes_intentar_cierre_comercial(TEXT)
  SET search_path = public, extensions, pg_temp;

COMMIT;
