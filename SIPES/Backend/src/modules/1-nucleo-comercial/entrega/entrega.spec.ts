import { BadRequestException, NotFoundException } from '@nestjs/common';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { EntregaService } from './entrega.service';

const actor = { usuarioId: 'usr_rec' };
const envio = {
  modalidad: 'ENVIO_LOCAL' as const,
  nombreCompleto: 'Ana Ruiz',
  dni: '12345678',
  celular: '999888777',
  ciudad: 'Lima',
  departamento: 'Lima', provincia: 'Lima', distrito: 'La Victoria',
  agencia: 'Olva',
  referencia: 'Av. Principal 100',
  correo: 'ana@correo.com',
};

function crearEntorno() {
  const tx: any = {
    datosEntrega: { findUnique: jest.fn(), create: jest.fn().mockResolvedValue({ id: 'ent_1' }), update: jest.fn() },
    pedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'EN_DISENO' }) },
    proforma: { findFirst: jest.fn().mockResolvedValue(null), update: jest.fn() },
    bloquePedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'ABIERTO' }) },
    registroCambio: { create: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'ped_1' }]),
  };
  const prisma: any = {
    pedido: { findUnique: jest.fn().mockResolvedValue({ id: 'ped_1' }) },
    datosEntrega: { findUnique: jest.fn().mockResolvedValue({ id: 'ent_1', modalidad: 'RECOJO_EN_LOCAL' }) },
    registroCambio: { create: jest.fn() },
    $transaction: jest.fn((operar: any) => operar(tx)),
  };
  return { tx, prisma, servicio: new EntregaService(prisma, new AuditoriaService(prisma)) };
}

