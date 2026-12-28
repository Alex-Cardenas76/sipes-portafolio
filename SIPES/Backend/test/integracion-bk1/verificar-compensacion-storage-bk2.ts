import { createClient } from '@supabase/supabase-js';
import { DocumentosFuenteService } from '../../src/modules/2-operacion-prendas/documentos-fuente/documentos-fuente.service';
import { FuenteStorageService } from '../../src/modules/2-operacion-prendas/documentos-fuente/fuente-storage.service';

const url = process.env.SUPABASE_URL?.trim();
const clave = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
const bucket = process.env.SUPABASE_FUENTES_BUCKET?.trim() || 'sipes-fuentes';
if (!url || !clave) throw new Error('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.');

async function principal() {
  const archivos = new FuenteStorageService();
  let pathSubido = '';
  const subirReal = archivos.subir.bind(archivos);
  archivos.subir = async (...argumentos: Parameters<FuenteStorageService['subir']>) => {
    const resultado = await subirReal(...argumentos);
    pathSubido = resultado.path;
    return resultado;
  };

  const prisma = {
    pedido: { findUnique: async () => ({ id: 'pedido-compensacion' }) },
  };
  const auditoria = {
    transaccion: async () => { throw new Error('RECHAZO_DB_SIMULADO'); },
  };
  const servicio = new DocumentosFuenteService(prisma as never, archivos, auditoria as never);
  const file = {
    originalname: 'lista-compensacion.pdf',
    mimetype: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\nPrueba de compensación\n%%EOF'),
  } as Express.Multer.File;
  file.size = file.buffer.length;

  let rechazoCorrecto = false;
  try {
    await servicio.guardar('pedido-compensacion', file, 'usuario-prueba');
  } catch (error) {
    rechazoCorrecto = error instanceof Error && error.message === 'RECHAZO_DB_SIMULADO';
  }
  if (!rechazoCorrecto || !pathSubido) throw new Error('No se reprodujo el rechazo posterior a la subida.');

  const cliente = createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } });
  const descarga = await cliente.storage.from(bucket).download(pathSubido);
  if (!descarga.error) {
    await cliente.storage.from(bucket).remove([pathSubido]);
    throw new Error('El archivo quedó almacenado después del rechazo de base de datos.');
  }

  console.log('OK: Storage subió, la base rechazó y la limpieza compensatoria retiró el archivo real.');
}

principal().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
