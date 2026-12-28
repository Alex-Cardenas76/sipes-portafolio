import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { EntregaService } from './entrega.service';

const actor = { usuarioId: 'usr_rec' };
const envio = {
  modalidad: 'ENVIO_PROVINCIA' as const,
  nombreCompleto: 'Julio Soto',
  dni: '29575451',
  celular: '935100596',
  ciudad: 'Sullana',
  departamento: 'Piura', provincia: 'Sullana', distrito: 'Sullana',
  agencia: 'SHALOM',
  referencia: 'Frente al mercado',
  correo: 'julio@correo.com',
};

function crearEntorno() {
  const tx: any = {
    datosEntrega: { findUnique: jest.fn(), create: jest.fn().mockResolvedValue({ id: 'ent_1' }), update: jest.fn() },
    pedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'EN_DISENO', claveEntregadaEn: null }), update: jest.fn().mockResolvedValue({}) },
    bloquePedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'ABIERTO' }) },
    proforma: { findFirst: jest.fn() },
    pago: { aggregate: jest.fn() },
    registroCambio: { create: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'ped_1' }]),
  };
  const prisma: any = {
    pedido: { findUnique: jest.fn().mockResolvedValue({ id: 'ped_1', numeroGuia: null, claveEntregadaEn: null }) },
    datosEntrega: { findUnique: jest.fn().mockResolvedValue({ id: 'ent_1', modalidad: 'ENVIO_PROVINCIA' }) },
    registroCambio: { create: jest.fn() },
    $transaction: jest.fn((operar: any) => operar(tx)),
  };
  return { tx, prisma, servicio: new EntregaService(prisma, new AuditoriaService(prisma)) };
}