describe('EntregaService.guardar', () => {
  it('crea los datos de envío con los siete campos', async () => {
    const { servicio, tx } = crearEntorno();
    tx.datosEntrega.findUnique.mockResolvedValue(null);

    await servicio.guardar('ped_1', envio, actor);

    expect(tx.datosEntrega.create.mock.calls[0][0].data).toMatchObject({ pedidoId: 'ped_1', modalidad: 'ENVIO_LOCAL', ciudad: 'Lima', correo: 'ana@correo.com' });
  });

  it('actualiza cuando ya existen datos y deja nulos los campos al pasar a recojo', async () => {
    const { servicio, tx } = crearEntorno();
    tx.datosEntrega.findUnique.mockResolvedValue({ id: 'ent_1' });

    await servicio.guardar('ped_1', { modalidad: 'RECOJO_EN_LOCAL', nombreCompleto: 'Ana Ruiz', dni: '12345678' }, actor);

    expect(tx.datosEntrega.update.mock.calls[0][0]).toMatchObject({
      where: { id: 'ent_1' },
      data: { modalidad: 'RECOJO_EN_LOCAL', nombreCompleto: 'Ana Ruiz', dni: '12345678', celular: null, ciudad: null, agencia: null, referencia: null, correo: null },
    });
    expect(tx.datosEntrega.create).not.toHaveBeenCalled();
  });

  it('el envío rechaza cualquier campo faltante o en blanco y lo nombra', async () => {
    const { servicio, tx } = crearEntorno();

    await expect(servicio.guardar('ped_1', { ...envio, agencia: undefined }, actor)).rejects.toThrow(/agencia/);
    await expect(servicio.guardar('ped_1', { ...envio, dni: '   ' }, actor)).rejects.toThrow(/dni/);
    expect(tx.datosEntrega.create).not.toHaveBeenCalled();
  });

  it('el recojo en local no admite datos de despacho', async () => {
    const { servicio } = crearEntorno();

    await expect(servicio.guardar('ped_1', { modalidad: 'RECOJO_EN_LOCAL', ciudad: 'Lima' }, actor)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('guarda el distrito por separado y rechaza distrito en recojo', async () => {
    const { servicio, tx } = crearEntorno();
    await servicio.guardar('ped_1', { ...envio, distrito: 'La Victoria' }, actor);
    expect(tx.datosEntrega.create.mock.calls[0][0].data.distrito).toBe('La Victoria');
    await expect(servicio.guardar('ped_1', { modalidad: 'RECOJO_EN_LOCAL', distrito: 'La Victoria' }, actor)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rechaza un código nuevo en recojo, pero conserva uno antiguo sin modificarlo', async () => {
    const { servicio, tx } = crearEntorno();
    tx.datosEntrega.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'ent_1', modalidad: 'RECOJO_EN_LOCAL', codigoRecojo: 'ANTIGUO' });
    await expect(servicio.guardar('ped_1', { modalidad: 'RECOJO_EN_LOCAL', nombreCompleto: 'Ana Ruiz', dni: '12345678', codigoRecojo: 'NUEVO' }, actor)).rejects.toBeInstanceOf(BadRequestException);
    await servicio.guardar('ped_1', { modalidad: 'RECOJO_EN_LOCAL', nombreCompleto: 'Ana Ruiz', dni: '12345678', codigoRecojo: 'ANTIGUO' }, actor);
    expect(tx.datosEntrega.update.mock.calls[0][0].data.codigoRecojo).toBe('ANTIGUO');
  });

  it('requiere una sola persona autorizada con DNI válido para recojo', async () => {
    const { servicio, tx } = crearEntorno();
    await expect(servicio.guardar('ped_1', { modalidad: 'RECOJO_EN_LOCAL' }, actor)).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.guardar('ped_1', { modalidad: 'RECOJO_EN_LOCAL', nombreCompleto: 'Ana', dni: '12' }, actor)).rejects.toBeInstanceOf(BadRequestException);
    await servicio.guardar('ped_1', { modalidad: 'RECOJO_EN_LOCAL', nombreCompleto: 'Ana Ruiz', dni: '12345678', celular: '999123456' }, actor);
    expect(tx.datosEntrega.create.mock.calls[0][0].data).toMatchObject({ nombreCompleto: 'Ana Ruiz', dni: '12345678', celular: '999123456' });
  });

  it('exige motivo al actualizar una entrega después del cierre comercial', async () => {
    const { servicio, tx } = crearEntorno();
    tx.datosEntrega.findUnique.mockResolvedValue({ id: 'ent_1' });
    tx.bloquePedido.findUnique.mockResolvedValue({ estado: 'CERRADO' });
    await expect(servicio.guardar('ped_1', envio, actor)).rejects.toThrow(/motivo/i);
    await servicio.guardar('ped_1', { ...envio, motivoCambio: 'Cambio solicitado por el cliente' }, actor);
    expect(tx.datosEntrega.update).toHaveBeenCalled();
  });

  it('registra en auditoría el motivo de un cambio de entrega después del cierre', async () => {
    const { servicio, tx } = crearEntorno();
    tx.bloquePedido.findUnique.mockResolvedValue({ estado: 'CERRADO' });
    tx.datosEntrega.findUnique
      .mockResolvedValueOnce({ id: 'ent_1', modalidad: 'ENVIO_LOCAL', codigoRecojo: null })
      .mockResolvedValueOnce({ id: 'ent_1', ciudad: 'Lima' })
      .mockResolvedValueOnce({ id: 'ent_1', ciudad: 'Cusco' });
    await servicio.guardar('ped_1', { ...envio, ciudad: 'Cusco', motivoCambio: 'Cambio autorizado' }, actor);
    expect(tx.registroCambio.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ entidad: 'DatosEntrega', campo: 'ciudad', motivo: 'Cambio autorizado', autorUsuarioId: 'usr_rec' }) }));
  });

  it('bloquea los datos de entrega después de entregar el paquete a la agencia, incluso con motivo', async () => {
    const { servicio, tx } = crearEntorno();
    tx.datosEntrega.findUnique.mockResolvedValue({ id: 'ent_1', modalidad: 'ENVIO_LOCAL', entregadoAgenciaEn: new Date() });
    await expect(servicio.guardar('ped_1', { ...envio, motivoCambio: 'Cambio solicitado' }, actor)).rejects.toThrow(/datos de entrega están bloqueados/);
    expect(tx.datosEntrega.update).not.toHaveBeenCalled();
  });

  it('requiere coordinación y motivo para corregir datos de un envío ya despachado', async () => {
    const { servicio, tx } = crearEntorno();
    tx.datosEntrega.findUnique.mockResolvedValue({ id: 'ent_1', modalidad: 'ENVIO_LOCAL', entregadoAgenciaEn: new Date() });
    await expect(servicio.guardar('ped_1', { ...envio, correccionCoordinada: true }, actor)).rejects.toThrow(/motivo/);
    await expect(servicio.guardar('ped_1', { modalidad: 'RECOJO_EN_LOCAL', nombreCompleto: 'Ana Ruiz', dni: '12345678', correccionCoordinada: true, motivoCambio: 'Coordinado' }, actor)).rejects.toThrow(/modalidad/);
    await servicio.guardar('ped_1', { ...envio, correccionCoordinada: true, motivoCambio: 'Coordinado con la agencia' }, actor);
    expect(tx.datosEntrega.update).toHaveBeenCalled();
  });

  it('no permite modificar entrega de un pedido terminal', async () => {
    const { servicio, tx } = crearEntorno();
    tx.pedido.findUnique.mockResolvedValue({ estado: 'ENTREGADO' });
    await expect(servicio.guardar('ped_1', envio, actor)).rejects.toThrow(/ENTREGADO/);
  });

  it('exige ubicación completa de envío y guarda la agencia de destino por separado', async () => {
    const { servicio, tx } = crearEntorno();
    await expect(servicio.guardar('ped_1', { ...envio, provincia: undefined }, actor)).rejects.toThrow(/departamento, provincia y distrito/);
    await servicio.guardar('ped_1', { ...envio, agenciaDestino: 'Cayma', referencia: undefined }, actor);
    expect(tx.datosEntrega.create.mock.calls[0][0].data).toMatchObject({ departamento: 'Lima', provincia: 'Lima', distrito: 'La Victoria', agenciaDestino: 'Cayma', referencia: null });
  });

  it('un pedido inexistente responde 404', async () => {
    const { servicio, prisma } = crearEntorno();
    prisma.pedido.findUnique.mockResolvedValue(null);

    await expect(servicio.guardar('ped_x', envio, actor)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('consultar un pedido sin datos de entrega responde 404', async () => {
    const { servicio, prisma } = crearEntorno();
    prisma.datosEntrega.findUnique.mockResolvedValue(null);

    await expect(servicio.obtener('ped_1')).rejects.toThrow('aún no tiene datos de entrega');
  });
});
