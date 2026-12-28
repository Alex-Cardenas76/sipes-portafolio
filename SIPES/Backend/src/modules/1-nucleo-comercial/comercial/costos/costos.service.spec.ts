import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CostosService } from './costos.service';

const Decimal = Prisma.Decimal;
const actor = { usuarioId: 'usr_rec' };

function costosBase(sobrescribir: Record<string, unknown> = {}) {
  return {
    id: 'cos_1',
    pedidoId: 'ped_1',
    estado: 'BORRADOR',
    subtotal: new Decimal(900),
    advertencias: [],
    versionBloqueDiseno: { id: 'vd1', numero: 1 },
    versionBloqueLista: { id: 'vl2', numero: 2 },
    items: [{ id: 'it_1', pendienteRevision: false }],
    ...sobrescribir,
  };
}

function crearEntorno(costos: Record<string, unknown> = costosBase(), pedido: Record<string, unknown> | null = { estado: 'EN_REVISION' }) {
  const tx: any = {
    bloquePedido: {
      findMany: jest.fn().mockResolvedValue([
        { tipo: 'DISENO', versiones: [{ id: 'vd1', numero: 1 }] },
        { tipo: 'LISTA', versiones: [{ id: 'vl2', numero: 2 }] },
      ]),
    },
    costosPedido: {
      update: jest.fn().mockResolvedValue({}),
      findUniqueOrThrow: jest.fn().mockResolvedValue({ porcentajeAdelanto: new Decimal(50) }),
    },
    costosPedidoItem: { findMany: jest.fn().mockResolvedValue([{ subtotal: new Decimal(1000) }]) },
  };
  const prisma: any = {
    pedido: { findUnique: jest.fn().mockResolvedValue(pedido) },
    costosPedido: { findUnique: jest.fn().mockResolvedValue(costos), findFirst: jest.fn(), findMany: jest.fn() },
  };
  const auditoria: any = { transaccion: jest.fn((_pedido: string, _actor: unknown, operar: (t: unknown) => unknown) => operar(tx)) };
  return { tx, prisma, servicio: new CostosService(prisma, auditoria) };
}

describe('CostosService.confirmar', () => {
  it('confirma los costos con el usuario y la fecha cuando los cierres siguen vigentes', async () => {
    const { servicio, tx } = crearEntorno();

    await servicio.confirmar('cos_1', {}, actor);

    const { where, data } = tx.costosPedido.update.mock.calls[0][0];
    expect(where).toEqual({ id: 'cos_1' });
    expect(data).toMatchObject({ estado: 'CONFIRMADO', confirmadoPorId: 'usr_rec' });
    expect(data.confirmadoEn).toBeInstanceOf(Date);
  });

  it('no confirma mientras haya ajustes pendientes de revisión', async () => {
    const { servicio, tx } = crearEntorno(costosBase({ items: [{ id: 'a', pendienteRevision: true }, { id: 'b', pendienteRevision: true }] }));

    await expect(servicio.confirmar('cos_1', {}, actor)).rejects.toThrow('Hay 2 ajustes pendientes de revisión');
    expect(tx.costosPedido.update).not.toHaveBeenCalled();
  });

  it('exige revisar las advertencias del cálculo', async () => {
    const { servicio } = crearEntorno(costosBase({ advertencias: ['Falta la tarifa de arquero'] }));

    await expect(servicio.confirmar('cos_1', {}, actor)).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.confirmar('cos_1', { advertenciasRevisadas: true }, actor)).resolves.toBeDefined();
  });

  it('no confirma un total que no es mayor que cero', async () => {
    const { servicio } = crearEntorno(costosBase({ subtotal: new Decimal(0) }));

    await expect(servicio.confirmar('cos_1', {}, actor)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('pide recalcular si Lista o Diseño se cerraron de nuevo', async () => {
    const { servicio, tx } = crearEntorno(costosBase({ versionBloqueLista: { id: 'vl1', numero: 1 } }));

    await expect(servicio.confirmar('cos_1', {}, actor)).rejects.toThrow('Los datos del pedido cambiaron');
    expect(tx.costosPedido.update).not.toHaveBeenCalled();
  });

  it('no vuelve a confirmar unos costos ya confirmados', async () => {
    const { servicio } = crearEntorno(costosBase({ estado: 'CONFIRMADO' }));

    await expect(servicio.confirmar('cos_1', {}, actor)).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('CostosService.definirAdelanto', () => {
  it('cambia el porcentaje y el monto del adelanto en una sola actualización', async () => {
    const { servicio, tx } = crearEntorno();

    await servicio.definirAdelanto('cos_1', { porcentajeAdelanto: 60 }, actor);

    expect(tx.costosPedido.update).toHaveBeenCalledTimes(1);
    expect(tx.costosPedido.update).toHaveBeenCalledWith({
      where: { id: 'cos_1' },
      data: { subtotal: new Decimal(1000), porcentajeAdelanto: new Decimal(60), montoAdelantoRequerido: new Decimal(600) },
    });
  });

  it('no cambia el adelanto de unos costos confirmados', async () => {
    const { servicio, tx } = crearEntorno(costosBase({ estado: 'CONFIRMADO' }));

    await expect(servicio.definirAdelanto('cos_1', { porcentajeAdelanto: 60 }, actor)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.costosPedido.update).not.toHaveBeenCalled();
  });
});

describe('CostosService consultas', () => {
  it('el pedido sin costos vigentes responde 404', async () => {
    const { servicio, prisma } = crearEntorno();
    prisma.costosPedido.findFirst.mockResolvedValue(null);

    await expect(servicio.vigente('ped_1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('un pedido inexistente responde 404', async () => {
    const { servicio } = crearEntorno(costosBase(), null);

    await expect(servicio.listar('nada')).rejects.toBeInstanceOf(NotFoundException);
  });
});
