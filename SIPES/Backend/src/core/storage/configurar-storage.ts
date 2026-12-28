import { ServiceUnavailableException } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

export type StorageConfigurado = {
  bucket: string;
  cliente: SupabaseClient | null;
};

/**
 * Construye el cliente privilegiado que solo usa el backend. Si faltan ambas
 * credenciales, el módulo puede iniciar y responderá 503 al intentar usar
 * Storage. Una configuración parcial o mal formada se rechaza de inmediato.
 */
export function configurarStorage(
  variableBucket:
    | 'SUPABASE_FUENTES_BUCKET'
    | 'SUPABASE_MOCKUPS_BUCKET'
    | 'SUPABASE_PROFORMAS_BUCKET'
    | 'SUPABASE_TALLER_BUCKET',
  bucketPredeterminado: string,
): StorageConfigurado {
  const url = process.env.SUPABASE_URL?.trim();
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const bucket = process.env[variableBucket]?.trim() || bucketPredeterminado;

  if (!url && !clave) return { bucket, cliente: null };
  if (!url || !clave) {
    throw new ServiceUnavailableException(
      'SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY deben configurarse juntas en el backend.',
    );
  }

  let destino: URL;
  try {
    destino = new URL(url);
  } catch {
    throw new ServiceUnavailableException('SUPABASE_URL no es una URL válida.');
  }
  if (!['https:', 'http:'].includes(destino.protocol)) {
    throw new ServiceUnavailableException('SUPABASE_URL debe utilizar HTTP o HTTPS.');
  }
  if (!bucket || bucket.includes('/') || bucket.includes('\\')) {
    throw new ServiceUnavailableException(`${variableBucket} no contiene un nombre de bucket válido.`);
  }

  return {
    bucket,
    cliente: createClient(destino.toString().replace(/\/$/, ''), clave, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    }),
  };
}
