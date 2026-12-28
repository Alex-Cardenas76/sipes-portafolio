import { NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { DocumentosFuenteService } from './documentos-fuente.service';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';

const archivo = {
  originalname: 'lista.pdf',
  mimetype: 'application/pdf',
  buffer: Buffer.from('%PDF-1.4'),
  size: 8,
} as Express.Multer.File;

function crear() {
  const tx: any = {
    documentoFuentePedido: { create: jest.fn().mockResolvedValue({ id: 'doc_1', pedidoId: 'ped_1' }) },
    registroCambio: { create: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'ped_1' }]),
  };
  const prisma: any = {
    pedido: { findUnique: jest.fn().mockResolvedValue({ id: 'ped_1' }) },
    documentoFuentePedido: { findFirst: jest.fn() },
    registroCambio: { create: jest.fn() },
    $transaction: jest.fn((operar: any) => operar(tx)),
  };
  const archivos = {
    subir: jest.fn().mockResolvedValue({ path: 'ped_1/a.pdf', referencia: 'storage://sipes-fuentes/ped_1/a.pdf' }),
    firmar: jest.fn(),
    limpiarNoRegistrado: jest.fn().mockResolvedValue(undefined),
  };
  const servicio = new DocumentosFuenteService(prisma, archivos as any, new AuditoriaService(prisma));
  return { servicio, prisma, tx, archivos };
}

describe('DocumentosFuenteService con fallos de Storage y de base', () => {
  it('si Storage falla al subir no escribe nada en la base', async () => {
    const { servicio, prisma, archivos } = crear();
    archivos.subir.mockRejectedValue(new ServiceUnavailableException('caído'));

    await expect(servicio.guardar('ped_1', archivo, 'usr_1')).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('si la base rechaza el registro elimina el archivo ya subido y devuelve el error original', async () => {
    const { servicio, tx, archivos } = crear();
    const rechazo = new Error('pedido cerrado');
    tx.documentoFuentePedido.create.mockRejectedValue(rechazo);

    await expect(servicio.guardar('ped_1', archivo, 'usr_1')).rejects.toBe(rechazo);
    expect(archivos.limpiarNoRegistrado).toHaveBeenCalledWith('ped_1/a.pdf');
  });

  it('si además falla la limpieza, igual se informa el error original de la base', async () => {
    const { servicio, tx, archivos } = crear();
    const rechazo = new Error('pedido cerrado');
    tx.documentoFuentePedido.create.mockRejectedValue(rechazo);
    archivos.limpiarNoRegistrado.mockRejectedValue(new ServiceUnavailableException('caído'));

    await expect(servicio.guardar('ped_1', archivo, 'usr_1')).rejects.toBe(rechazo);
  });

  it('un pedido inexistente no sube el archivo', async () => {
    const { servicio, prisma, archivos } = crear();
    prisma.pedido.findUnique.mockResolvedValue(null);

    await expect(servicio.guardar('ped_x', archivo, 'usr_1')).rejects.toBeInstanceOf(NotFoundException);
    expect(archivos.subir).not.toHaveBeenCalled();
  });

  it('la descarga de un documento ajeno al pedido responde 404 sin pedir firma', async () => {
    const { servicio, prisma, archivos } = crear();
    prisma.documentoFuentePedido.findFirst.mockResolvedValue(null);

    await expect(servicio.enlaceDescarga('ped_1', 'doc_otro')).rejects.toBeInstanceOf(NotFoundException);
    expect(archivos.firmar).not.toHaveBeenCalled();
  });

  it('si Storage no puede firmar la descarga se propaga el 503', async () => {
    const { servicio, prisma, archivos } = crear();
    prisma.documentoFuentePedido.findFirst.mockResolvedValue({ archivoUrl: 'storage://sipes-fuentes/ped_1/a.pdf' });
    archivos.firmar.mockRejectedValue(new ServiceUnavailableException('caído'));

    await expect(servicio.enlaceDescarga('ped_1', 'doc_1')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
