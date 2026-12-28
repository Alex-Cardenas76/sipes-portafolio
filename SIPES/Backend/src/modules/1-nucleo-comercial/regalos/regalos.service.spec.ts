import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { RegalosService } from './regalos.service';

const actor = { usuarioId: 'usr_rec' };
const camiseta = { codigo: 'CAMISETA', cantidadCamisetas: 1, cantidadShorts: 0, cantidadParesMedias: 0, cantidadFaldas: 0 };
const prendas = (cantidad: number, tipoPrenda: string) => Array.from({ length: cantidad }, () => ({ tipoPrenda, tipoProducto: camiseta }));

function errorDeBase(mensaje: string) {
  return new Prisma.PrismaClientKnownRequestError('raw', {
    code: 'P2010',
    clientVersion: '5.22.0',
    meta: { code: 'P0001', message: `ERROR: ${mensaje}` },
  });
}

function crearEntorno(productosDeVenta = 24, acordados: Array<Record<string, unknown>> = []) {
  const db: any = {
    pedido: { findUnique: jest.fn().mockResolvedValue({ id: 'ped_1' }) },
    prenda: { findMany: jest.fn().mockResolvedValue(prendas(productosDeVenta, 'VENTA')) },
    regaloAcordado: {
      findMany: jest.fn().mockResolvedValue(acordados),
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
      delete: jest.fn().mockResolvedValue({}),
    },
  };
  const auditoria: any = { transaccion: jest.fn((_pedido: string, _actor: unknown, operar: (t: unknown) => unknown) => operar(db)) };
  return { db, auditoria, servicio: new RegalosService(db, auditoria) };
}

const acordado = (tipo: string, cantidad: number, observaciones: string | null = null) => ({ id: `rg_${tipo}`, tipo, cantidad, observaciones });

