import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { PagoService } from './pago.service';
import { ComercialController } from './comercial.controller';
import { ConfirmacionController } from './confirmacion.controller';
import { ROLES_KEY } from '../../../core/decorators/roles.decorator';
import { ProformaService } from './proforma.service';

const actor = { usuarioId: 'usr_rec' };
const Decimal = Prisma.Decimal;
const adjunto = { originalname: 'proforma.pdf', buffer: Buffer.from('%PDF-1.4 x'), size: 10 } as Express.Multer.File;

const COSTOS_CONFIRMADOS = {
  id: 'cos_1',
  versionBloqueDisenoId: 'vd1',
  versionBloqueListaId: 'vl2',
  subtotal: new Decimal('100.09'),
  porcentajeAdelanto: new Decimal('33.33'),
  montoAdelantoRequerido: new Decimal('33.36'),
  items: [
    { tipo: 'PRODUCTO', descripcion: 'Camiseta', cantidad: 3, precioUnitario: new Decimal('33.33'), subtotal: new Decimal('99.99'), tarifaId: 'tar_1', valorTarifaCongelado: new Decimal('33.33'), desglose: [{ etiqueta: 'M', cantidad: 3 }], orden: 0 },
    { tipo: 'ADICIONAL', descripcion: 'Escudo', cantidad: 1, precioUnitario: new Decimal('0.10'), subtotal: new Decimal('0.10'), tarifaId: null, valorTarifaCongelado: null, desglose: null, orden: 1 },
  ],
};

function crearEntorno() {
  const tx: any = {
    bloquePedido: {
      findMany: jest.fn().mockResolvedValue([
        { tipo: 'DISENO', versiones: [{ id: 'vd1', numero: 1 }] },
        { tipo: 'LISTA', versiones: [{ id: 'vl2', numero: 2 }] },
      ]),
    },
    tarifa: { findFirst: jest.fn() },
    costosPedido: { findFirst: jest.fn().mockResolvedValue(COSTOS_CONFIRMADOS) },
    proforma: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      aggregate: jest.fn().mockResolvedValue({ _max: { version: 2 } }),
      create: jest.fn().mockResolvedValue({ id: 'pf_nueva' }),
      update: jest.fn(),
    },
    proformaItem: { create: jest.fn().mockImplementation(async ({ data }: any) => ({ id: 'item', ...data })), delete: jest.fn() },
    pago: { aggregate: jest.fn(), create: jest.fn(), findFirst: jest.fn() },
    registroCambio: { create: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'ped_1', valor: 7 }]),
  };
  const detalle = {
    id: 'pf1',
    pedidoId: 'ped_1',
    version: 3,
    estado: 'BORRADOR',
    tipo: 'PROFORMA',
    adelantoExigido: new Decimal('60.25'),
    subtotal: new Decimal('120.5'),
    porcentajeAdelanto: new Decimal(50),
    montoAdelantoRequerido: new Decimal('60.25'),
    items: [{ descripcionCongelada: 'Camiseta', cantidad: 2, precioUnitario: new Decimal(50), subtotal: new Decimal(100) }],
    versionBloqueDiseno: { id: 'vd1', numero: 1 },
    versionBloqueLista: { id: 'vl2', numero: 2 },
    pdfGeneradoUrl: null,
    pdfFirmadoUrl: null,
  };
  const prisma: any = {
    pedido: {
      findUnique: jest.fn().mockResolvedValue({ id: 'ped_1', estado: 'EN_REVISION', codigo: 'SUB-000001', cliente: { nombreFacturacion: 'Colegio', numeroDocumento: '20123456789' } }),
    },
    proforma: { findUnique: jest.fn().mockResolvedValue(detalle), findMany: jest.fn() },
    usuario: { findUnique: jest.fn().mockResolvedValue({ nombre: 'Ana' }) },
    pago: { aggregate: jest.fn(), findUnique: jest.fn(), findFirst: jest.fn() },
    bloquePedido: { findUnique: jest.fn() },
    registroCambio: { create: jest.fn() },
    $transaction: jest.fn((operar: any) => operar(tx)),
  };
  const auditoria = new AuditoriaService(prisma);
  const archivos = {
    subirPdfEmitido: jest.fn().mockResolvedValue({ path: 'ped_1/proformas/b.pdf', referencia: 'storage://sipes-proformas/ped_1/proformas/b.pdf' }),
    subirPdfFirmado: jest.fn(),
    subirComprobante: jest.fn().mockResolvedValue({ path: 'ped_1/comprobantes/c.png', referencia: 'storage://sipes-proformas/ped_1/comprobantes/c.png' }),
    firmar: jest.fn(),
    eliminar: jest.fn().mockResolvedValue(undefined),
  };
  const documentos = { exigirConfiguracion: jest.fn().mockResolvedValue({}), armar: jest.fn().mockResolvedValue({ numeroCotizacion: '07', codigoPedido: 'SUB-000001' }) };
  const confirmaciones = { armar: jest.fn().mockResolvedValue({ titulo: 'CONFIRMACIÓN PEDIDO - SAN JOSÉ' }) };
  const proformas = new ProformaService(prisma, auditoria, archivos as any, documentos as any, confirmaciones as any);
  const pagos = new PagoService(prisma, auditoria, archivos as any);
  return { tx, prisma, detalle, archivos, documentos, confirmaciones, proformas, pagos };
}

