import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { PrendasService } from './prendas.service';
import { ComposicionProducto, ListaAceptada, resumenDeListaAceptada } from './resumen-aceptado';

const camiseta: ComposicionProducto = { codigo: 'CAMISETA', cantidadCamisetas: 1, cantidadShorts: 0, cantidadParesMedias: 0, cantidadFaldas: 0 };
const kit: ComposicionProducto = { codigo: 'KIT_COMPLETO', cantidadCamisetas: 1, cantidadShorts: 1, cantidadParesMedias: 1, cantidadFaldas: 0 };
const composiciones = [camiseta, kit];

const prendas = (cantidad: number, tipoPrenda: string) => Array.from({ length: cantidad }, () => ({ prendas: [{ tipoPrenda }] }));
const grupo = (codigo: string, contratada: number, participantes: ReturnType<typeof prendas>) => ({ cantidadContratada: contratada, producto: { codigo }, participantes });
const lista = (grupos: ReturnType<typeof grupo>[], regalos: Array<{ tipo: string; cantidad: number }> = []): ListaAceptada => ({ datos: { grupos, regalos } });

describe('resumenDeListaAceptada', () => {
  it('ejemplo del acuerdo: 13 contratadas y una camiseta de regalo se preparan 14', () => {
    const resumen = resumenDeListaAceptada(lista([grupo('CAMISETA', 13, [...prendas(13, 'VENTA'), ...prendas(1, 'OBSEQUIO')])], [{ tipo: 'CAMISETA', cantidad: 1 }]), composiciones);

    expect(resumen.cantidades).toEqual({ contratadas: 13, ventas: 13, regalos: 1, muestras: 0, totalAPreparar: 14 });
    expect(resumen.totalPrendas).toBe(14);
    expect(resumen.regalo).toEqual({ productosDeVenta: 13, maximo: 1, totalAcordado: 1, acordados: [{ tipo: 'CAMISETA', cantidad: 1 }], camisetasRegistradas: 1 });
  });

  it('suma las piezas de cada producto según su composición', () => {
    const resumen = resumenDeListaAceptada(lista([grupo('CAMISETA', 2, prendas(2, 'VENTA')), grupo('KIT_COMPLETO', 3, prendas(3, 'VENTA'))]), composiciones);

    expect(resumen).toMatchObject({ camisetas: 5, shorts: 3, paresMedias: 3, faldas: 0, totalPrendas: 5 });
  });

  it('solo las prendas de regalo que son camisetas sueltas cuentan como camisetas de regalo', () => {
    const resumen = resumenDeListaAceptada(
      lista([grupo('CAMISETA', 12, [...prendas(12, 'VENTA'), ...prendas(1, 'OBSEQUIO')]), grupo('KIT_COMPLETO', 0, prendas(1, 'OBSEQUIO'))]),
      composiciones,
    );

    expect(resumen.regalo.camisetasRegistradas).toBe(1);
  });

  it('ignora los regalos de un tipo desconocido o con cantidad cero', () => {
    const resumen = resumenDeListaAceptada(lista([grupo('CAMISETA', 24, prendas(24, 'VENTA'))], [{ tipo: 'LLAVERO', cantidad: 1 }, { tipo: 'BANDEROLA', cantidad: 0 }, { tipo: 'CINTA_CAPITAN', cantidad: 2 }]), composiciones);

    expect(resumen.regalo).toMatchObject({ totalAcordado: 2, maximo: 2, acordados: [{ tipo: 'CINTA_CAPITAN', cantidad: 2 }] });
  });

  it('un cierre sin grupos da todo en cero', () => {
    expect(resumenDeListaAceptada({}, composiciones)).toMatchObject({ totalPrendas: 0, camisetas: 0, cantidades: { contratadas: 0, totalAPreparar: 0 } });
  });
});

describe('PrendasService.resumenProduccion según la aceptación', () => {
  function crearServicio(aceptada: object | null) {
    const prisma: any = {
      proforma: { findFirst: jest.fn().mockResolvedValue(aceptada) },
      tipoProducto: { findMany: jest.fn().mockResolvedValue(composiciones) },
      pedido: { findUnique: jest.fn().mockResolvedValue({ id: 'ped_1' }) },
      prenda: { findMany: jest.fn().mockResolvedValue(Array.from({ length: 99 }, () => ({ tipoPrenda: 'VENTA', tipoProducto: camiseta }))) },
      regaloAcordado: { findMany: jest.fn().mockResolvedValue([]) },
      grupo: { findMany: jest.fn().mockResolvedValue([{ cantidadContratada: 99 }]) },
    };
    return { prisma, servicio: new PrendasService(prisma, new AuditoriaService(prisma)) };
  }

  it('con una confirmación firmada sale de la versión cerrada de la Lista y no de las prendas vivas', async () => {
    const cerrada = lista([grupo('CAMISETA', 13, [...prendas(13, 'VENTA'), ...prendas(1, 'OBSEQUIO')])]);
    const { prisma, servicio } = crearServicio({ versionBloqueLista: { contenido: cerrada } });

    const resumen = await servicio.resumenProduccion('ped_1');

    expect(resumen.fuente).toBe('ACEPTADA');
    expect(resumen.cantidades).toEqual({ contratadas: 13, ventas: 13, regalos: 1, muestras: 0, totalAPreparar: 14 });
    expect(prisma.prenda.findMany).not.toHaveBeenCalled();
  });

  it('los regalos acordados salen de lo vigente porque la cinta y la banderola cambian fuera de los bloques', async () => {
    const { prisma, servicio } = crearServicio({ versionBloqueLista: { contenido: lista([grupo('CAMISETA', 24, prendas(24, 'VENTA'))]) } });
    prisma.regaloAcordado.findMany.mockResolvedValue([{ tipo: 'BANDEROLA', cantidad: 1 }]);

    const resumen = await servicio.resumenProduccion('ped_1');

    expect(resumen.regalo).toMatchObject({ acordados: [{ tipo: 'BANDEROLA', cantidad: 1 }], totalAcordado: 1, maximo: 2 });
  });

  it('busca solo la confirmación firmada del pedido', async () => {
    const { prisma, servicio } = crearServicio({ versionBloqueLista: { contenido: lista([]) } });

    await servicio.resumenProduccion('ped_1');

    expect(prisma.proforma.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { pedidoId: 'ped_1', tipo: 'CONFIRMACION', estado: 'FIRMADA' } }));
  });

  it('sin aceptación se calcula con las prendas en curso', async () => {
    const { prisma, servicio } = crearServicio(null);

    const resumen = await servicio.resumenProduccion('ped_1');

    expect(resumen.fuente).toBe('EN_CURSO');
    expect(resumen.totalPrendas).toBe(99);
    expect(prisma.tipoProducto.findMany).not.toHaveBeenCalled();
  });
});
