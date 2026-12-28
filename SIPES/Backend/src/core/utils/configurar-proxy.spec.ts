import { leerTrustProxy, TrustProxyInvalido } from './configurar-proxy';

describe('leerTrustProxy', () => {
  it('sin valor, false o 0 no confía en ningún proxy', () => {
    expect(leerTrustProxy(undefined)).toBe(false);
    expect(leerTrustProxy('')).toBe(false);
    expect(leerTrustProxy('  ')).toBe(false);
    expect(leerTrustProxy('false')).toBe(false);
    expect(leerTrustProxy('0')).toBe(false);
  });

  it('un entero indica cuántos saltos de proxy son de confianza', () => {
    expect(leerTrustProxy('1')).toBe(1);
    expect(leerTrustProxy(' 2 ')).toBe(2);
  });

  it('acepta atajos de Express, IP y rangos CIDR', () => {
    expect(leerTrustProxy('loopback')).toBe('loopback');
    expect(leerTrustProxy('loopback, 10.0.0.0/8')).toBe('loopback,10.0.0.0/8');
    expect(leerTrustProxy('172.16.0.5')).toBe('172.16.0.5');
    expect(leerTrustProxy('fd00::/8')).toBe('fd00::/8');
  });

  it('rechaza true porque permitiría falsear la IP del cliente', () => {
    expect(() => leerTrustProxy('true')).toThrow(TrustProxyInvalido);
    expect(() => leerTrustProxy('TRUE')).toThrow(/X-Forwarded-For/);
  });

  it('rechaza valores que no son un número ni direcciones', () => {
    expect(() => leerTrustProxy('si')).toThrow(TrustProxyInvalido);
    expect(() => leerTrustProxy('1; drop')).toThrow(TrustProxyInvalido);
    expect(() => leerTrustProxy('10.0.0.1,')).toThrow(TrustProxyInvalido);
  });
});