describe('EntregaService: dirección y código de recojo', () => {
  it('guarda la dirección y el código de recojo en un envío', async () => {
    const { servicio, tx } = crearEntorno();
    tx.datosEntrega.findUnique.mockResolvedValue(null);

    await servicio.guardar('ped_1', { ...envio, direccion: ' Jr. Bellavista 120 ', codigoRecojo: '1212' }, actor);

    expect(tx.datosEntrega.create.mock.calls[0][0].data).toMatchObject({ direccion: 'Jr. Bellavista 120', codigoRecojo: '1212' });
  });

  it('el envío no exige correo, pero si se envía debe guardarse', async () => {
    const { servicio, tx } = crearEntorno();
    tx.datosEntrega.findUnique.mockResolvedValue(null);

    await servicio.guardar('ped_1', { ...envio, correo: undefined }, actor);
    expect(tx.datosEntrega.create.mock.calls[0][0].data.correo).toBeNull();

    await servicio.guardar('ped_1', envio, actor);
    expect(tx.datosEntrega.create.mock.calls[1][0].data.correo).toBe('julio@correo.com');
  });

  it('el correo es opcional también en recojo en local', async () => {
    const { servicio, tx } = crearEntorno();
    await servicio.guardar('ped_1', { modalidad: 'RECOJO_EN_LOCAL', nombreCompleto: 'Ana Ruiz', dni: '12345678', correo: 'a@b.com' }, actor);
    expect(tx.datosEntrega.create.mock.calls[0][0].data.correo).toBe('a@b.com');
  });

  it('el recojo exige persona autorizada y no admite código nuevo ni dirección', async () => {
    const { servicio, tx } = crearEntorno();
    tx.datosEntrega.findUnique.mockResolvedValue(null);
    const recojo = { modalidad: 'RECOJO_EN_LOCAL' as const, nombreCompleto: 'Ana Ruiz', dni: '12345678' };
    await servicio.guardar('ped_1', recojo, actor);
    expect(tx.datosEntrega.create.mock.calls[0][0].data).toMatchObject({ direccion: null, codigoRecojo: null, nombreCompleto: 'Ana Ruiz' });
    await expect(servicio.guardar('ped_1', { ...recojo, codigoRecojo: '4455' }, actor)).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.guardar('ped_1', { ...recojo, direccion: 'Calle 1' }, actor)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('la consulta incluye la guía y la entrega de la clave del pedido', async () => {
    const { servicio, prisma } = crearEntorno();
    prisma.pedido.findUnique.mockResolvedValue({ numeroGuia: 'G-77', claveEntregadaEn: new Date('2026-10-20T10:00:00Z') });

    const entrega = await servicio.obtener('ped_1');

    expect(entrega).toMatchObject({ id: 'ent_1', numeroGuia: 'G-77' });
    expect(entrega.claveEntregadaEn).toEqual(new Date('2026-10-20T10:00:00Z'));
  });
});

describe('EntregaService.registrarGuia', () => {
  it('guarda la guía en un envío', async () => {
    const { servicio, tx } = crearEntorno();
    tx.pedido.findUnique.mockResolvedValue({ estado: 'LISTO_PARA_ENTREGA', claveEntregadaEn: null });
    tx.datosEntrega.findUnique.mockResolvedValue({ modalidad: 'ENVIO_PROVINCIA' });

    await servicio.registrarGuia('ped_1', ' 5521-889034 ', actor);

    expect(tx.pedido.update.mock.calls[0][0]).toMatchObject({ where: { id: 'ped_1' }, data: { numeroGuia: '5521-889034' } });
  });

  it('rechaza una guía vacía, un recojo en local y un pedido sin datos de entrega', async () => {
    const { servicio, tx } = crearEntorno();
    tx.pedido.findUnique.mockResolvedValue({ estado: 'EN_PRODUCCION', claveEntregadaEn: null });

    await expect(servicio.registrarGuia('ped_1', '   ', actor)).rejects.toThrow(/guía/);

    tx.datosEntrega.findUnique.mockResolvedValue({ modalidad: 'RECOJO_EN_LOCAL' });
    await expect(servicio.registrarGuia('ped_1', 'G-1', actor)).rejects.toThrow(/recojo en local/);

    tx.datosEntrega.findUnique.mockResolvedValue(null);
    await expect(servicio.registrarGuia('ped_1', 'G-1', actor)).rejects.toThrow(/datos de entrega/);
    expect(tx.pedido.update).not.toHaveBeenCalled();
  });

  it('un pedido terminal no admite guía', async () => {
    const { servicio, tx } = crearEntorno();
    tx.pedido.findUnique.mockResolvedValue({ estado: 'ENTREGADO', claveEntregadaEn: null });

    await expect(servicio.registrarGuia('ped_1', 'G-1', actor)).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('EntregaService.entregarClave', () => {
  function preparar(entorno: ReturnType<typeof crearEntorno>, pagado: string, subtotal = '1200.00') {
    entorno.tx.pedido.findUnique.mockResolvedValue({ estado: 'LISTO_PARA_ENTREGA', claveEntregadaEn: null });
    entorno.tx.datosEntrega.findUnique.mockResolvedValue({ codigoRecojo: '1212' });
    entorno.tx.proforma.findFirst.mockResolvedValue({ subtotal: new Prisma.Decimal(subtotal) });
    entorno.tx.pago.aggregate.mockResolvedValue({ _sum: { monto: new Prisma.Decimal(pagado) } });
  }

  it('registra la entrega de la clave con el saldo cubierto', async () => {
    const entorno = crearEntorno();
    preparar(entorno, '1200.00');

    await entorno.servicio.entregarClave('ped_1', actor);

    expect(entorno.tx.pedido.update.mock.calls[0][0].data.claveEntregadaEn).toBeInstanceOf(Date);
  });

  it('no entrega la clave con saldo pendiente y informa el monto', async () => {
    const entorno = crearEntorno();
    preparar(entorno, '1175.00');

    await expect(entorno.servicio.entregarClave('ped_1', actor)).rejects.toThrow('25.00');
    expect(entorno.tx.pedido.update).not.toHaveBeenCalled();
  });

  it('exige código de recojo, confirmación firmada y que la clave no se haya entregado antes', async () => {
    const entorno = crearEntorno();
    preparar(entorno, '1200.00');

    entorno.tx.datosEntrega.findUnique.mockResolvedValue({ codigoRecojo: null });
    await expect(entorno.servicio.entregarClave('ped_1', actor)).rejects.toThrow(/código de recojo/);

    preparar(entorno, '1200.00');
    entorno.tx.proforma.findFirst.mockResolvedValue(null);
    await expect(entorno.servicio.entregarClave('ped_1', actor)).rejects.toThrow(/confirmación firmada/);

    preparar(entorno, '1200.00');
    entorno.tx.pedido.findUnique.mockResolvedValue({ estado: 'LISTO_PARA_ENTREGA', claveEntregadaEn: new Date() });
    await expect(entorno.servicio.entregarClave('ped_1', actor)).rejects.toThrow(/ya fue entregada/);
    expect(entorno.tx.pedido.update).not.toHaveBeenCalled();
  });
});

describe('EntregaService.registrarAgencia', () => {
  it('registra envío, responsable, costo y guía de forma transaccional', async () => {
    const tx: any = {
      pedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'LISTO_PARA_ENTREGA' }), update: jest.fn() },
      datosEntrega: { findUnique: jest.fn().mockResolvedValue({ modalidad: 'ENVIO_PROVINCIA', entregadoAgenciaEn: null }), update: jest.fn() },
      bloquePedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'CERRADO' }) },
    };
    const prisma: any = { datosEntrega: { findUnique: jest.fn().mockResolvedValue({ modalidad: 'ENVIO_PROVINCIA' }) }, pedido: { findUnique: jest.fn().mockResolvedValue({ numeroGuia: 'G1', claveEntregadaEn: null }) } };
    const audit: any = { transaccion: jest.fn(async (_id, _actor, op) => op(tx)) };
    const service = new EntregaService(prisma, audit);
    await service.registrarAgencia('ped_1', { numeroGuia: 'G1', costoEnvio: 15, pagoEnvio: 'DESTINATARIO', confirmadoAgencia: true }, { usuarioId: 'des_1' });
    expect(tx.datosEntrega.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ entregadoAgenciaPorId: 'des_1', costoEnvio: 15, pagoEnvio: 'DESTINATARIO', entregadoAgenciaEn: expect.any(Date) }) }));
    expect(tx.pedido.update).toHaveBeenCalledWith(expect.objectContaining({ data: { numeroGuia: 'G1' } }));
  });
  it('impide entregar a la agencia si Comercial no está cerrado', async () => {
    const tx: any = {
      pedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'LISTO_PARA_ENTREGA' }) },
      datosEntrega: { findUnique: jest.fn().mockResolvedValue({ modalidad: 'ENVIO_LOCAL', entregadoAgenciaEn: null }), update: jest.fn() },
      bloquePedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'ABIERTO' }) },
    };
    const service = new EntregaService({} as any, { transaccion: async (_id, _actor, op) => op(tx) } as any);
    const datos = { confirmadoAgencia: true, costoEnvio: 0, pagoEnvio: 'SUBLITEX' as const };
    await expect(service.registrarAgencia('ped_1', datos, { usuarioId: 'des_1' })).rejects.toThrow(/Comercial debe estar cerrado/);
    expect(tx.datosEntrega.update).not.toHaveBeenCalled();
  });
  it('requiere confirmación, costo y responsable del pago', async () => {
    const tx: any = { pedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'LISTO_PARA_ENTREGA' }) }, datosEntrega: { findUnique: jest.fn().mockResolvedValue({ modalidad: 'ENVIO_LOCAL', entregadoAgenciaEn: null }), update: jest.fn() }, bloquePedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'CERRADO' }) } };
    const service = new EntregaService({} as any, { transaccion: async (_id, _actor, op) => op(tx) } as any);
    const actor = { usuarioId: 'des_1' };
    await expect(service.registrarAgencia('ped_1', { costoEnvio: 0, pagoEnvio: 'SUBLITEX' }, actor)).rejects.toThrow(/Confirma/);
    await expect(service.registrarAgencia('ped_1', { confirmadoAgencia: true, pagoEnvio: 'SUBLITEX' }, actor)).rejects.toThrow(/costo/);
    await expect(service.registrarAgencia('ped_1', { confirmadoAgencia: true, costoEnvio: 0 }, actor)).rejects.toThrow(/quién paga/);
    expect(tx.datosEntrega.update).not.toHaveBeenCalled();
  });
  it('rechaza recojo local y entregas duplicadas', async () => {
    const tx: any = { pedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'LISTO_PARA_ENTREGA' }) }, datosEntrega: { findUnique: jest.fn() } };
    const service = new EntregaService({} as any, { transaccion: async (_id, _actor, op) => op(tx) } as any);
    tx.datosEntrega.findUnique.mockResolvedValue({ modalidad: 'RECOJO_EN_LOCAL' });
    await expect(service.registrarAgencia('ped_1', {}, { usuarioId: 'des_1' })).rejects.toBeInstanceOf(BadRequestException);
    tx.datosEntrega.findUnique.mockResolvedValue({ modalidad: 'ENVIO_LOCAL', entregadoAgenciaEn: new Date() });
    await expect(service.registrarAgencia('ped_1', {}, { usuarioId: 'des_1' })).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('EntregaService.actualizarAgencia', () => {
  it('permite registrar costo y guía después del despacho', async () => {
    const tx: any = {
      pedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'LISTO_PARA_ENTREGA' }), update: jest.fn() },
      datosEntrega: { findUnique: jest.fn().mockResolvedValue({ modalidad: 'ENVIO_LOCAL', entregadoAgenciaEn: new Date() }), update: jest.fn() },
    };
    const prisma: any = { datosEntrega: { findUnique: jest.fn().mockResolvedValue({ modalidad: 'ENVIO_LOCAL' }) }, pedido: { findUnique: jest.fn().mockResolvedValue({}) } };
    const service = new EntregaService(prisma, { transaccion: async (_id, _actor, op) => op(tx) } as any);
    await service.actualizarAgencia('ped_1', { costoEnvio: 20, numeroGuia: 'G-2', pagoEnvio: 'SUBLITEX' }, { usuarioId: 'des_1' });
    expect(tx.datosEntrega.update).toHaveBeenCalledWith(expect.objectContaining({ data: { costoEnvio: 20, pagoEnvio: 'SUBLITEX' } }));
    expect(tx.pedido.update).toHaveBeenCalledWith(expect.objectContaining({ data: { numeroGuia: 'G-2' } }));
  });
});
