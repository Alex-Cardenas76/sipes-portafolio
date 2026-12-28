import { cargarResumenRegalo } from './resumen-regalo';

const producto = (codigo: string, camisetas: number, shorts = 0) => ({ codigo, cantidadCamisetas: camisetas, cantidadShorts: shorts, cantidadParesMedias: 0, cantidadFaldas: 0 });
const camiseta = producto('CAMISETA', 1);
const conjunto = producto('CAMISETA_SHORT', 1, 1);
const prendas = (cantidad: number, tipoPrenda: string, tipoProducto = camiseta) => Array.from({ length: cantidad }, () => ({ tipoPrenda, tipoProducto }));

function dbCon(lista: Array<{ tipoPrenda: string; tipoProducto: typeof camiseta }>, acordados: Array<Record<string, unknown>> = [], pedido: object | null = { id: 'ped_1' }) {
  return {
    pedido: { findUnique: jest.fn().mockResolvedValue(pedido) },
    prenda: { findMany: jest.fn().mockResolvedValue(lista) },
    regaloAcordado: { findMany: jest.fn().mockResolvedValue(acordados) },
  } as any;
}

describe('cargarResumenRegalo', () => {
  it('cuenta como producto cada prenda de venta, sea camiseta, conjunto o kit', async () => {
    const db = dbCon([...prendas(8, 'VENTA'), ...prendas(5, 'VENTA', conjunto)]);

    const resumen = await cargarResumenRegalo(db, 'ped_1');

    expect(resumen?.productosDeVenta).toBe(13);
    expect(resumen?.maximo).toBe(1);
  });

  it('las prendas de regalo no cuentan como productos de venta', async () => {
    const resumen = await cargarResumenRegalo(dbCon([...prendas(11, 'VENTA'), ...prendas(4, 'OBSEQUIO')]), 'ped_1');

    expect(resumen?.productosDeVenta).toBe(11);
    expect(resumen?.maximo).toBe(0);
  });

  it('cuenta como camisetas de regalo solo las prendas de regalo que son camisetas sueltas', async () => {
    const resumen = await cargarResumenRegalo(dbCon([...prendas(24, 'VENTA'), ...prendas(2, 'OBSEQUIO'), ...prendas(1, 'OBSEQUIO', conjunto), ...prendas(1, 'MUESTRA')]), 'ped_1');

    expect(resumen?.camisetasRegistradas).toBe(2);
  });

  it('informa lo acordado, el total y las camisetas acordadas', async () => {
    const acordados = [
      { tipo: 'CAMISETA', cantidad: 2, observaciones: null },
      { tipo: 'BANDEROLA', cantidad: 1, observaciones: 'Grande' },
    ];

    const resumen = await cargarResumenRegalo(dbCon(prendas(36, 'VENTA'), acordados), 'ped_1');

    expect(resumen).toMatchObject({ acordados, totalAcordado: 3, camisetasAcordadas: 2, maximo: 3 });
  });

  it('sin regalos acordados todo queda en cero', async () => {
    const resumen = await cargarResumenRegalo(dbCon([]), 'ped_1');

    expect(resumen).toEqual({ productosDeVenta: 0, maximo: 0, acordados: [], totalAcordado: 0, camisetasAcordadas: 0, camisetasRegistradas: 0 });
  });

  it('un pedido inexistente da null', async () => {
    expect(await cargarResumenRegalo(dbCon([], [], null), 'nada')).toBeNull();
  });
});
