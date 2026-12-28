import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { AuditoriaService } from './auditoria.service';

function crearTx() {
  const delegados: Record<string, any> = {};
  const tx: any = {
    registroCambio: { create: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'ped_1' }]),
    otro: jest.fn(),
  };
  for (const nombre of ['prenda', 'grupo', 'ubicacionPersonalizacion']) {
    delegados[nombre] = {
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    };
    tx[nombre] = delegados[nombre];
  }
  return { tx, delegados };
}

async function crearServicio(tx?: any) {
  const prisma: any = { registroCambio: { create: jest.fn() } };
  if (tx) prisma.$transaction = jest.fn((operar: any) => operar(tx));
  const moduleRef = await Test.createTestingModule({
    providers: [AuditoriaService, { provide: PrismaService, useValue: prisma }],
  }).compile();
  return moduleRef.get(AuditoriaService);
}

const contexto = { pedidoId: 'ped_1', actor: { usuarioId: 'usr_1' } };
const contextoEnlace = { pedidoId: 'ped_1', actor: { enlaceId: 'enl_1' } };

describe('registro de cambios dentro de una transacción', () => {
  it('registrarCreacion guarda un resumen de la fila nueva sin campo', async () => {
    const { tx } = crearTx();
    const servicio = await crearServicio();

    await servicio.registrarCreacion(tx, contexto, 'Prenda', { id: 'pr_1', numero: '10' } as any);

    expect(tx.registroCambio.create.mock.calls[0][0].data).toMatchObject({
      pedidoId: 'ped_1',
      entidad: 'Prenda',
      entidadId: 'pr_1',
      campo: null,
      valorAnterior: Prisma.DbNull,
      valorNuevo: { id: 'pr_1', numero: '10' },
      origen: 'USUARIO',
      autorUsuarioId: 'usr_1',
    });
  });

  it('registrarEliminacion guarda la fila borrada como valor anterior', async () => {
    const { tx } = crearTx();
    const servicio = await crearServicio();

    await servicio.registrarEliminacion(tx, contexto, 'Prenda', { id: 'pr_1', numero: '10' } as any);

    expect(tx.registroCambio.create.mock.calls[0][0].data).toMatchObject({
      valorAnterior: { id: 'pr_1', numero: '10' },
      valorNuevo: Prisma.DbNull,
    });
  });

  it('registrarActualizacion escribe un renglón por campo cambiado', async () => {
    const { tx } = crearTx();
    const servicio = await crearServicio();

    await servicio.registrarActualizacion(tx, contexto, 'Prenda', 'pr_1', { id: 'pr_1', numero: '10', talla: 'M' }, { id: 'pr_1', numero: '7', talla: 'M' });

    expect(tx.registroCambio.create).toHaveBeenCalledTimes(1);
    expect(tx.registroCambio.create.mock.calls[0][0].data).toMatchObject({ campo: 'numero', valorAnterior: '10', valorNuevo: '7' });
  });

  it('el actor de enlace queda como CLIENTE_ENLACE sin usuario', async () => {
    const { tx } = crearTx();
    const servicio = await crearServicio();

    await servicio.registrarCampo(tx, contextoEnlace, 'Prenda', 'pr_1', 'numero', '10', '7');

    expect(tx.registroCambio.create.mock.calls[0][0].data).toMatchObject({
      origen: 'CLIENTE_ENLACE',
      autorUsuarioId: null,
      autorEnlaceId: 'enl_1',
    });
  });

  it('copia el motivo del contexto en cada renglón', async () => {
    const { tx } = crearTx();
    const servicio = await crearServicio();

    await servicio.registrarCampo(tx, { ...contexto, motivo: ' Cliente corrige ' }, 'Prenda', 'pr_1', 'numero', '10', '7');

    expect(tx.registroCambio.create.mock.calls[0][0].data.motivo).toBe('Cliente corrige');
  });
});

describe('envoltorios crear, actualizar y eliminar', () => {
  it('crear registra la fila que devuelve la operación', async () => {
    const { tx } = crearTx();
    const servicio = await crearServicio();

    const creada = await servicio.crear(tx, contexto, 'Grupo', async () => ({ id: 'g_1', nombre: 'Camisetas' }));

    expect(creada.id).toBe('g_1');
    expect(tx.registroCambio.create.mock.calls[0][0].data).toMatchObject({ entidad: 'Grupo', entidadId: 'g_1' });
  });

  it('actualizar compara la fila antes y después de la operación', async () => {
    const { tx, delegados } = crearTx();
    delegados.grupo.findUnique
      .mockResolvedValueOnce({ id: 'g_1', cantidadContratada: 10 })
      .mockResolvedValueOnce({ id: 'g_1', cantidadContratada: 12 });
    const servicio = await crearServicio();

    await servicio.actualizar(tx, contexto, 'Grupo', 'g_1', async () => 'listo');

    expect(tx.registroCambio.create.mock.calls[0][0].data).toMatchObject({
      campo: 'cantidadContratada',
      valorAnterior: 10,
      valorNuevo: 12,
    });
  });

  it('eliminar registra la fila que existía antes de borrarla', async () => {
    const { tx, delegados } = crearTx();
    delegados.grupo.findUnique.mockResolvedValue({ id: 'g_1', nombre: 'Camisetas' });
    const servicio = await crearServicio();

    await servicio.eliminar(tx, contexto, 'Grupo', 'g_1', async () => undefined);

    expect(tx.registroCambio.create.mock.calls[0][0].data).toMatchObject({
      valorAnterior: { id: 'g_1', nombre: 'Camisetas' },
      valorNuevo: Prisma.DbNull,
    });
  });

  it('si la operación falla no se escribe ningún registro', async () => {
    const { tx, delegados } = crearTx();
    delegados.grupo.findUnique.mockResolvedValue({ id: 'g_1' });
    const servicio = await crearServicio();

    await expect(
      servicio.actualizar(tx, contexto, 'Grupo', 'g_1', async () => {
        throw new Error('rechazada');
      }),
    ).rejects.toThrow('rechazada');
    expect(tx.registroCambio.create).not.toHaveBeenCalled();
  });
});

