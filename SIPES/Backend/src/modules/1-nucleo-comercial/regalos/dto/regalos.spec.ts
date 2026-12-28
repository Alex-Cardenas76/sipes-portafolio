import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DefinirRegalosDto } from './regalos.dto';
import { RegalosPedidoRespuesta } from './regalos.respuesta';

async function propiedadesConError(datos: object) {
  const errores = await validate(plainToInstance(DefinirRegalosDto, datos));
  return errores.map((error) => error.property);
}

describe('DefinirRegalosDto', () => {
  it('acepta regalos individuales, repetidos por cantidad, y una lista vacía', async () => {
    expect(await propiedadesConError({ regalos: [{ tipo: 'CAMISETA', cantidad: 2, observaciones: 'WhatsApp' }, { tipo: 'BANDEROLA', cantidad: 1 }] })).toEqual([]);
    expect(await propiedadesConError({ regalos: [] })).toEqual([]);
  });

  it('exige la lista de regalos', async () => {
    expect(await propiedadesConError({})).toContain('regalos');
  });

  it('rechaza un tipo desconocido, una cantidad menor que 1 o una lista de más de 3 tipos', async () => {
    expect(await propiedadesConError({ regalos: [{ tipo: 'LLAVERO', cantidad: 1 }] })).toContain('regalos');
    expect(await propiedadesConError({ regalos: [{ tipo: 'CAMISETA', cantidad: 0 }] })).toContain('regalos');
    expect(await propiedadesConError({ regalos: [{ tipo: 'CAMISETA', cantidad: 1.5 }] })).toContain('regalos');
    const cuatro = ['CAMISETA', 'CINTA_CAPITAN', 'BANDEROLA', 'CAMISETA'].map((tipo) => ({ tipo, cantidad: 1 }));
    expect(await propiedadesConError({ regalos: cuatro })).toContain('regalos');
  });
});

describe('RegalosPedidoRespuesta', () => {
  const resumen = {
    productosDeVenta: 24,
    maximo: 2,
    acordados: [{ tipo: 'CAMISETA' as const, cantidad: 1, observaciones: 'WhatsApp' }],
    totalAcordado: 1,
    camisetasAcordadas: 1,
    camisetasRegistradas: 0,
  };

  it('informa el máximo, lo disponible y la medida fija de la banderola', () => {
    const respuesta = RegalosPedidoRespuesta.desde('ped_1', resumen);

    expect(respuesta).toMatchObject({ pedidoId: 'ped_1', maximo: 2, disponibles: 1, totalAcordado: 1, banderolaLargoCm: 180, banderolaAnchoCm: 100 });
    expect(respuesta.acordados).toEqual([{ tipo: 'CAMISETA', nombre: 'Camiseta', cantidad: 1, observaciones: 'WhatsApp' }]);
  });

  it('avisa que falta la prenda de la camiseta acordada, sin impedir cerrar la Lista', () => {
    const respuesta = RegalosPedidoRespuesta.desde('ped_1', resumen);

    expect(respuesta.advertencias).toEqual(['Se acordaron 1 camiseta de regalo y falta registrar 1 prenda de tipo regalo en la Lista.']);
    expect(respuesta.incumplimientos).toEqual([]);
  });

  it('informa como incumplimiento lo acordado por encima del máximo y no deja disponibles negativos', () => {
    const respuesta = RegalosPedidoRespuesta.desde('ped_1', { ...resumen, productosDeVenta: 12, maximo: 1, totalAcordado: 3, acordados: [{ tipo: 'CINTA_CAPITAN', cantidad: 3, observaciones: null }] });

    expect(respuesta.disponibles).toBe(0);
    expect(respuesta.incumplimientos).toHaveLength(1);
  });
});
