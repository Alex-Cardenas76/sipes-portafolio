import { tipoEvidencia } from './tipo-evidencia';

describe('tipoEvidencia', () => {
  it.each([
    ['storage://sipes-proformas/p/firmada.pdf', 'PDF'],
    ['storage://sipes-proformas/p/captura.PNG', 'IMAGEN'],
    ['storage://sipes-proformas/p/captura.jpg', 'IMAGEN'],
    ['storage://sipes-proformas/p/captura.jpeg', 'IMAGEN'],
    ['storage://sipes-proformas/p/captura.webp', 'IMAGEN'],
  ])('reconoce %s como %s', (referencia, esperado) => {
    expect(tipoEvidencia(referencia)).toBe(esperado);
  });

  it.each([[null], [undefined], [''], ['storage://sipes-proformas/p/archivo.zip'], ['storage://sipes-proformas/p/sin-extension']])(
    'devuelve null para %p',
    (referencia) => {
      expect(tipoEvidencia(referencia)).toBeNull();
    },
  );
});
