import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { PreparacionService } from './preparacion.service';

const win = { id: 'tela_win', codigo: 'WIN_FRESH', etiqueta: 'Win Fresh' };

const prendaCerrada = (diseno: { id: string; nombre: string }, extra: Record<string, unknown> = {}) => ({ diseno, excepciones: [], ...extra });

function entorno(detalles: Array<{ disenoId: string }> = [], formato = 'PARTES') {
  const preparacion = {
    id: 'prep_1',
    pedidoId: 'ped_1',
    numero: 1,
    estado: 'BORRADOR',
    formato,
    detalles,
    partes: [],
    versionBloqueListaId: 'vl9',
    versionBloqueDisenoId: 'vd9',
    versionBloqueDiseno: { id: 'vd9', numero: 3 },
    versionBloqueLista: { id: 'vl9', numero: 3 },
  };
  const lista = {
    datos: {
      grupos: [
        {
          producto: { codigo: 'CAMISETA' },
          corte: { codigo: 'ENTALLADO', etiqueta: 'Entallado' },
          participantes: [
            { prendas: [prendaCerrada({ id: 'dis_1', nombre: 'Principal' }, { corte: { codigo: 'ENTALLADO', etiqueta: 'Entallado' }, corteEsExcepcion: false })] },
            { prendas: [prendaCerrada({ id: 'dis_2', nombre: 'Secundario' }, { corte: { codigo: 'VARON', etiqueta: 'Varón' }, corteEsExcepcion: true })] },
          ],
        },
      ],
      telaPedido: null,
    },
  };
  const diseno = {
    datos: {
      disenos: [
        { id: 'dis_1', configuracion: [{ atributoCodigo: 'TELA', valorId: win.id, valorCodigo: win.codigo, valorEtiqueta: win.etiqueta }] },
        { id: 'dis_2', configuracion: [{ atributoCodigo: 'TELA', valorId: win.id, valorCodigo: win.codigo, valorEtiqueta: win.etiqueta }] },
      ],
    },
  };
  const prisma: any = {
    preparacionProduccion: { findUnique: jest.fn().mockResolvedValue(preparacion) },
    regaloAcordado: { findFirst: jest.fn().mockResolvedValue(null) },
    banderolaRegalo: { findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn().mockResolvedValue(null) },
    versionBloque: {
      findMany: jest.fn().mockResolvedValue([
        { id: 'vl9', contenido: lista },
        { id: 'vd9', contenido: diseno },
      ]),
    },
    valorAtributo: { findMany: jest.fn().mockResolvedValue([win]) },
    tipoProducto: { findMany: jest.fn().mockResolvedValue([]) },
    // Las prendas y los diseños vivos no se consultan: si el servicio los usara, esta prueba fallaría.
    prenda: { findMany: jest.fn().mockRejectedValue(new Error('no debe leer las prendas vivas')) },
    diseno: { findMany: jest.fn().mockRejectedValue(new Error('no debe leer los diseños vivos')) },
  };
  return { prisma, servicio: new PreparacionService(prisma, new AuditoriaService(prisma), {} as any, {} as any) };
}

describe('PreparacionService.obtener: referencia desde la versión aceptada', () => {
  it('lee las versiones cerradas de Lista y Diseño de la preparación y no las prendas vivas', async () => {
    const { prisma, servicio } = entorno();

    await servicio.obtener('prep_1');

    expect(prisma.versionBloque.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: { in: ['vl9', 'vd9'] } } }));
    expect(prisma.prenda.findMany).not.toHaveBeenCalled();
  });

  it('las telas del pedido salen de la configuración de los diseños cerrados', async () => {
    const { servicio } = entorno();

    expect((await servicio.obtener('prep_1')).telasPedido).toEqual([win]);
  });

  it('en el formato anterior por fichas no se calculan las telas', async () => {
    const { servicio } = entorno([], 'LEGADO');

    expect((await servicio.obtener('prep_1')).telasPedido).toEqual([]);
  });

  it('los diseños pendientes son los de la versión cerrada que aún no tienen detalle', async () => {
    const { servicio } = entorno([{ disenoId: 'dis_1' }], 'LEGADO');

    expect((await servicio.obtener('prep_1')).disenosPendientes).toEqual([{ id: 'dis_2', nombre: 'Secundario' }]);
  });

  it('informa los cortes efectivos de las prendas, con las excepciones', async () => {
    const { servicio } = entorno();

    expect((await servicio.obtener('prep_1')).cortes).toEqual([
      { codigo: 'ENTALLADO', etiqueta: 'Entallado', prendas: 1, excepciones: 0 },
      { codigo: 'VARON', etiqueta: 'Varón', prendas: 1, excepciones: 1 },
    ]);
  });
});
