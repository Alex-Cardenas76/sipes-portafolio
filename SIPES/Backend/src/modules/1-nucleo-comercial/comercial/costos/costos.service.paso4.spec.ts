import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CostosService } from './costos.service';

jest.mock('../entrada-calculo', () => ({
  cargarEntradaCalculo: jest.fn(),
  calcularConEntrada: jest.fn(),
}));
import { calcularConEntrada, cargarEntradaCalculo } from '../entrada-calculo';

const Decimal = Prisma.Decimal;
const actor = { usuarioId: 'usr_rec' };

const ENTRADA = {
  cierres: { diseno: { id: 'vd1', numero: 1 }, lista: { id: 'vl2', numero: 2 } },
  tarifas: [],
};
const BLOQUES_CERRADOS = [
  { tipo: 'DISENO', versiones: [{ id: 'vd1', numero: 1 }] },
  { tipo: 'LISTA', versiones: [{ id: 'vl2', numero: 2 }] },
];

function crearEntorno(estadoPedido = 'EN_REVISION') {
  const tx: any = {
    bloquePedido: { findMany: jest.fn().mockResolvedValue(BLOQUES_CERRADOS) },
    costosPedido: {
      findFirst: jest.fn().mockResolvedValue(null),
      aggregate: jest.fn().mockResolvedValue({ _max: { version: null } }),
      create: jest.fn().mockResolvedValue({ id: 'cos_nuevo' }),
    },
    costosPedidoItem: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    pedido: { findUnique: jest.fn().mockResolvedValue({ estado: estadoPedido }) },
    bloquePedido: { findMany: jest.fn().mockResolvedValue(BLOQUES_CERRADOS) },
    costosPedido: { findUnique: jest.fn().mockResolvedValue({ id: 'cos_nuevo' }), findFirst: jest.fn().mockResolvedValue(null) },
  };
  const auditoria: any = { transaccion: jest.fn((_pedido: string, _actor: unknown, operar: (t: unknown) => unknown) => operar(tx)) };
  return { tx, prisma, servicio: new CostosService(prisma, auditoria) };
}

function itemAnteriorDeBd(sobrescribir: Record<string, unknown> = {}) {
  return {
    id: 'ant_1',
    origen: 'AJUSTE',
    tipo: 'DESCUENTO',
    claveConcepto: 'AJUSTE|1',
    descripcion: 'Descuento autorizado',
    cantidad: 1,
    precioCalculado: null,
    precioUnitario: new Decimal(100),
    subtotal: new Decimal(-100),
    tarifaId: null,
    valorTarifaCongelado: null,
    desglose: null,
    orden: 1,
    motivo: 'Acordado',
    modificadoPorId: 'usr_rec',
    modificadoEn: new Date('2026-11-01T10:00:00Z'),
    ...sobrescribir,
  };
}

beforeEach(() => {
  (cargarEntradaCalculo as jest.Mock).mockResolvedValue(ENTRADA);
  (calcularConEntrada as jest.Mock).mockReturnValue({
    items: [{ tipo: 'PRODUCTO', descripcion: 'Camiseta', cantidad: 10, precioUnitario: 45 }],
    advertencias: ['Falta tarifa'],
  });
});

