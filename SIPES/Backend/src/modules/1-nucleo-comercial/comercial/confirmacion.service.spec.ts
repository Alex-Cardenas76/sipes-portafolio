import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { ConfirmacionService } from './confirmacion.service';

const actor = { usuarioId: 'usr_rec' };
const Decimal = Prisma.Decimal;
const captura = { originalname: 'firma.png', buffer: Buffer.from('png'), size: 3, mimetype: 'image/png' } as Express.Multer.File;
const aceptacion = { nombre: 'Juan Pérez', dni: '12345678', canalAceptacion: 'WHATSAPP' as const, fechaAceptacion: '2026-11-05' };
const boton = { metodo: 'BOTON' as const, ...aceptacion };

function crearEntorno(estado = 'GENERADA') {
  const tx: any = {
    proforma: {
      findUnique: jest.fn().mockResolvedValue({ estado, montoAdelantoRequerido: new Decimal('325') }),
      findFirst: jest.fn().mockResolvedValue(null),
      update: jest.fn(),
    },
    pago: { aggregate: jest.fn().mockResolvedValue({ _sum: { monto: new Decimal(0) } }) },
    registroCambio: { create: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'ped_1' }]),
  };
  const prisma: any = {
    proforma: { findFirst: jest.fn().mockResolvedValue({ pedidoId: 'ped_1', estado, emitidaEn: new Date('2026-11-01T15:00:00Z') }) },
    registroCambio: { create: jest.fn() },
    $transaction: jest.fn((operar: any) => operar(tx)),
  };
  const archivos = {
    subirCapturaFirma: jest.fn().mockResolvedValue({ path: 'ped_1/confirmaciones-firmadas/a.png', referencia: 'storage://sipes-proformas/ped_1/confirmaciones-firmadas/a.png' }),
    eliminar: jest.fn().mockResolvedValue(undefined),
  };
  const proformas = { obtener: jest.fn().mockResolvedValue({ id: 'conf_1' }) };
  const servicio = new ConfirmacionService(prisma, new AuditoriaService(prisma), archivos as any, {} as any, proformas as any);
  return { tx, prisma, archivos, servicio };
}

