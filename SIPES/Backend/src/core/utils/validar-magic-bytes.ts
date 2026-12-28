/**
 * Validación de contenido real de archivo subido (magic bytes), no solo del
 * nombre/extensión que el cliente puede falsificar libremente.
 *
 * Alcance deliberadamente acotado en dos niveles:
 * 1. Para los formatos de uso diario conocidos (imágenes, PDF, ZIP, TIFF, RAR)
 *    se exige que el contenido coincida con la firma real de ese formato.
 * 2. Para formatos vectoriales propietarios del taller (.cdr, .ai no-PDF) no
 *    se bloquea por firma — su variabilidad entre versiones de software hace
 *    que una firma estricta probablemente rechace archivos legítimos. Se
 *    sigue confiando en la extensión para esos casos, igual que hoy.
 * En ambos casos se rechaza cualquier archivo cuyo contenido real sea HTML,
 * script o ejecutable disfrazado con una extensión permitida — ese es el
 * ataque real que esto cierra (una imagen que en realidad es un .html/.js).
 */

const FIRMAS: Record<string, (buf: Buffer) => boolean> = {
  png: (b) => b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  jpg: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  jpeg: (b) => FIRMAS.jpg(b),
  gif: (b) => b.length >= 4 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38,
  webp: (b) =>
    b.length >= 12 &&
    b.toString('ascii', 0, 4) === 'RIFF' &&
    b.toString('ascii', 8, 12) === 'WEBP',
  pdf: (b) => b.length >= 4 && b.toString('ascii', 0, 4) === '%PDF',
  zip: (b) => b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05 || b[2] === 0x07),
  tif: (b) =>
    b.length >= 4 &&
    ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a && b[3] === 0x00) ||
      (b[0] === 0x4d && b[1] === 0x4d && b[2] === 0x00 && b[3] === 0x2a)),
  tiff: (b) => FIRMAS.tif(b),
  rar: (b) => b.length >= 6 && b.toString('ascii', 0, 4) === 'Rar!',
};

const INDICADORES_SCRIPT_DISFRAZADO = [
  '<!doctype',
  '<html',
  '<script',
  '<?php',
  '#!/',
];

function contenidoEsScriptDisfrazado(buffer: Buffer): boolean {
  const inicio = buffer.subarray(0, 512).toString('utf8').toLowerCase().trimStart();
  return INDICADORES_SCRIPT_DISFRAZADO.some((marca) => inicio.startsWith(marca));
}

/**
 * @returns null si el archivo pasa la validación; un mensaje de error si no.
 */
export function validarMagicBytes(nombreArchivo: string, buffer: Buffer): string | null {
  if (!buffer || buffer.length === 0) {
    return 'El archivo está vacío.';
  }

  if (contenidoEsScriptDisfrazado(buffer)) {
    return 'El contenido del archivo no coincide con un archivo válido (parece HTML/script disfrazado).';
  }

  const extension = nombreArchivo.split('.').pop()?.toLowerCase() ?? '';
  const firma = FIRMAS[extension];
  if (!firma) {
    // Formato sin firma conocida (ej. .cdr, .ai vectorial no-PDF, .csv): se
    // confía en la extensión, como antes. .ai moderno que SÍ es PDF pasa
    // igual porque su extensión real detectada sería pdf-compatible.
    return null;
  }

  if (!firma(buffer)) {
    return `El contenido del archivo no coincide con un ${extension.toUpperCase()} válido.`;
  }

  return null;
}
