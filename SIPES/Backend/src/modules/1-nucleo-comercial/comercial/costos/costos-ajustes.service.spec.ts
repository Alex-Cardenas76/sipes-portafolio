import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CostosAjustesService } from './costos-ajustes.service';

const Decimal = Prisma.Decimal;
const actor = { usuarioId: 'usr_rec' };

function itemSistema(sobrescribir: Record<string, unknown> = {}) {
  return {
    id: 'it_sis',
    origen: 'SISTEMA',
    tipo: 'PRODUCTO',
    cantidad: 10,
    descripcion: 'Camiseta',
    precioCalculado: new Decimal(45),
    precioUnitario: new Decimal(45),
    motivo: null,
    pendienteRevision: false,
    orden: 0,
    ...sobrescribir,
  };
}

function itemAjuste(sobrescribir: Record<string, unknown> = {}) {
  return {
    id: 'it_aju',
    origen: 'AJUSTE',
    tipo: 'DESCUENTO',
    cantidad: 1,
    descripcion: 'Descuento',
    precioCalculado: null,
    precioUnitario: new Decimal(50),
    motivo: 'Acordado',
    pendienteRevision: false,
    orden: 1,
    ...sobrescribir,
  };
}

function crearEntorno(items: Array<Record<string, unknown>>, estado = 'BORRADOR') {
  const costos = { id: 'cos_1', pedidoId: 'ped_1', estado, items };
  const tx: any = {
    costosPedidoItem: {
      create: jest.fn().mockResolvedValue({ id: 'nuevo' }),
      update: jest.fn().mockResolvedValue({}),
      delete: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue([{ subtotal: new Decimal(450) }, { subtotal: new Decimal(-50) }]),
    },
    costosPedido: {
      findUniqueOrThrow: jest.fn().mockResolvedValue({ porcentajeAdelanto: new Decimal(50) }),
      update: jest.fn().mockResolvedValue({}),
    },
  };
  const prisma: any = { costosPedido: { findUnique: jest.fn().mockResolvedValue(costos) } };
  const auditoria: any = { transaccion: jest.fn((_pedido: string, _actor: unknown, operar: (t: unknown) => unknown) => operar(tx)) };
  return { tx, auditoria, servicio: new CostosAjustesService(prisma, auditoria) };
}

describe('CostosAjustesService.agregar', () => {
  const dto = { tipo: 'DESCUENTO' as const, descripcion: ' Descuento autorizado ', cantidad: 1, precioUnitario: 50, motivo: ' Acordado por WhatsApp ' };

  it('guarda el descuento con importe negativo, motivo y autor, y recalcula los totales', async () => {
    const { servicio, tx } = crearEntorno([itemSistema()]);

    await servicio.agregar('cos_1', dto, actor);

    const { data } = tx.costosPedidoItem.create.mock.calls[0][0];
    expect(data).toMatchObject({ origen: 'AJUSTE', tipo: 'DESCUENTO', descripcion: 'Descuento autorizado', motivo: 'Acordado por WhatsApp', modificadoPorId: 'usr_rec', orden: 1 });
    expect(data.subtotal.toString()).toBe('-50');
    expect(data.claveConcepto).toMatch(/^AJUSTE\|/);
    expect(tx.costosPedido.update).toHaveBeenCalledWith({
      where: { id: 'cos_1' },
      data: { subtotal: new Decimal(400), porcentajeAdelanto: new Decimal(50), montoAdelantoRequerido: new Decimal(200) },
    });
  });

  it('pasa el motivo a la auditoría', async () => {
    const { servicio, auditoria } = crearEntorno([itemSistema()]);

    await servicio.agregar('cos_1', dto, actor);

    expect(auditoria.transaccion).toHaveBeenCalledWith('ped_1', actor, expect.any(Function), 'Acordado por WhatsApp');
  });

  it('rechaza costos que no están en BORRADOR', async () => {
    const { servicio, tx } = crearEntorno([itemSistema()], 'CONFIRMADO');

    await expect(servicio.agregar('cos_1', dto, actor)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.costosPedidoItem.create).not.toHaveBeenCalled();
  });
});

