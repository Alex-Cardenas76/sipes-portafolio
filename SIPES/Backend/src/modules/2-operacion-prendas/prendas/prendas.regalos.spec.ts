import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { PrendasService } from './prendas.service';

const camiseta = { codigo: 'CAMISETA', cantidadCamisetas: 1, cantidadShorts: 0, cantidadParesMedias: 0, cantidadFaldas: 0 };
const prendasDeResumen = (cantidad: number, tipoPrenda: string) => Array.from({ length: cantidad }, () => ({ tipoPrenda, tipoProducto: camiseta }));

function crearServicio(productosDeVenta: number, regalosRegistrados: number, acordados: Array<{ tipo: string; cantidad: number; observaciones: null }>, contratadas: number[] = [productosDeVenta]) {
  const prisma: any = {
    pedido: {
      findUnique: jest.fn().mockImplementation(async ({ select }: { select: Record<string, unknown> }) =>
        select.grupos ? { id: 'ped_1', codigo: 'SUB-000001', grupos: [] } : { id: 'ped_1' },
      ),
    },
    prenda: { findMany: jest.fn().mockResolvedValue([...prendasDeResumen(productosDeVenta, 'VENTA'), ...prendasDeResumen(regalosRegistrados, 'OBSEQUIO')]) },
    regaloAcordado: { findMany: jest.fn().mockResolvedValue(acordados) },
    grupo: { findMany: jest.fn().mockResolvedValue(contratadas.map((cantidadContratada) => ({ cantidadContratada }))) },
    proforma: { findFirst: jest.fn().mockResolvedValue(null) },
  };
  return new PrendasService(prisma, new AuditoriaService(prisma));
}

describe('PrendasService.diagnosticoCierreLista: avisos de regalos', () => {
  it('avisa, sin impedir el cierre, que falta registrar la prenda de la camiseta acordada', async () => {
    const servicio = crearServicio(24, 1, [{ tipo: 'CAMISETA', cantidad: 2, observaciones: null }]);

    const diagnostico = await servicio.diagnosticoCierreLista('ped_1');

    expect(diagnostico.avisos).toEqual([
      { codigo: 'REGALO_PENDIENTE', mensaje: 'Se acordaron 2 camisetas de regalo y falta registrar 1 prenda de tipo regalo en la Lista.' },
    ]);
  });

  it('señala como aviso lo que impediría cerrar: regalos sobre el máximo', async () => {
    const servicio = crearServicio(12, 0, [{ tipo: 'BANDEROLA', cantidad: 2, observaciones: null }]);

    const diagnostico = await servicio.diagnosticoCierreLista('ped_1');

    expect(diagnostico.avisos.map((aviso) => aviso.codigo)).toEqual(['REGALO_INCUMPLE']);
  });

  it('sin regalos acordados no hay avisos', async () => {
    expect((await crearServicio(24, 0, []).diagnosticoCierreLista('ped_1')).avisos).toEqual([]);
  });

  it('con cinta y banderola acordadas no pide ninguna prenda', async () => {
    const servicio = crearServicio(24, 0, [{ tipo: 'CINTA_CAPITAN', cantidad: 1, observaciones: null }, { tipo: 'BANDEROLA', cantidad: 1, observaciones: null }]);

    expect((await servicio.diagnosticoCierreLista('ped_1')).avisos).toEqual([]);
  });
});

describe('PrendasService.resumenProduccion: regalos para la preparación', () => {
  it('informa los regalos acordados por tipo y cantidad con el máximo y las camisetas registradas', async () => {
    const servicio = crearServicio(24, 1, [{ tipo: 'CAMISETA', cantidad: 1, observaciones: null }, { tipo: 'CINTA_CAPITAN', cantidad: 1, observaciones: null }]);

    const resumen = await servicio.resumenProduccion('ped_1');

    expect(resumen.regalo).toEqual({
      productosDeVenta: 24,
      maximo: 2,
      totalAcordado: 2,
      acordados: [{ tipo: 'CAMISETA', cantidad: 1 }, { tipo: 'CINTA_CAPITAN', cantidad: 1 }],
      camisetasRegistradas: 1,
    });
  });

  it('ejemplo del acuerdo: 13 camisetas contratadas y una de regalo son 14 por preparar', async () => {
    const servicio = crearServicio(13, 1, [{ tipo: 'CAMISETA', cantidad: 1, observaciones: null }], [13]);

    const resumen = await servicio.resumenProduccion('ped_1');

    expect(resumen.cantidades).toEqual({ contratadas: 13, ventas: 13, regalos: 1, muestras: 0, totalAPreparar: 14 });
    expect(resumen.totalPrendas).toBe(14);
  });

  it('la cantidad contratada suma todos los grupos y la cinta o la banderola no la aumentan', async () => {
    const servicio = crearServicio(24, 0, [{ tipo: 'CINTA_CAPITAN', cantidad: 1, observaciones: null }, { tipo: 'BANDEROLA', cantidad: 1, observaciones: null }], [10, 14]);

    const resumen = await servicio.resumenProduccion('ped_1');

    expect(resumen.cantidades).toEqual({ contratadas: 24, ventas: 24, regalos: 0, muestras: 0, totalAPreparar: 24 });
  });

  it('no filtra las observaciones del acuerdo comercial', async () => {
    const servicio = crearServicio(12, 0, [{ tipo: 'BANDEROLA', cantidad: 1, observaciones: null }]);

    const resumen = await servicio.resumenProduccion('ped_1');

    expect(resumen.regalo.acordados[0]).not.toHaveProperty('observaciones');
  });
});
