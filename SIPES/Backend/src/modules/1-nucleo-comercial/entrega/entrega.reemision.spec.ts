import { BadRequestException } from '@nestjs/common';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { EntregaService } from './entrega.service';

const actor = { usuarioId: 'usr_rec' };
const envio = {
  modalidad: 'ENVIO_PROVINCIA' as const,
  nombreCompleto: 'Ana Ruiz',
  dni: '12345678',
  celular: '999888777',
  departamento: 'Arequipa',
  provincia: 'Arequipa',
  distrito: 'Yanahuara',
  agencia: 'Olva',
  referencia: 'Av. Principal 100',
};
const firmado = { modalidad: 'ENVIO_PROVINCIA', persona: 'Ana Ruiz', telefono: '999888777', lugar: null, provincia: 'Arequipa', distrito: 'Yanahuara' };

function crearEntorno(estadoPedido = 'EN_DISENO', entregaFirmada: object | null = firmado) {
  const tx: any = {
    datosEntrega: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({ id: 'ent_1' }), update: jest.fn() },
    pedido: { findUnique: jest.fn().mockResolvedValue({ estado: estadoPedido }) },
    proforma: {
      findFirst: jest.fn().mockResolvedValue(entregaFirmada ? { id: 'conf_1', documentoCongelado: { entrega: entregaFirmada } } : null),
      findUnique: jest.fn().mockResolvedValue({ id: 'conf_1', estado: 'FIRMADA' }),
      update: jest.fn(),
    },
    bloquePedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'ABIERTO' }) },
    registroCambio: { create: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'ped_1' }]),
  };
  const prisma: any = {
    pedido: { findUnique: jest.fn().mockResolvedValue({ id: 'ped_1' }) },
    datosEntrega: { findUnique: jest.fn().mockResolvedValue({ id: 'ent_1', modalidad: 'ENVIO_PROVINCIA' }) },
    registroCambio: { create: jest.fn() },
    $transaction: jest.fn((operar: any) => operar(tx)),
  };
  return { tx, servicio: new EntregaService(prisma, new AuditoriaService(prisma)) };
}

describe('EntregaService.guardar: reemisión de la confirmación firmada', () => {
  it('cambiar un dato que ya estaba firmado reemplaza la confirmación y exige el motivo', async () => {
    const { servicio, tx } = crearEntorno();

    await expect(servicio.guardar('ped_1', { ...envio, distrito: 'Cayma' }, actor)).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.proforma.update).not.toHaveBeenCalled();

    await servicio.guardar('ped_1', { ...envio, distrito: 'Cayma', motivoCambio: 'El cliente cambió de distrito' }, actor);
    expect(tx.proforma.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'conf_1' }, data: { estado: 'REEMPLAZADA' } }));
  });

  it('llenar un dato que estaba vacío no reemplaza la confirmación', async () => {
    const { servicio, tx } = crearEntorno();

    await servicio.guardar('ped_1', { ...envio, direccion: 'Calle Nueva 120' }, actor);

    expect(tx.proforma.update).not.toHaveBeenCalled();
  });

  it('guardar los mismos datos firmados no reemplaza nada', async () => {
    const { servicio, tx } = crearEntorno();

    await servicio.guardar('ped_1', envio, actor);

    expect(tx.proforma.update).not.toHaveBeenCalled();
  });

  it('desde la cola de producción el cambio no reemplaza la confirmación', async () => {
    const { servicio, tx } = crearEntorno('COLA_PRODUCCION');

    await servicio.guardar('ped_1', { ...envio, distrito: 'Cayma', motivoCambio: 'Cambio tardío' }, actor);

    expect(tx.proforma.findFirst).not.toHaveBeenCalled();
    expect(tx.proforma.update).not.toHaveBeenCalled();
  });

  it('una confirmación heredada sin datos de entrega congelados no se toca', async () => {
    const { servicio, tx } = crearEntorno('EN_DISENO', null);

    await servicio.guardar('ped_1', { ...envio, distrito: 'Cayma' }, actor);

    expect(tx.proforma.update).not.toHaveBeenCalled();
  });
});