describe('ConfirmacionService.firmar', () => {
  it('exige el nombre y el DNI del cliente que aceptó con cualquier medio; el teléfono no basta', async () => {
    const { servicio, tx, archivos } = crearEntorno();
    const sinNombre = { ...aceptacion, nombre: '  ' };
    const sinDni = { ...aceptacion, dni: '' };

    for (const incompleto of [sinNombre, sinDni, { ...sinDni, telefono: '999888777' }]) {
      await expect(servicio.firmar('conf_1', incompleto, undefined, actor)).rejects.toBeInstanceOf(BadRequestException);
      await expect(servicio.firmar('conf_1', incompleto, captura, actor)).rejects.toBeInstanceOf(BadRequestException);
    }
    expect(archivos.subirCapturaFirma).not.toHaveBeenCalled();
    expect(tx.proforma.update).not.toHaveBeenCalled();
  });

  it('con el botón firma una confirmación GENERADA directamente, sin pasar por ENVIADA', async () => {
    const { servicio, tx, archivos } = crearEntorno('GENERADA');

    await servicio.firmar('conf_1', boton, undefined, actor);

    expect(archivos.subirCapturaFirma).not.toHaveBeenCalled();
    expect(tx.proforma.update).toHaveBeenCalledWith({
      where: { id: 'conf_1' },
      data: expect.objectContaining({
        estado: 'FIRMADA',
        canalFirma: 'BOTON',
        pdfFirmadoUrl: null,
        firmadoPorNombre: 'Juan Pérez',
        firmadoPorTelefono: null,
        firmadoPorDni: '12345678',
        confirmadaPorId: 'usr_rec',
      }),
    });
  });

  it('con una captura sube el archivo, guarda su referencia y conserva el nombre y el DNI', async () => {
    const { servicio, tx, archivos } = crearEntorno();

    await servicio.firmar('conf_1', aceptacion, captura, actor);

    expect(archivos.subirCapturaFirma).toHaveBeenCalledWith('ped_1', captura);
    expect(tx.proforma.update.mock.calls[0][0].data).toMatchObject({
      canalFirma: 'CAPTURA',
      pdfFirmadoUrl: 'storage://sipes-proformas/ped_1/confirmaciones-firmadas/a.png',
      firmadoPorNombre: 'Juan Pérez',
      firmadoPorDni: '12345678',
    });
  });

  it('una confirmación que no está GENERADA ni ENVIADA no se firma', async () => {
    for (const estado of ['BORRADOR', 'FIRMADA', 'REEMPLAZADA', 'ANULADA']) {
      const { servicio, archivos } = crearEntorno(estado);
      await expect(servicio.firmar('conf_1', boton, captura, actor)).rejects.toBeInstanceOf(ConflictException);
      expect(archivos.subirCapturaFirma).not.toHaveBeenCalled();
    }
  });

  it('una confirmación inexistente responde 404', async () => {
    const { servicio, prisma } = crearEntorno();
    prisma.proforma.findFirst.mockResolvedValue(null);

    await expect(servicio.firmar('no_existe', boton, undefined, actor)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('si la transacción falla borra la captura que ya subió', async () => {
    const { servicio, tx, archivos } = crearEntorno();
    tx.proforma.update.mockRejectedValue(new Error('falla'));

    await expect(servicio.firmar('conf_1', aceptacion, captura, actor)).rejects.toThrow('falla');
    expect(archivos.eliminar).toHaveBeenCalledWith('ped_1/confirmaciones-firmadas/a.png');
  });
});

describe('ConfirmacionService.firmar: fecha y canal de la aceptación', () => {
  it('guarda la fecha en que el cliente aceptó y el canal, aparte de cuándo se registró', async () => {
    const { servicio, tx } = crearEntorno();

    await servicio.firmar('conf_1', { ...boton, canalAceptacion: 'PRESENCIAL', fechaAceptacion: '2026-11-05' }, undefined, actor);

    const data = tx.proforma.update.mock.calls[0][0].data;
    expect(data.canalAceptacion).toBe('PRESENCIAL');
    expect(data.fechaAceptacion.toISOString()).toBe('2026-11-05T17:00:00.000Z');
    expect(data.confirmadaEn.getTime()).toBeGreaterThan(data.fechaAceptacion.getTime());
  });

  it('rechaza una fecha futura sin subir la captura ni cambiar nada', async () => {
    const { servicio, tx, archivos } = crearEntorno();

    await expect(servicio.firmar('conf_1', { ...aceptacion, fechaAceptacion: '2999-01-01' }, captura, actor)).rejects.toThrow('no puede ser futura');
    expect(archivos.subirCapturaFirma).not.toHaveBeenCalled();
    expect(tx.proforma.update).not.toHaveBeenCalled();
  });

  it('rechaza una fecha anterior a la emisión de la confirmación', async () => {
    const { servicio, tx } = crearEntorno();

    await expect(servicio.firmar('conf_1', { ...aceptacion, fechaAceptacion: '2026-10-30' }, undefined, actor)).rejects.toThrow('anterior a la emisión');
    expect(tx.proforma.update).not.toHaveBeenCalled();
  });
});

describe('ConfirmacionService.firmar: teléfono opcional', () => {
  it('guarda el teléfono si se envía junto al nombre y al DNI', async () => {
    const { servicio, tx } = crearEntorno();

    await servicio.firmar('conf_1', { ...boton, telefono: '999888777' }, undefined, actor);

    expect(tx.proforma.update.mock.calls[0][0].data).toMatchObject({ firmadoPorNombre: 'Juan Pérez', firmadoPorTelefono: '999888777', firmadoPorDni: '12345678' });
  });
});

describe('ConfirmacionService.subirPdfFirmado', () => {
  const pdf = { originalname: 'firmada.pdf', buffer: Buffer.from('%PDF'), size: 4, mimetype: 'application/pdf' } as Express.Multer.File;

  function entorno(fila: Record<string, unknown>) {
    const base = crearEntorno('FIRMADA');
    base.prisma.proforma.findFirst.mockResolvedValue({ pedidoId: 'ped_1', estado: 'FIRMADA', canalFirma: 'BOTON', pdfFirmadoUrl: null, ...fila });
    base.tx.proforma.findUnique.mockResolvedValue({ estado: 'FIRMADA', pdfFirmadoUrl: null });
    (base.archivos as any).subirPdfFirmado = jest.fn().mockResolvedValue({ path: 'ped_1/proformas-firmadas/a.pdf', referencia: 'storage://sipes-proformas/ped_1/proformas-firmadas/a.pdf' });
    return base;
  }

  it('guarda la referencia del PDF en una confirmación firmada con el botón', async () => {
    const { servicio, tx, archivos } = entorno({});

    await servicio.subirPdfFirmado('conf_1', pdf, actor);

    expect((archivos as any).subirPdfFirmado).toHaveBeenCalledWith('ped_1', pdf);
    expect(tx.proforma.update).toHaveBeenCalledWith({ where: { id: 'conf_1' }, data: { pdfFirmadoUrl: 'storage://sipes-proformas/ped_1/proformas-firmadas/a.pdf' } });
  });

  it('rechaza una confirmación no firmada, firmada por captura o que ya tiene su PDF', async () => {
    for (const fila of [{ estado: 'GENERADA' }, { canalFirma: 'CAPTURA' }, { pdfFirmadoUrl: 'storage://x' }]) {
      const { servicio, tx, archivos } = entorno(fila);
      await expect(servicio.subirPdfFirmado('conf_1', pdf, actor)).rejects.toBeInstanceOf(ConflictException);
      expect((archivos as any).subirPdfFirmado).not.toHaveBeenCalled();
      expect(tx.proforma.update).not.toHaveBeenCalled();
    }
  });

  it('exige el PDF y responde 404 si la confirmación no existe', async () => {
    const { servicio, prisma } = entorno({});
    await expect(servicio.subirPdfFirmado('conf_1', undefined, actor)).rejects.toBeInstanceOf(BadRequestException);
    prisma.proforma.findFirst.mockResolvedValue(null);
    await expect(servicio.subirPdfFirmado('no_existe', pdf, actor)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('si la transacción falla borra el PDF que ya subió', async () => {
    const { servicio, tx, archivos } = entorno({});
    tx.proforma.update.mockRejectedValue(new Error('falla'));

    await expect(servicio.subirPdfFirmado('conf_1', pdf, actor)).rejects.toThrow('falla');
    expect(archivos.eliminar).toHaveBeenCalledWith('ped_1/proformas-firmadas/a.pdf');
  });
});

describe('ConfirmacionService: adelanto exigido', () => {
  it('se exige el adelanto del documento, que es el porcentaje de su propio total', async () => {
    const { servicio, tx } = crearEntorno();

    await servicio.firmar('conf_1', boton, undefined, actor);

    expect(tx.proforma.update.mock.calls[0][0].data.adelantoExigido.toString()).toBe('325');
  });

  it('una confirmación anterior ya cubierta no rebaja el adelanto del documento nuevo: lo pagado cuenta y falta la diferencia', async () => {
    const { servicio, tx } = crearEntorno();
    tx.proforma.findFirst.mockResolvedValue({ adelantoExigido: new Decimal('300') });
    tx.pago.aggregate.mockResolvedValue({ _sum: { monto: new Decimal('300') } });

    await servicio.firmar('conf_1', boton, undefined, actor);

    expect(tx.proforma.update.mock.calls[0][0].data.adelantoExigido.toString()).toBe('325');
  });

  it('lo pagado no cambia el adelanto exigido, que se compara después contra todos los pagos del pedido', async () => {
    const { servicio, tx } = crearEntorno();
    tx.pago.aggregate.mockResolvedValue({ _sum: { monto: new Decimal('600') } });

    await servicio.firmar('conf_1', boton, undefined, actor);

    expect(tx.proforma.update.mock.calls[0][0].data.adelantoExigido.toString()).toBe('325');
    expect(tx.pago.aggregate).not.toHaveBeenCalled();
  });
});
