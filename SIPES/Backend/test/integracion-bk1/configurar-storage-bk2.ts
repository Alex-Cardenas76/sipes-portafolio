import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'crypto';

const url = process.env.SUPABASE_URL?.trim();
const clave = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_KEY)?.trim();
if (!url || !clave) throw new Error('Faltan SUPABASE_URL y la clave privada de Storage.');

const cliente = createClient(url, clave, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const buckets = [
  {
    id: 'sipes-mockups',
    fileSizeLimit: 10 * 1024 * 1024,
    allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
    prueba: { extension: 'png', mime: 'image/png', contenido: Buffer.from('89504e470d0a1a0a00000000', 'hex') },
  },
  {
    id: 'sipes-fuentes',
    fileSizeLimit: 20 * 1024 * 1024,
    allowedMimeTypes: [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'text/csv',
      'application/csv',
      'text/plain',
      'image/png',
      'image/jpeg',
      'image/webp',
    ],
    prueba: { extension: 'pdf', mime: 'application/pdf', contenido: Buffer.from('%PDF-1.4\n%%EOF') },
  },
] as const;

async function configurar() {
  for (const bucket of buckets) {
    const opciones = {
      public: false,
      fileSizeLimit: bucket.fileSizeLimit,
      allowedMimeTypes: [...bucket.allowedMimeTypes],
    };
    const actual = await cliente.storage.getBucket(bucket.id);
    const operacion = actual.data
      ? await cliente.storage.updateBucket(bucket.id, opciones)
      : await cliente.storage.createBucket(bucket.id, opciones);
    if (operacion.error) throw new Error(`${bucket.id}: ${operacion.error.message}`);

    const verificado = await cliente.storage.getBucket(bucket.id);
    if (verificado.error || !verificado.data) throw new Error(`${bucket.id}: no se pudo verificar.`);
    if (verificado.data.public) throw new Error(`${bucket.id}: quedó público.`);
    if (verificado.data.file_size_limit !== bucket.fileSizeLimit) {
      throw new Error(`${bucket.id}: límite distinto del esperado.`);
    }

    const path = `verificacion/${randomBytes(12).toString('hex')}.${bucket.prueba.extension}`;
    const subida = await cliente.storage.from(bucket.id).upload(path, bucket.prueba.contenido, {
      contentType: bucket.prueba.mime,
      upsert: false,
    });
    if (subida.error) throw new Error(`${bucket.id}: falló la subida: ${subida.error.message}`);
    try {
      const firma = await cliente.storage.from(bucket.id).createSignedUrl(path, 60);
      if (firma.error || !firma.data?.signedUrl) throw new Error(`${bucket.id}: no generó URL firmada.`);
    } finally {
      const retiro = await cliente.storage.from(bucket.id).remove([path]);
      if (retiro.error) throw new Error(`${bucket.id}: no se pudo retirar el archivo de prueba.`);
    }

    const pathMime = `verificacion/${randomBytes(12).toString('hex')}.bin`;
    const mimeInvalido = await cliente.storage.from(bucket.id).upload(pathMime, Buffer.from('invalido'), {
      contentType: 'application/octet-stream',
      upsert: false,
    });
    if (!mimeInvalido.error) {
      await cliente.storage.from(bucket.id).remove([pathMime]);
      throw new Error(`${bucket.id}: aceptó un MIME no permitido.`);
    }

    const pathGrande = `verificacion/${randomBytes(12).toString('hex')}.${bucket.prueba.extension}`;
    const excedido = await cliente.storage.from(bucket.id).upload(
      pathGrande,
      Buffer.alloc(bucket.fileSizeLimit + 1),
      { contentType: bucket.prueba.mime, upsert: false },
    );
    if (!excedido.error) {
      await cliente.storage.from(bucket.id).remove([pathGrande]);
      throw new Error(`${bucket.id}: aceptó un archivo mayor que su límite.`);
    }
    console.log(`OK: ${bucket.id} privado, límite ${bucket.fileSizeLimit} bytes y ciclo real verificado.`);
  }
}

configurar().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