describe('RegalosService.obtener', () => {
  it('resume los regalos acordados y el máximo según los productos de venta', async () => {
    const { servicio } = crearEntorno(30, [acordado('CAMISETA', 1)]);

    const resumen = await servicio.obtener('ped_1');

    expect(resumen).toMatchObject({ productosDeVenta: 30, maximo: 2, totalAcordado: 1, camisetasAcordadas: 1 });
  });

  it('un pedido inexistente responde 404', async () => {
    const { servicio, db } = crearEntorno();
    db.pedido.findUnique.mockResolvedValue(null);

    await expect(servicio.obtener('nada')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('RegalosService.definir', () => {
  it('acuerda regalos individuales con el usuario que los registró', async () => {
    const { servicio, db } = crearEntorno(24);

    await servicio.definir('ped_1', { regalos: [{ tipo: 'CAMISETA', cantidad: 1, observaciones: ' Por WhatsApp ' }, { tipo: 'BANDEROLA', cantidad: 1 }] }, actor);

    expect(db.regaloAcordado.create).toHaveBeenCalledTimes(2);
    expect(db.regaloAcordado.create).toHaveBeenCalledWith({ data: { pedidoId: 'ped_1', tipo: 'CAMISETA', cantidad: 1, observaciones: 'Por WhatsApp', registradoPorId: 'usr_rec' } });
    expect(db.regaloAcordado.create).toHaveBeenCalledWith({ data: { pedidoId: 'ped_1', tipo: 'BANDEROLA', cantidad: 1, observaciones: null, registradoPorId: 'usr_rec' } });
  });

  it('permite repetir el mismo tipo hasta el máximo: con 24 productos, dos camisetas', async () => {
    const { servicio, db } = crearEntorno(24);

    await servicio.definir('ped_1', { regalos: [{ tipo: 'CAMISETA', cantidad: 2 }] }, actor);

    expect(db.regaloAcordado.create).toHaveBeenCalledWith({ data: expect.objectContaining({ tipo: 'CAMISETA', cantidad: 2 }) });
  });

  it('permite acordar menos que el máximo, o ninguno', async () => {
    const { servicio, db } = crearEntorno(36);

    await servicio.definir('ped_1', { regalos: [{ tipo: 'CINTA_CAPITAN', cantidad: 1 }] }, actor);
    await servicio.definir('ped_1', { regalos: [] }, actor);

    expect(db.regaloAcordado.create).toHaveBeenCalledTimes(1);
  });

  it('rechaza acordar más regalos que uno por cada 12 productos de venta', async () => {
    const { servicio, db } = crearEntorno(23);

    await expect(servicio.definir('ped_1', { regalos: [{ tipo: 'CAMISETA', cantidad: 1 }, { tipo: 'CINTA_CAPITAN', cantidad: 1 }] }, actor)).rejects.toThrow(
      'Se pidieron 2 regalos y con 23 productos de venta el máximo es 1.',
    );
    expect(db.regaloAcordado.create).not.toHaveBeenCalled();
  });

  it('con menos de 12 productos no se puede acordar ningún regalo', async () => {
    const { servicio } = crearEntorno(11);

    await expect(servicio.definir('ped_1', { regalos: [{ tipo: 'BANDEROLA', cantidad: 1 }] }, actor)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('los regalos no generan regalos: solo cuentan las prendas de venta', async () => {
    const { servicio, db } = crearEntorno(11);
    db.prenda.findMany.mockResolvedValue([...prendas(11, 'VENTA'), ...prendas(5, 'OBSEQUIO')]);

    await expect(servicio.definir('ped_1', { regalos: [{ tipo: 'CAMISETA', cantidad: 1 }] }, actor)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('reemplaza lo anterior: quita lo que ya no está, actualiza lo que cambió y no toca lo igual', async () => {
    const { servicio, db } = crearEntorno(36, [acordado('CAMISETA', 1), acordado('CINTA_CAPITAN', 1), acordado('BANDEROLA', 1)]);

    await servicio.definir('ped_1', { regalos: [{ tipo: 'CAMISETA', cantidad: 2 }, { tipo: 'BANDEROLA', cantidad: 1 }] }, actor);

    expect(db.regaloAcordado.delete).toHaveBeenCalledTimes(1);
    expect(db.regaloAcordado.delete).toHaveBeenCalledWith({ where: { id: 'rg_CINTA_CAPITAN' } });
    expect(db.regaloAcordado.update).toHaveBeenCalledTimes(1);
    expect(db.regaloAcordado.update).toHaveBeenCalledWith({ where: { id: 'rg_CAMISETA' }, data: { cantidad: 2, observaciones: null } });
    expect(db.regaloAcordado.create).not.toHaveBeenCalled();
  });

  it('rechaza un mismo tipo repetido en la lista, sin tocar nada', async () => {
    const { servicio, auditoria } = crearEntorno(36);

    await expect(servicio.definir('ped_1', { regalos: [{ tipo: 'CAMISETA', cantidad: 1 }, { tipo: 'CAMISETA', cantidad: 1 }] }, actor)).rejects.toThrow('una sola vez');
    expect(auditoria.transaccion).not.toHaveBeenCalled();
  });

  it('solo un usuario acuerda regalos', async () => {
    const { servicio } = crearEntorno(24);

    await expect(servicio.definir('ped_1', { regalos: [{ tipo: 'CAMISETA', cantidad: 1 }] }, { enlaceId: 'enl_1' })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('con la Lista cerrada la base rechaza el cambio y se informa como conflicto', async () => {
    const { servicio, db } = crearEntorno(24);
    db.regaloAcordado.create.mockRejectedValue(errorDeBase('Los regalos de camiseta no cambian con la Lista cerrada; reabra la Lista para modificarlos'));

    await expect(servicio.definir('ped_1', { regalos: [{ tipo: 'CAMISETA', cantidad: 1 }] }, actor)).rejects.toBeInstanceOf(ConflictException);
  });

  it('con la preparación aprobada la base rechaza cambiar la banderola y se informa como conflicto', async () => {
    const { servicio, db } = crearEntorno(24);
    db.regaloAcordado.create.mockRejectedValue(errorDeBase('La preparación ya está aprobada; la banderola de regalo no se puede cambiar'));

    await expect(servicio.definir('ped_1', { regalos: [{ tipo: 'BANDEROLA', cantidad: 1 }] }, actor)).rejects.toBeInstanceOf(ConflictException);
  });

  it('un pedido inexistente responde 404', async () => {
    const { servicio, db } = crearEntorno(24);
    db.pedido.findUnique.mockResolvedValue(null);

    await expect(servicio.definir('nada', { regalos: [] }, actor)).rejects.toBeInstanceOf(NotFoundException);
  });
});
