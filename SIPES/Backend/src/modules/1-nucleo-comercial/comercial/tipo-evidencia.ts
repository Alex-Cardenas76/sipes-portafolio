export type TipoEvidencia = 'PDF' | 'IMAGEN';

const EXTENSIONES_IMAGEN = ['png', 'jpg', 'jpeg', 'webp'];

/** Deduce el formato de la evidencia de aceptación a partir de la extensión de su referencia de almacenamiento. */
export function tipoEvidencia(referencia: string | null | undefined): TipoEvidencia | null {
  const extension = referencia?.split('.').pop()?.toLowerCase();
  if (extension === 'pdf') return 'PDF';
  if (extension && EXTENSIONES_IMAGEN.includes(extension)) return 'IMAGEN';
  return null;
}
