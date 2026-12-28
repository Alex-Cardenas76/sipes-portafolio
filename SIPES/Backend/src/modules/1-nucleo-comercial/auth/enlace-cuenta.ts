import { ServiceUnavailableException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';

export function hashTokenCuenta(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function crearEnlaceCuenta(base: string | undefined, ruta: string) {
  let url: URL;
  try {
    if (!base?.trim()) throw new Error();
    url = new URL(ruta, base.trim());
  } catch {
    throw new ServiceUnavailableException('Configura una URL válida para el frontend.');
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.username || url.password || (url.protocol !== 'https:' && !(local && url.protocol === 'http:'))) {
    throw new ServiceUnavailableException('La URL del frontend debe usar HTTPS.');
  }

  const token = randomBytes(32).toString('hex');
  url.hash = new URLSearchParams({ token }).toString();
  return { hash: hashTokenCuenta(token), url: url.toString() };
}
