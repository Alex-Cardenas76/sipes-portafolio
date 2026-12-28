const ATAJOS_EXPRESS = new Set(['loopback', 'linklocal', 'uniquelocal']);
const DIRECCION_O_RANGO = /^[0-9a-fA-F:.]+(\/\d{1,3})?$/;

export class TrustProxyInvalido extends Error {}

/**
 * Interpreta TRUST_PROXY para Express. Sin valor, "false" o "0" no se confía en
 * ningún proxy y `req.ip` es la dirección del socket. Un entero N confía en los N
 * saltos más cercanos al servidor. También admite atajos de Express (loopback,
 * linklocal, uniquelocal), IP o rangos CIDR separados por comas. "true" se rechaza
 * porque haría confiable cualquier cabecera X-Forwarded-For enviada por el cliente.
 */
export function leerTrustProxy(valor: string | undefined): number | string | false {
  const texto = (valor ?? '').trim();
  if (!texto || texto.toLowerCase() === 'false' || texto === '0') return false;
  if (/^\d+$/.test(texto)) return Number(texto);
  if (texto.toLowerCase() === 'true') {
    throw new TrustProxyInvalido(
      'TRUST_PROXY=true confía en cualquier X-Forwarded-For y permite falsear la IP del límite de peticiones; indica el número de proxies (por ejemplo 1) o sus direcciones.',
    );
  }
  const partes = texto.split(',').map((parte) => parte.trim());
  const validas = partes.every((parte) => ATAJOS_EXPRESS.has(parte.toLowerCase()) || DIRECCION_O_RANGO.test(parte));
  if (!validas) {
    throw new TrustProxyInvalido(
      'TRUST_PROXY debe ser un número de proxies, loopback, linklocal, uniquelocal o direcciones IP o rangos CIDR separados por comas.',
    );
  }
  return partes.join(',');
}