describe('auditar: transacción con registro automático', () => {
  it('registra create, update y delete de los modelos auditados', async () => {
    const { tx, delegados } = crearTx();
    delegados.prenda.create.mockResolvedValue({ id: 'pr_1', numero: '1' });
    delegados.prenda.findUnique
      .mockResolvedValueOnce({ id: 'pr_1', numero: '1' })
      .mockResolvedValueOnce({ id: 'pr_1', numero: '2' })
      .mockResolvedValueOnce({ id: 'pr_1', numero: '2' });
    delegados.prenda.update.mockResolvedValue({ id: 'pr_1', numero: '2' });
    delegados.prenda.delete.mockResolvedValue({ id: 'pr_1' });
    const servicio = await crearServicio();
    const auditada = servicio.auditar(tx, contexto);

    await auditada.prenda.create({ data: {} } as any);
    await auditada.prenda.update({ where: { id: 'pr_1' }, data: {} } as any);
    await auditada.prenda.delete({ where: { id: 'pr_1' } } as any);

    const registros = tx.registroCambio.create.mock.calls.map((llamada: any) => llamada[0].data);
    expect(registros).toHaveLength(3);
    expect(registros[0]).toMatchObject({ entidad: 'Prenda', campo: null, valorNuevo: { id: 'pr_1', numero: '1' } });
    expect(registros[1]).toMatchObject({ campo: 'numero', valorAnterior: '1', valorNuevo: '2' });
    expect(registros[2]).toMatchObject({ valorAnterior: { id: 'pr_1', numero: '2' }, valorNuevo: Prisma.DbNull });
  });

  it('no audita modelos que no están en la lista ni las consultas', async () => {
    const { tx, delegados } = crearTx();
    delegados.ubicacionPersonalizacion.create.mockResolvedValue({ id: 'u_1' });
    delegados.prenda.findUnique.mockResolvedValue({ id: 'pr_1' });
    const servicio = await crearServicio();
    const auditada = servicio.auditar(tx, contexto);

    await auditada.ubicacionPersonalizacion.create({ data: {} } as any);
    await auditada.prenda.findUnique({ where: { id: 'pr_1' } });
    await auditada.$queryRaw`SELECT 1`;

    expect(tx.registroCambio.create).not.toHaveBeenCalled();
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('un update sin id simple se ejecuta sin registrar', async () => {
    const { tx, delegados } = crearTx();
    delegados.prenda.update.mockResolvedValue({ id: 'pr_1' });
    const servicio = await crearServicio();
    const auditada = servicio.auditar(tx, contexto);

    await auditada.prenda.update({ where: { grupoId_numero: { grupoId: 'g', numero: '1' } }, data: {} } as any);

    expect(delegados.prenda.update).toHaveBeenCalledTimes(1);
    expect(tx.registroCambio.create).not.toHaveBeenCalled();
  });

  it('updateMany y las demás operaciones masivas pasan sin registrar', async () => {
    const { tx, delegados } = crearTx();
    const servicio = await crearServicio();
    const auditada = servicio.auditar(tx, contexto);

    await auditada.prenda.updateMany({ where: {}, data: {} } as any);

    expect(delegados.prenda.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.registroCambio.create).not.toHaveBeenCalled();
  });
});

describe('transaccion', () => {
  it('bloquea el pedido y entrega una transacción auditada con el actor indicado', async () => {
    const { tx, delegados } = crearTx();
    delegados.grupo.create.mockResolvedValue({ id: 'g_1' });
    const servicio = await crearServicio(tx);

    await servicio.transaccion('ped_1', { usuarioId: 'usr_9' }, (auditada) => auditada.grupo.create({ data: {} } as any), 'Alta inicial');

    expect(String(tx.$queryRaw.mock.calls[0][0].join('?'))).toContain('FOR UPDATE');
    expect(tx.registroCambio.create.mock.calls[0][0].data).toMatchObject({
      pedidoId: 'ped_1',
      autorUsuarioId: 'usr_9',
      motivo: 'Alta inicial',
    });
  });
});
