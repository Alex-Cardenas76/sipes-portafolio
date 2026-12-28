import { corteEfectivo } from './corte-efectivo';

const entallado = { id: 'val_entallado', codigo: 'ENTALLADO', etiqueta: 'Entallado' };
const excepcionDeCorte = { atributoCodigo: 'CORTE', valorId: 'val_varon', valorCodigo: 'VARON', valorEtiqueta: 'Varón' };
const excepcionDeTela = { atributoCodigo: 'TELA', valorId: 'val_puma', valorCodigo: 'PUMA', valorEtiqueta: 'Puma' };

describe('corteEfectivo', () => {
  it('por defecto la prenda toma el corte de su grupo', () => {
    expect(corteEfectivo([], entallado)).toEqual({ id: 'val_entallado', codigo: 'ENTALLADO', etiqueta: 'Entallado', esExcepcion: false });
  });

  it('una excepción de corte en la prenda reemplaza al del grupo y se marca como excepción', () => {
    expect(corteEfectivo([excepcionDeCorte], entallado)).toEqual({ id: 'val_varon', codigo: 'VARON', etiqueta: 'Varón', esExcepcion: true });
  });

  it('las excepciones de otros atributos no cambian el corte', () => {
    expect(corteEfectivo([excepcionDeTela], entallado)).toMatchObject({ codigo: 'ENTALLADO', esExcepcion: false });
  });

  it('con varias excepciones usa la de corte', () => {
    expect(corteEfectivo([excepcionDeTela, excepcionDeCorte], entallado)?.codigo).toBe('VARON');
  });

  it('sin corte en el grupo y sin excepción no hay corte', () => {
    expect(corteEfectivo([], null)).toBeNull();
    expect(corteEfectivo([excepcionDeTela], undefined)).toBeNull();
  });

  it('una excepción de corte sirve aunque el grupo no tenga corte registrado', () => {
    expect(corteEfectivo([excepcionDeCorte], null)).toMatchObject({ codigo: 'VARON', esExcepcion: true });
  });

  it('un corte sin id (cierres antiguos) no inventa uno', () => {
    expect(corteEfectivo([], { codigo: 'RECTO', etiqueta: 'Recto' })).toEqual({ codigo: 'RECTO', etiqueta: 'Recto', esExcepcion: false });
  });
});