describe('CostosService.calcular', () => {
  it('crea la primera versión con los conceptos calculados, el adelanto mínimo y las advertencias', async () => {
    const { servicio, tx } = crearEntorno();

    await servicio.calcular('ped_1', {}, actor);

    const { data } = tx.costosPedido.create.mock.calls[0][0];
    expect(data).toMatchObject({ pedidoId: 'ped_1', version: 1, reemplazaAId: null, creadoPorId: 'usr_rec', advertencias: ['Falta tarifa'] });
    expect(data.subtotal.toString()).toBe('450');
    expect(data.porcentajeAdelanto.toString()).toBe('50');
    expect(data.montoAdelantoRequerido.toString()).toBe('225');
    expect(tx.costosPedidoItem.create).toHaveBeenCalledTimes(1);
  });

  it('una versión calculada a nombre de un enlace no tiene usuario autor', async () => {
    const { servicio, tx } = crearEntorno();

    await servicio.calcular('ped_1', {}, { enlaceId: 'enl_1' });

    expect(tx.costosPedido.create.mock.calls[0][0].data.creadoPorId).toBeNull();
  });

  it('rechaza calcular si ya hay costos vigentes', async () => {
    const { servicio, tx } = crearEntorno();
    tx.costosPedido.findFirst.mockResolvedValueOnce({ id: 'cos_vigente' });

    await expect(servicio.calcular('ped_1', {}, actor)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.costosPedido.create).not.toHaveBeenCalled();
  });

  it('rechaza calcular si los cierres cambiaron mientras se calculaba', async () => {
    const { servicio, tx } = crearEntorno();
    (cargarEntradaCalculo as jest.Mock).mockResolvedValue({ ...ENTRADA, cierres: { diseno: { id: 'otro' }, lista: { id: 'vl2' } } });

    await expect(servicio.calcular('ped_1', {}, actor)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.costosPedido.create).not.toHaveBeenCalled();
  });

  it('no calcula costos de un pedido terminal', async () => {
    const { servicio } = crearEntorno('ENTREGADO');

    await expect(servicio.calcular('ped_1', {}, actor)).rejects.toBeInstanceOf(ConflictException);
  });

  it('tras una reapertura reemplaza la versión anterior, hereda su adelanto y deja sus ajustes pendientes', async () => {
    const { servicio, tx } = crearEntorno();
    tx.costosPedido.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'cos_ant', porcentajeAdelanto: new Decimal(60), items: [itemAnteriorDeBd()] });
    tx.costosPedido.aggregate.mockResolvedValue({ _max: { version: 1 } });

    await servicio.calcular('ped_1', {}, actor);

    const { data } = tx.costosPedido.create.mock.calls[0][0];
    expect(data).toMatchObject({ version: 2, reemplazaAId: 'cos_ant' });
    expect(data.porcentajeAdelanto.toString()).toBe('60');
    expect(data.subtotal.toString()).toBe('350');
    expect(data.montoAdelantoRequerido.toString()).toBe('210');
    const creados = tx.costosPedidoItem.create.mock.calls.map(([argumentos]: any) => argumentos.data);
    expect(creados).toHaveLength(2);
    expect(creados[0].pendienteRevision).toBe(false);
    expect(creados[1]).toMatchObject({ origen: 'AJUSTE', pendienteRevision: true, motivo: 'Acordado' });
  });

  it('busca como versión anterior solo la reemplazada que todavía no tiene reemplazo', async () => {
    const { servicio, tx } = crearEntorno();

    await servicio.calcular('ped_1', {}, actor);

    expect(tx.costosPedido.findFirst).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ where: { pedidoId: 'ped_1', estado: 'REEMPLAZADO', reemplazadaPor: null }, orderBy: { version: 'desc' } }),
    );
  });

  it('el porcentaje indicado prevalece sobre el de la versión anterior', async () => {
    const { servicio, tx } = crearEntorno();
    tx.costosPedido.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'cos_ant', porcentajeAdelanto: new Decimal(60), items: [] });

    await servicio.calcular('ped_1', { porcentajeAdelanto: 70 }, actor);

    expect(tx.costosPedido.create.mock.calls[0][0].data.porcentajeAdelanto.toString()).toBe('70');
  });
});

describe('CostosService.calcularTrasCierre', () => {
  it('calcula los costos cuando Lista y Diseño están cerrados y no hay costos vigentes', async () => {
    const { servicio, tx } = crearEntorno();

    const resultado = await servicio.calcularTrasCierre('ped_1', actor);

    expect(resultado).not.toBeNull();
    expect(tx.costosPedido.create).toHaveBeenCalledTimes(1);
  });

  it('no calcula mientras falte cerrar uno de los dos bloques', async () => {
    const { servicio, prisma, tx } = crearEntorno();
    prisma.bloquePedido.findMany.mockResolvedValue([BLOQUES_CERRADOS[1]]);

    await expect(servicio.calcularTrasCierre('ped_1', actor)).resolves.toBeNull();
    expect(tx.costosPedido.create).not.toHaveBeenCalled();
  });

  it('no calcula otra vez si ya hay costos vigentes', async () => {
    const { servicio, prisma, tx } = crearEntorno();
    prisma.costosPedido.findFirst.mockResolvedValue({ id: 'cos_vigente' });

    await expect(servicio.calcularTrasCierre('ped_1', actor)).resolves.toBeNull();
    expect(tx.costosPedido.create).not.toHaveBeenCalled();
  });

  it('un fallo del cálculo no interrumpe el cierre: devuelve null', async () => {
    const { servicio } = crearEntorno();
    (cargarEntradaCalculo as jest.Mock).mockRejectedValue(new Error('Falta la tarifa'));

    await expect(servicio.calcularTrasCierre('ped_1', actor)).resolves.toBeNull();
  });
});
