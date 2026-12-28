import { ConflictException } from '@nestjs/common';
import { MinimosListaService } from './minimos-lista.service';

const MICROFIBRA = { codigo: 'MICROFIBRA', etiqueta: 'Microfibra' };
const camiseta = { codigo: 'CAMISETA', cantidadCamisetas: 1, cantidadShorts: 0, cantidadParesMedias: 0, cantidadFaldas: 0 };
const prenda = (tipoPrenda: string) => ({ tipoPrenda, tipoProducto: camiseta, excepciones: [], diseno: { configuracion: { valores: [{ valor: MICROFIBRA }] } } });
const prendas = (cantidad: number, tipoPrenda = 'VENTA') => Array.from({ length: cantidad }, () => prenda(tipoPrenda));

function transaccion(lista: object[], acordados: Array<{ tipo: string; cantidad: number; observaciones: null }> = []) {
  return {
    pedido: { findUnique: jest.fn().mockResolvedValue({ id: 'ped_1', telaValor: null }) },
    prenda: { findMany: jest.fn().mockResolvedValue(lista) },
    regaloAcordado: { findMany: jest.fn().mockResolvedValue(acordados) },
  } as any;
}

const incumplimientosDe = async (tx: object) => {
  try {
    await new MinimosListaService().exigir(tx as never, 'ped_1');
    return null;
  } catch (error) {
    return (error as ConflictException).getResponse() as { incumplimientos: string[] };
  }
};

describe('MinimosListaService: regalos acordados al cerrar la Lista', () => {
  it('deja cerrar una Lista que cumple los mínimos y no acordó regalos', async () => {
    expect(await incumplimientosDe(transaccion(prendas(12)))).toBeNull();
  });

  it('deja cerrar con los regalos dentro del máximo, aunque falte la prenda de la camiseta acordada (solo es un aviso)', async () => {
    const tx = transaccion(prendas(24), [{ tipo: 'CAMISETA', cantidad: 2, observaciones: null }]);

    expect(await incumplimientosDe(tx)).toBeNull();
  });

  it('impide cerrar si lo acordado supera un regalo por cada 12 productos de venta', async () => {
    const tx = transaccion(prendas(23), [{ tipo: 'CINTA_CAPITAN', cantidad: 1, observaciones: null }, { tipo: 'BANDEROLA', cantidad: 1, observaciones: null }]);

    const respuesta = await incumplimientosDe(tx);

    expect(respuesta?.incumplimientos).toEqual(['Se acordaron 2 regalos y para 23 productos de venta el máximo es 1; revise lo acordado.']);
  });

  it('impide cerrar con más camisetas de regalo registradas que acordadas', async () => {
    const tx = transaccion([...prendas(12), ...prendas(2, 'OBSEQUIO')], [{ tipo: 'CAMISETA', cantidad: 1, observaciones: null }]);

    const respuesta = await incumplimientosDe(tx);

    expect(respuesta?.incumplimientos).toEqual(['Hay 2 camisetas de regalo registradas y solo 1 acordada; acuerde el regalo o quite la prenda.']);
  });

  it('suma los incumplimientos de los mínimos y los de los regalos', async () => {
    const tx = transaccion(prendas(1, 'OBSEQUIO'));

    const respuesta = await incumplimientosDe(tx);

    expect(respuesta?.incumplimientos).toHaveLength(2);
    expect(respuesta?.incumplimientos[0]).toContain('no alcanza el mínimo');
    expect(respuesta?.incumplimientos[1]).toContain('camiseta de regalo registrada');
  });

  it('responde 409 con la lista de incumplimientos', async () => {
    const tx = transaccion(prendas(12), [{ tipo: 'BANDEROLA', cantidad: 2, observaciones: null }]);

    await expect(new MinimosListaService().exigir(tx, 'ped_1')).rejects.toBeInstanceOf(ConflictException);
  });
});