describe('ProformaService.crear', () => {
  it('copia los conceptos, el total y el adelanto de los costos confirmados y usa los cierres vigentes', async () => {
    const { proformas, tx } = crearEntorno();

    await proformas.crear('ped_1', {}, actor);

    const datos = tx.proforma.create.mock.calls[0][0].data;
    expect(datos).toMatchObject({ version: 3, costosId: 'cos_1', versionBloqueDisenoId: 'vd1', versionBloqueListaId: 'vl2', creadoPorId: 'usr_rec' });
    expect(datos.subtotal.toFixed(2)).toBe('100.09');
    expect(datos.porcentajeAdelanto.toFixed(2)).toBe('33.33');
    expect(datos.montoAdelantoRequerido.toFixed(2)).toBe('33.36');
    expect(datos.adelantoExigido.toFixed(2)).toBe('33.36');
    expect(tx.proformaItem.create).toHaveBeenCalledTimes(2);
    expect(tx.proformaItem.create.mock.calls[0][0].data).toMatchObject({ descripcionCongelada: 'Camiseta', tarifaId: 'tar_1', orden: 0, proformaId: 'pf_nueva' });
    expect(tx.proformaItem.create.mock.calls[1][0].data).toMatchObject({ descripcionCongelada: 'Escudo', orden: 1 });
  });

  it('busca solo los costos confirmados del pedido', async () => {
    const { proformas, tx } = crearEntorno();

    await proformas.crear('ped_1', {}, actor);

    expect(tx.costosPedido.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { pedidoId: 'ped_1', estado: 'CONFIRMADO' } }));
  });

  it('sin costos confirmados no hay documento', async () => {
    const { proformas, tx } = crearEntorno();
    tx.costosPedido.findFirst.mockResolvedValue(null);

    await expect(proformas.crear('ped_1', {}, actor)).rejects.toThrow('Confirme los costos del pedido antes de generar la proforma');
    expect(tx.proforma.create).not.toHaveBeenCalled();
  });

  it('con una confirmación el mensaje habla de la confirmación', async () => {
    const { proformas, tx } = crearEntorno();
    tx.costosPedido.findFirst.mockResolvedValue(null);

    await expect(proformas.crear('ped_1', {}, actor, 'CONFIRMACION')).rejects.toThrow('antes de generar la confirmación');
  });

  it('si Lista o Diseño se cerraron de nuevo, los costos ya no sirven', async () => {
    const { proformas, tx } = crearEntorno();
    tx.costosPedido.findFirst.mockResolvedValue({ ...COSTOS_CONFIRMADOS, versionBloqueListaId: 'vl1' });

    await expect(proformas.crear('ped_1', {}, actor)).rejects.toThrow('Los datos del pedido cambiaron');
    expect(tx.proforma.create).not.toHaveBeenCalled();
  });

  it('sin Diseño y Lista cerrados no hay documento', async () => {
    const { proformas, tx } = crearEntorno();
    tx.bloquePedido.findMany.mockResolvedValue([{ tipo: 'DISENO', versiones: [{ id: 'vd1', numero: 1 }] }]);

    await expect(proformas.crear('ped_1', {}, actor)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('un pedido terminal o inexistente no admite documentos', async () => {
    const { proformas, prisma } = crearEntorno();
    prisma.pedido.findUnique.mockResolvedValueOnce({ id: 'ped_1', estado: 'ENTREGADO' });
    await expect(proformas.crear('ped_1', {}, actor)).rejects.toBeInstanceOf(ConflictException);
    prisma.pedido.findUnique.mockResolvedValueOnce(null);
    await expect(proformas.crear('ped_x', {}, actor)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('el documento a reemplazar debe ser del pedido y no tener ya un reemplazo', async () => {
    const { proformas, tx } = crearEntorno();
    const cuerpo = { reemplazaAId: 'pf_vieja' };
    tx.proforma.findFirst.mockResolvedValueOnce(null);
    await expect(proformas.crear('ped_1', cuerpo, actor)).rejects.toBeInstanceOf(BadRequestException);
    tx.proforma.findFirst.mockResolvedValueOnce({ id: 'pf_vieja', reemplazadaPor: { id: 'otra' } });
    await expect(proformas.crear('ped_1', cuerpo, actor)).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('ProformaService ciclo de vida', () => {
  it('emitir sin PDF adjunto responde 400 y no sube ni cambia nada', async () => {
    const { proformas, tx, archivos } = crearEntorno();

    await expect(proformas.emitir('pf1', actor, undefined)).rejects.toBeInstanceOf(BadRequestException);

    expect(archivos.subirPdfEmitido).not.toHaveBeenCalled();
    expect(tx.proforma.update).not.toHaveBeenCalled();
  });

  it('emitir con el PDF adjunto lo guarda y congela el documento con el número asignado', async () => {
    const { proformas, tx, archivos, documentos } = crearEntorno();
    tx.proforma.findUnique.mockResolvedValue({ estado: 'BORRADOR', reemplazaAId: null });
    tx.proforma.findFirst.mockResolvedValue(null);

    await proformas.emitir('pf1', actor, adjunto);

    expect(archivos.subirPdfEmitido).toHaveBeenCalledWith('ped_1', adjunto);
    expect(documentos.armar).toHaveBeenCalledWith(expect.anything(), 'pf1', expect.objectContaining({ numeroCotizacion: 7 }));
    expect(tx.proforma.update.mock.calls[0][0].data).toMatchObject({ estado: 'GENERADA', numeroCotizacion: 7, pdfGeneradoUrl: 'storage://sipes-proformas/ped_1/proformas/b.pdf' });
  });

  it('emitir con un número de cotización ya tomado responde 409 con el esperado y no deja la proforma emitida ni el PDF subido', async () => {
    const { proformas, tx, archivos } = crearEntorno();
    tx.proforma.findUnique.mockResolvedValue({ estado: 'BORRADOR', reemplazaAId: null });
    tx.proforma.findFirst.mockResolvedValue(null);

    const intento = proformas.emitir('pf1', actor, adjunto, 5);

    await expect(intento).rejects.toMatchObject({ response: { statusCode: 409, numeroEsperado: '07' } });
    expect(tx.proforma.update).not.toHaveBeenCalled();
    expect(archivos.eliminar).toHaveBeenCalledWith('ped_1/proformas/b.pdf');
  });

  it('emitir con el número de cotización que lleva el PDF lo respeta', async () => {
    const { proformas, tx } = crearEntorno();
    tx.proforma.findUnique.mockResolvedValue({ estado: 'BORRADOR', reemplazaAId: null });
    tx.proforma.findFirst.mockResolvedValue(null);

    await proformas.emitir('pf1', actor, adjunto, 7);

    expect(tx.proforma.update.mock.calls[0][0].data).toMatchObject({ estado: 'GENERADA', numeroCotizacion: 7 });
  });

  it('emitir con un archivo inválido o sin datos de empresa no toca la proforma', async () => {
    const { proformas, tx, archivos, documentos } = crearEntorno();
    archivos.subirPdfEmitido.mockRejectedValueOnce(new BadRequestException('El archivo no es un PDF.'));
    await expect(proformas.emitir('pf1', actor, { originalname: 'x.png', buffer: Buffer.alloc(4), size: 4 } as Express.Multer.File)).rejects.toBeInstanceOf(BadRequestException);

    documentos.exigirConfiguracion.mockRejectedValueOnce(new ConflictException('Falta configurar los datos de la empresa'));
    await expect(proformas.emitir('pf1', actor, adjunto)).rejects.toBeInstanceOf(ConflictException);

    expect(tx.proforma.update).not.toHaveBeenCalled();
    expect(archivos.subirPdfEmitido).toHaveBeenCalledTimes(1);
  });

  it('con otra proforma activa exige indicar cuál reemplaza y borra el PDF subido', async () => {
    const { proformas, tx, archivos } = crearEntorno();
    tx.proforma.findUnique.mockResolvedValue({ estado: 'BORRADOR', reemplazaAId: null });
    tx.proforma.findFirst.mockResolvedValue({ id: 'pf_activa', estado: 'FIRMADA' });

    await expect(proformas.emitir('pf1', actor, adjunto)).rejects.toBeInstanceOf(ConflictException);
    expect(archivos.eliminar).toHaveBeenCalledWith('ped_1/proformas/b.pdf');
    expect(tx.proforma.update).not.toHaveBeenCalled();
  });

  it('al reemplazar marca la activa REEMPLAZADA antes de emitir la nueva', async () => {
    const { proformas, tx } = crearEntorno();
    tx.proforma.findUnique.mockResolvedValue({ estado: 'BORRADOR', reemplazaAId: 'pf_activa' });
    tx.proforma.findFirst.mockResolvedValue({ id: 'pf_activa', estado: 'ENVIADA' });

    await proformas.emitir('pf1', actor, adjunto);

    expect(tx.proforma.update.mock.calls.map((llamada: any) => [llamada[0].where.id, llamada[0].data.estado])).toEqual([
      ['pf_activa', 'REEMPLAZADA'],
      ['pf1', 'GENERADA'],
    ]);
  });

  it('una proforma no se firma', async () => {
    const { proformas } = crearEntorno();

    await expect(proformas.rechazarFirmaDeProforma('pf1')).rejects.toBeInstanceOf(ConflictException);
  });

  it('una proforma firmada no se anula ni se rechaza', async () => {
    const { proformas, prisma, detalle } = crearEntorno();
    prisma.proforma.findUnique.mockResolvedValue({ ...detalle, estado: 'FIRMADA' });

    await expect(proformas.anular('pf1', actor)).rejects.toBeInstanceOf(ConflictException);
    await expect(proformas.rechazar('pf1', actor)).rejects.toBeInstanceOf(ConflictException);
  });

  it('el enlace del PDF pide el emitido o el firmado según corresponda', async () => {
    const { proformas, prisma, detalle, archivos } = crearEntorno();
    prisma.proforma.findUnique.mockResolvedValue({ ...detalle, pdfGeneradoUrl: 'storage://sipes-proformas/a.pdf' });
    archivos.firmar.mockResolvedValue({ url: 'https://x', expiraEnSegundos: 120 });

    await proformas.enlacePdf('pf1', false);
    expect(archivos.firmar).toHaveBeenCalledWith('storage://sipes-proformas/a.pdf');
    await expect(proformas.enlacePdf('pf1', true)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('PagoService.registrar', () => {
  const dto = { monto: 50, medio: 'YAPE' as const };

  it('exige una proforma firmada y no deja huérfano el comprobante', async () => {
    const { pagos, tx, archivos } = crearEntorno();
    tx.proforma.findFirst.mockResolvedValue(null);
    const comprobante = { originalname: 'c.png' } as Express.Multer.File;

    await expect(pagos.registrar('ped_1', dto, comprobante, actor)).rejects.toBeInstanceOf(BadRequestException);
    expect(archivos.eliminar).toHaveBeenCalledWith('ped_1/comprobantes/c.png');
    expect(tx.pago.create).not.toHaveBeenCalled();
  });

  it('rechaza un pago mayor que el saldo pendiente', async () => {
    const { pagos, tx } = crearEntorno();
    tx.proforma.findFirst.mockResolvedValue({ id: 'pf1', subtotal: new Decimal(100) });
    tx.pago.aggregate.mockResolvedValue({ _sum: { monto: new Decimal(80) } });

    await expect(pagos.registrar('ped_1', dto, undefined, actor)).rejects.toThrow(/saldo pendiente \(20\.00\)/);
    expect(tx.pago.create).not.toHaveBeenCalled();
  });

  it('registra el pago con la proforma firmada y el usuario autenticado', async () => {
    const { pagos, tx, prisma } = crearEntorno();
    tx.proforma.findFirst.mockResolvedValue({ id: 'pf1', subtotal: new Decimal(100) });
    tx.pago.aggregate.mockResolvedValue({ _sum: { monto: new Decimal(20) } });
    tx.pago.create.mockResolvedValue({ id: 'pago_1' });
    prisma.pago.findUnique.mockResolvedValue({ id: 'pago_1' });
    prisma.pago.aggregate.mockResolvedValue({ _sum: { monto: new Decimal(70) } });
    prisma.proforma.findFirst = jest.fn().mockResolvedValue({ id: 'pf1', version: 1, estado: 'FIRMADA', subtotal: new Decimal(100), porcentajeAdelanto: new Decimal(50), montoAdelantoRequerido: new Decimal(50), adelantoExigido: new Decimal(50) });
    prisma.bloquePedido.findUnique.mockResolvedValue({ estado: 'ABIERTO' });

    const resultado = await pagos.registrar('ped_1', dto, undefined, actor);

    expect(tx.pago.create.mock.calls[0][0].data).toMatchObject({ pedidoId: 'ped_1', proformaId: 'pf1', medio: 'YAPE', registradoPorId: 'usr_rec', comprobanteUrl: null });
    expect(tx.pago.create.mock.calls[0][0].data.monto.toFixed(2)).toBe('50.00');
    expect(resultado.resumen.adelantoCompleto).toBe(true);
    expect(resultado.resumen.saldo.toFixed(2)).toBe('30.00');
    expect(resultado.resumen.adelantoRequerido.toFixed(2)).toBe('50.00');
    expect(resultado.resumen.adelantoPendiente.toFixed(2)).toBe('0.00');
    expect(resultado.resumen.excedente.toFixed(2)).toBe('0.00');
  });

  it('un pedido ya pagado por completo, o con exceso tras bajar el total, no admite más pagos', async () => {
    const { pagos, tx } = crearEntorno();
    tx.proforma.findFirst.mockResolvedValue({ id: 'pf1', subtotal: new Decimal(100) });
    tx.pago.aggregate.mockResolvedValue({ _sum: { monto: new Decimal(130) } });

    await expect(pagos.registrar('ped_1', dto, undefined, actor)).rejects.toThrow('ya está pagado por completo');
    expect(tx.pago.create).not.toHaveBeenCalled();
  });

  it('el resumen cuenta los pagos de confirmaciones anteriores: si el total sube faltan solo los 100 del nuevo adelanto', async () => {
    const { pagos, prisma } = crearEntorno();
    prisma.pago.aggregate.mockResolvedValue({ _sum: { monto: new Decimal(500) } });
    prisma.proforma.findFirst = jest.fn().mockResolvedValue({ id: 'pf2', version: 2, estado: 'FIRMADA', subtotal: new Decimal(1200), porcentajeAdelanto: new Decimal(50), montoAdelantoRequerido: new Decimal(600), adelantoExigido: new Decimal(600) });
    prisma.bloquePedido.findUnique.mockResolvedValue({ estado: 'ABIERTO' });

    const resumen = await pagos.resumen('ped_1');

    expect(resumen.adelantoCompleto).toBe(false);
    expect(resumen.adelantoRequerido?.toFixed(2)).toBe('600.00');
    expect(resumen.adelantoPendiente?.toFixed(2)).toBe('100.00');
    expect(resumen.saldo?.toFixed(2)).toBe('700.00');
  });

  it('el resumen con el total reducido a 900 y 500 pagados da el adelanto cubierto y un saldo de 400', async () => {
    const { pagos, prisma } = crearEntorno();
    prisma.pago.aggregate.mockResolvedValue({ _sum: { monto: new Decimal(500) } });
    prisma.proforma.findFirst = jest.fn().mockResolvedValue({ id: 'pf2', version: 2, estado: 'FIRMADA', subtotal: new Decimal(900), porcentajeAdelanto: new Decimal(50), montoAdelantoRequerido: new Decimal(450), adelantoExigido: new Decimal(450) });
    prisma.bloquePedido.findUnique.mockResolvedValue({ estado: 'ABIERTO' });

    const resumen = await pagos.resumen('ped_1');

    expect(resumen.adelantoCompleto).toBe(true);
    expect(resumen.adelantoPendiente?.toFixed(2)).toBe('0.00');
    expect(resumen.saldo?.toFixed(2)).toBe('400.00');
    expect(resumen.excedente?.toFixed(2)).toBe('0.00');
  });

  it('el resumen informa el excedente cuando lo pagado supera el nuevo total y conserva los pagos', async () => {
    const { pagos, prisma } = crearEntorno();
    prisma.pago.aggregate.mockResolvedValue({ _sum: { monto: new Decimal(500) } });
    prisma.proforma.findFirst = jest.fn().mockResolvedValue({ id: 'pf2', version: 2, estado: 'FIRMADA', subtotal: new Decimal(400), porcentajeAdelanto: new Decimal(50), montoAdelantoRequerido: new Decimal(200), adelantoExigido: new Decimal(200) });
    prisma.bloquePedido.findUnique.mockResolvedValue({ estado: 'ABIERTO' });

    const resumen = await pagos.resumen('ped_1');

    expect(resumen.pagado.toFixed(2)).toBe('500.00');
    expect(resumen.saldo?.toFixed(2)).toBe('0.00');
    expect(resumen.excedente?.toFixed(2)).toBe('100.00');
  });

  it('sin confirmación activa el resumen no tiene adelanto ni saldo', async () => {
    const { pagos, prisma } = crearEntorno();
    prisma.pago.aggregate.mockResolvedValue({ _sum: { monto: null } });
    prisma.proforma.findFirst = jest.fn().mockResolvedValue(null);
    prisma.bloquePedido.findUnique.mockResolvedValue(null);

    const resumen = await pagos.resumen('ped_1');

    expect(resumen).toMatchObject({ saldo: null, adelantoRequerido: null, adelantoPendiente: null, excedente: null, adelantoCompleto: false });
  });

  it('un comprobante dañado en la base se elimina del almacenamiento', async () => {
    const { pagos, tx, archivos } = crearEntorno();
    tx.proforma.findFirst.mockResolvedValue({ id: 'pf1', subtotal: new Decimal(100) });
    tx.pago.aggregate.mockResolvedValue({ _sum: { monto: null } });
    tx.pago.create.mockRejectedValue(new Error('Comercial está cerrado'));

    await expect(pagos.registrar('ped_1', dto, { originalname: 'c.png' } as Express.Multer.File, actor)).rejects.toThrow('Comercial está cerrado');
    expect(archivos.eliminar).toHaveBeenCalledWith('ped_1/comprobantes/c.png');
  });
});

describe('PagoService: cobro de recojo por Despacho', () => {
  const actorDespacho = { usuarioId: 'usr_des' };
  const dto = { monto: 50, medio: 'EFECTIVO' as const };
  const recojo = { id: 'ped_1', estado: 'LISTO_PARA_ENTREGA', datosEntrega: { modalidad: 'RECOJO_EN_LOCAL' } };

  it('registra un pago de recojo con el usuario de Despacho', async () => {
    const { pagos, tx, prisma } = crearEntorno();
    prisma.pedido.findUnique.mockResolvedValue(recojo);
    tx.pedido = { findUnique: jest.fn().mockResolvedValue(recojo) };
    tx.proforma.findFirst.mockResolvedValue({ id: 'pf1', subtotal: new Decimal(100) });
    tx.pago.aggregate.mockResolvedValue({ _sum: { monto: new Decimal(50) } });
    tx.pago.create.mockResolvedValue({ id: 'pago_1' });
    prisma.pago.findUnique.mockResolvedValue({ id: 'pago_1' });
    prisma.pago.aggregate.mockResolvedValue({ _sum: { monto: new Decimal(100) } });
    prisma.proforma.findFirst = jest.fn().mockResolvedValue({ id: 'pf1', version: 1, estado: 'FIRMADA', subtotal: new Decimal(100), porcentajeAdelanto: new Decimal(50), montoAdelantoRequerido: new Decimal(50), adelantoExigido: new Decimal(50) });
    prisma.bloquePedido.findUnique.mockResolvedValue({ estado: 'CERRADO' });
    const resultado = await pagos.registrar('ped_1', dto, undefined, actorDespacho, true);
    expect(tx.pago.create.mock.calls[0][0].data.registradoPorId).toBe('usr_des');
    expect(resultado.resumen.comercialCerrado).toBe(true);
  });

  it('rechaza consultar o cobrar un envío y un pedido aún no listo', async () => {
    const { pagos, prisma, archivos, tx } = crearEntorno();
    prisma.pedido.findUnique.mockResolvedValue({ ...recojo, datosEntrega: { modalidad: 'ENVIO_LOCAL' } });
    await expect(pagos.resumen('ped_1', true)).rejects.toThrow(/recojo en local/);
    await expect(pagos.registrar('ped_1', dto, { originalname: 'p.png' } as Express.Multer.File, actorDespacho, true)).rejects.toThrow(/recojo en local/);
    expect(archivos.subirComprobante).not.toHaveBeenCalled();
    prisma.pedido.findUnique.mockResolvedValue({ ...recojo, estado: 'EN_PRODUCCION' });
    await expect(pagos.registrar('ped_1', dto, undefined, actorDespacho, true)).rejects.toThrow(/recojo en local/);
    expect(tx.pago.create).not.toHaveBeenCalled();
  });

  it('vuelve a comprobar la modalidad dentro de la transacción', async () => {
    const { pagos, prisma, tx } = crearEntorno();
    prisma.pedido.findUnique.mockResolvedValue(recojo);
    tx.pedido = { findUnique: jest.fn().mockResolvedValue({ ...recojo, datosEntrega: { modalidad: 'ENVIO_LOCAL' } }) };
    await expect(pagos.registrar('ped_1', dto, undefined, actorDespacho, true)).rejects.toThrow(/recojo en local/);
    expect(tx.pago.create).not.toHaveBeenCalled();
  });
});

describe('PagoService.anular', () => {
  const dto = { motivo: 'Monto digitado por error' };
  const original = { id: 'pago_1', monto: new Decimal('50'), medio: 'YAPE', numeroOperacion: 'OP-1', proformaId: 'pf1', anulaAPagoId: null, anulacion: null };

  function prepararResumen(prisma: any) {
    prisma.pago.findUnique.mockResolvedValue({ id: 'anul_1' });
    prisma.pago.aggregate.mockResolvedValue({ _sum: { monto: new Decimal(0) } });
    prisma.proforma.findFirst = jest.fn().mockResolvedValue({ id: 'pf1', version: 1, estado: 'FIRMADA', subtotal: new Decimal(100), porcentajeAdelanto: new Decimal(50), montoAdelantoRequerido: new Decimal(50), adelantoExigido: new Decimal(50) });
    prisma.bloquePedido.findUnique.mockResolvedValue({ estado: 'ABIERTO' });
  }

  it('crea una contrapartida negativa ligada al pago, con motivo y el usuario autenticado', async () => {
    const { pagos, tx, prisma } = crearEntorno();
    tx.pago.findFirst.mockResolvedValue(original);
    tx.pago.create.mockResolvedValue({ id: 'anul_1' });
    prepararResumen(prisma);

    const resultado = await pagos.anular('ped_1', 'pago_1', dto, actor);

    const datos = tx.pago.create.mock.calls[0][0].data;
    expect(datos).toMatchObject({ pedidoId: 'ped_1', proformaId: 'pf1', medio: 'YAPE', anulaAPagoId: 'pago_1', motivoAnulacion: 'Monto digitado por error', registradoPorId: 'usr_rec' });
    expect(datos.monto.toFixed(2)).toBe('-50.00');
    expect(resultado.resumen.pagado.toFixed(2)).toBe('0.00');
  });

  it('un pago inexistente o de otro pedido responde 404 y no escribe', async () => {
    const { pagos, tx } = crearEntorno();
    tx.pago.findFirst.mockResolvedValue(null);

    await expect(pagos.anular('ped_1', 'ajeno', dto, actor)).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.pago.findFirst.mock.calls[0][0].where).toEqual({ id: 'ajeno', pedidoId: 'ped_1' });
    expect(tx.pago.create).not.toHaveBeenCalled();
  });

  it('un pago ya anulado no se anula otra vez', async () => {
    const { pagos, tx } = crearEntorno();
    tx.pago.findFirst.mockResolvedValue({ ...original, anulacion: { id: 'anul_0' } });

    await expect(pagos.anular('ped_1', 'pago_1', dto, actor)).rejects.toThrow('El pago ya fue anulado.');
    expect(tx.pago.create).not.toHaveBeenCalled();
  });

  it('una anulación no se puede anular', async () => {
    const { pagos, tx } = crearEntorno();
    tx.pago.findFirst.mockResolvedValue({ ...original, monto: new Decimal('-50'), anulaAPagoId: 'pago_0' });

    await expect(pagos.anular('ped_1', 'pago_1', dto, actor)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.pago.create).not.toHaveBeenCalled();
  });

  it('un pedido inexistente responde 404 antes de abrir la transacción', async () => {
    const { pagos, prisma } = crearEntorno();
    prisma.pedido.findUnique.mockResolvedValue(null);

    await expect(pagos.anular('nada', 'pago_1', dto, actor)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe('Permisos de cobro para Despacho', () => {
  it('habilita únicamente el resumen y registro de pago sin otorgar anulación ni proformas', () => {
    const rolesResumen = Reflect.getMetadata(ROLES_KEY, ComercialController.prototype.resumen);
    const rolesRegistro = Reflect.getMetadata(ROLES_KEY, ComercialController.prototype.registrarPago);
    const rolesClase = Reflect.getMetadata(ROLES_KEY, ComercialController);
    const rolesAnulacion = Reflect.getMetadata(ROLES_KEY, ComercialController.prototype.anularPago) ?? rolesClase;
    const rolesProforma = Reflect.getMetadata(ROLES_KEY, ComercialController.prototype.crearProforma) ?? rolesClase;
    expect(rolesResumen).toContain('DESPACHO');
    expect(rolesRegistro).toContain('DESPACHO');
    expect(rolesAnulacion).not.toContain('DESPACHO');
    expect(rolesProforma).not.toContain('DESPACHO');
  });
});

describe('Permisos de la confirmación del pedido', () => {
  const rutas = Object.getOwnPropertyNames(ConfirmacionController.prototype).filter((nombre) => nombre !== 'constructor');

  it('limita todas las rutas a Administración y Recepción', () => {
    const rolesClase = Reflect.getMetadata(ROLES_KEY, ConfirmacionController);
    expect(rolesClase).toEqual(['ADMINISTRADOR', 'RECEPCIONISTA']);
    for (const ruta of rutas) {
      const rolesRuta = Reflect.getMetadata(ROLES_KEY, ConfirmacionController.prototype[ruta as keyof ConfirmacionController]) ?? rolesClase;
      expect(rolesRuta).not.toContain('DESPACHO');
    }
  });
});