describe('CostosAjustesService.editar', () => {
  it('un concepto calculado no admite cambiar la cantidad ni la descripción', async () => {
    const { servicio } = crearEntorno([itemSistema()]);

    await expect(servicio.editar('cos_1', 'it_sis', { cantidad: 5 }, actor)).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.editar('cos_1', 'it_sis', { descripcion: 'Otra' }, actor)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('un precio distinto del calculado exige motivo', async () => {
    const { servicio, tx } = crearEntorno([itemSistema()]);

    await expect(servicio.editar('cos_1', 'it_sis', { precioUnitario: 40 }, actor)).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.costosPedidoItem.update).not.toHaveBeenCalled();
  });

  it('con motivo guarda el precio acordado, quién lo cambió y resuelve la revisión', async () => {
    const { servicio, tx } = crearEntorno([itemSistema({ pendienteRevision: true, precioAnterior: new Decimal(30) })]);

    await servicio.editar('cos_1', 'it_sis', { precioUnitario: 40, motivo: 'Volumen' }, actor);

    const { data } = tx.costosPedidoItem.update.mock.calls[0][0];
    expect(data).toMatchObject({ motivo: 'Volumen', modificadoPorId: 'usr_rec', pendienteRevision: false, precioAnterior: null });
    expect(data.precioUnitario.toString()).toBe('40');
    expect(data.subtotal.toString()).toBe('400');
  });

  it('volver al precio calculado limpia el motivo y el autor sin pedir motivo', async () => {
    const { servicio, tx } = crearEntorno([itemSistema({ precioUnitario: new Decimal(40), motivo: 'Volumen' })]);

    await servicio.editar('cos_1', 'it_sis', { precioUnitario: 45 }, actor);

    expect(tx.costosPedidoItem.update.mock.calls[0][0].data).toMatchObject({ motivo: null, modificadoPorId: null, modificadoEn: null });
  });

  it('un ajuste a mano admite cambiar descripción y cantidad conservando su motivo', async () => {
    const { servicio, tx } = crearEntorno([itemSistema(), itemAjuste()]);

    await servicio.editar('cos_1', 'it_aju', { cantidad: 2, descripcion: 'Descuento mayor' }, actor);

    const { data } = tx.costosPedidoItem.update.mock.calls[0][0];
    expect(data).toMatchObject({ cantidad: 2, descripcion: 'Descuento mayor', motivo: 'Acordado' });
    expect(data.subtotal.toString()).toBe('-100');
  });

  it('exige indicar al menos un campo', async () => {
    const { servicio } = crearEntorno([itemSistema()]);

    await expect(servicio.editar('cos_1', 'it_sis', {}, actor)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('un ítem de otra versión responde 404', async () => {
    const { servicio } = crearEntorno([itemSistema()]);

    await expect(servicio.editar('cos_1', 'ajeno', { precioUnitario: 1, motivo: 'x' }, actor)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('CostosAjustesService.mantener', () => {
  it('marca el ajuste como revisado sin cambiar su importe', async () => {
    const { servicio, tx } = crearEntorno([itemAjuste({ pendienteRevision: true, precioAnterior: new Decimal(60) })]);

    await servicio.mantener('cos_1', 'it_aju', actor);

    expect(tx.costosPedidoItem.update).toHaveBeenCalledWith({ where: { id: 'it_aju' }, data: { pendienteRevision: false, precioAnterior: null } });
  });

  it('rechaza un ítem que no está pendiente', async () => {
    const { servicio } = crearEntorno([itemAjuste()]);

    await expect(servicio.mantener('cos_1', 'it_aju', actor)).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('CostosAjustesService.quitar', () => {
  it('elimina un ajuste a mano con su motivo y recalcula los totales', async () => {
    const { servicio, tx, auditoria } = crearEntorno([itemSistema(), itemAjuste()]);

    await servicio.quitar('cos_1', 'it_aju', { motivo: ' Ya no aplica ' }, actor);

    expect(tx.costosPedidoItem.delete).toHaveBeenCalledWith({ where: { id: 'it_aju' } });
    expect(tx.costosPedido.update).toHaveBeenCalled();
    expect(auditoria.transaccion).toHaveBeenCalledWith('ped_1', actor, expect.any(Function), 'Ya no aplica');
  });

  it('en un concepto calculado quita solo el precio acordado y vuelve al precio calculado', async () => {
    const { servicio, tx } = crearEntorno([itemSistema({ precioUnitario: new Decimal(40), motivo: 'Volumen', pendienteRevision: true, precioAnterior: new Decimal(40) })]);

    await servicio.quitar('cos_1', 'it_sis', { motivo: 'Ya no aplica' }, actor);

    expect(tx.costosPedidoItem.delete).not.toHaveBeenCalled();
    const { where, data } = tx.costosPedidoItem.update.mock.calls[0][0];
    expect(where).toEqual({ id: 'it_sis' });
    expect(data).toMatchObject({ motivo: null, modificadoPorId: null, modificadoEn: null, pendienteRevision: false, precioAnterior: null });
    expect(data.precioUnitario.toString()).toBe('45');
    expect(data.subtotal.toString()).toBe('450');
    expect(tx.costosPedido.update).toHaveBeenCalled();
  });

  it('un concepto calculado sin precio acordado no se quita', async () => {
    const { servicio, tx } = crearEntorno([itemSistema()]);

    await expect(servicio.quitar('cos_1', 'it_sis', { motivo: 'x' }, actor)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.costosPedidoItem.delete).not.toHaveBeenCalled();
  });
});
