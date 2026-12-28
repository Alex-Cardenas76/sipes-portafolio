import { sanitizarTexto } from './sanitizar-texto';

describe('sanitizarTexto', () => {
  it('elimina tags HTML simples', () => {
    expect(sanitizarTexto('<b>Hola</b> mundo')).toBe('Hola mundo');
  });

  it('elimina contenido de <script> (deja el texto inerte, sin tags)', () => {
    expect(sanitizarTexto('<script>alert(1)</script>fin')).toBe('alert(1)fin');
  });

  it('elimina tags anidados/rotos usados para evadir un filtro de una sola pasada', () => {
    expect(sanitizarTexto('<<script>script>alert(1)<</script>/script>')).not.toContain('<');
  });

  it('no altera texto plano sin markup', () => {
    expect(sanitizarTexto('Camiseta talla M, cuello redondo')).toBe('Camiseta talla M, cuello redondo');
  });

  it('recorta espacios en los extremos', () => {
    expect(sanitizarTexto('  con espacios  ')).toBe('con espacios');
  });

  it('pasa null y undefined sin tocarlos', () => {
    expect(sanitizarTexto(null)).toBeNull();
    expect(sanitizarTexto(undefined)).toBeUndefined();
  });

  it('preserva acentos y caracteres propios del español', () => {
    expect(sanitizarTexto('Observación: tela Dry Fit, cuello en V')).toBe(
      'Observación: tela Dry Fit, cuello en V',
    );
  });
});
