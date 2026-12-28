import { Test } from '@nestjs/testing';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { TipoCliente, TipoDocumento } from '@prisma/client';
import { ClienteService } from './cliente.service';
import { PrismaService } from '../../../core/prisma/prisma.service';

function buildPrismaMock() {
  const prisma: any = {
    cliente: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      update: jest.fn(),
    },
    clienteContacto: {
      create: jest.fn(),
      createMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  prisma.$transaction = jest.fn((callback: any) => callback(prisma));
  return prisma;
}

async function crearServicio(prisma: any): Promise<ClienteService> {
  const moduleRef = await Test.createTestingModule({
    providers: [ClienteService, { provide: PrismaService, useValue: prisma }],
  }).compile();
  return moduleRef.get(ClienteService);
}

const contactoPrincipal = {
  nombreCompleto: 'David Pérez',
  cargo: 'Delegado',
  telefono: '999888777',
  esPrincipal: true,
};

const dtoColegio = {
  tipo: TipoCliente.COLEGIO,
  tipoDocumento: TipoDocumento.RUC,
  numeroDocumento: '20123456789',
  nombreFacturacion: 'Colegio San Agustin S.A.C.',
  contactos: [contactoPrincipal],
};

describe('create', () => {
  it('guarda el cliente y sus contactos en una sola transacción', async () => {
    const prisma = buildPrismaMock();
    prisma.cliente.findUnique.mockResolvedValue(null);
    prisma.cliente.create.mockResolvedValue({ id: 'cli_1' });
    prisma.cliente.findUniqueOrThrow.mockResolvedValue({ id: 'cli_1', contactos: [] });
    const service = await crearServicio(prisma);

    await service.create(dtoColegio);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const contactos = prisma.clienteContacto.createMany.mock.calls[0][0].data;
    expect(contactos).toHaveLength(1);
    expect(contactos[0]).toMatchObject({ clienteId: 'cli_1', nombreCompleto: 'David Pérez', esPrincipal: true });
  });

  it('PARTICULAR sin contactos: genera el contacto principal con los datos de la persona', async () => {
    const prisma = buildPrismaMock();
    prisma.cliente.findUnique.mockResolvedValue(null);
    prisma.cliente.create.mockResolvedValue({ id: 'cli_1' });
    prisma.cliente.findUniqueOrThrow.mockResolvedValue({ id: 'cli_1', contactos: [] });
    const service = await crearServicio(prisma);

    await service.create({
      tipo: TipoCliente.PARTICULAR,
      tipoDocumento: TipoDocumento.DNI,
      numeroDocumento: '12345678',
      nombreFacturacion: 'Juan Pérez',
      telefono: '999111222',
    });

    const contactos = prisma.clienteContacto.createMany.mock.calls[0][0].data;
    expect(contactos).toHaveLength(1);
    expect(contactos[0]).toMatchObject({ nombreCompleto: 'Juan Pérez', telefono: '999111222', esPrincipal: true });
  });

  it('PARTICULAR sin contactos ni teléfono ni correo: rechaza sin tocar la base', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await expect(
      service.create({
        tipo: TipoCliente.PARTICULAR,
        tipoDocumento: TipoDocumento.DNI,
        numeroDocumento: '12345678',
        nombreFacturacion: 'Juan Pérez',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.cliente.create).not.toHaveBeenCalled();
  });

  it('rechaza una organización sin contactos', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await expect(service.create({ ...dtoColegio, contactos: [] })).rejects.toThrow(BadRequestException);
    expect(prisma.cliente.create).not.toHaveBeenCalled();
  });

  it('rechaza dos contactos principales', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await expect(
      service.create({ ...dtoColegio, contactos: [contactoPrincipal, { ...contactoPrincipal, nombreCompleto: 'Otra' }] }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rechaza CLUB con DNI', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await expect(
      service.create({ ...dtoColegio, tipo: TipoCliente.CLUB, tipoDocumento: TipoDocumento.DNI, numeroDocumento: '12345678' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('lanza ConflictException si el documento ya está registrado', async () => {
    const prisma = buildPrismaMock();
    prisma.cliente.findUnique.mockResolvedValue({ id: 'cli_existente' });
    const service = await crearServicio(prisma);

    await expect(service.create(dtoColegio)).rejects.toThrow(ConflictException);
    expect(prisma.cliente.create).not.toHaveBeenCalled();
  });
});

describe('findOne', () => {
  it('lanza NotFoundException si el cliente no existe', async () => {
    const prisma = buildPrismaMock();
    prisma.cliente.findUnique.mockResolvedValue(null);
    const service = await crearServicio(prisma);

    await expect(service.findOne('inexistente')).rejects.toThrow(NotFoundException);
  });
});

describe('update', () => {
  const actual = {
    id: 'cli_1',
    tipo: TipoCliente.COLEGIO,
    tipoDocumento: TipoDocumento.RUC,
    numeroDocumento: '20123456789',
    nombreFacturacion: 'Colegio',
    nombreComercial: null,
  };

  it('valida la combinación resultante de tipo y documento', async () => {
    const prisma = buildPrismaMock();
    prisma.cliente.findUnique.mockResolvedValue(actual);
    const service = await crearServicio(prisma);

    await expect(service.update('cli_1', { tipo: TipoCliente.PARTICULAR })).rejects.toThrow(BadRequestException);
    expect(prisma.cliente.update).not.toHaveBeenCalled();
  });

  it('lanza ConflictException si el nuevo documento pertenece a otro cliente', async () => {
    const prisma = buildPrismaMock();
    prisma.cliente.findUnique.mockResolvedValueOnce(actual).mockResolvedValueOnce({ id: 'cli_2' });
    const service = await crearServicio(prisma);

    await expect(service.update('cli_1', { numeroDocumento: '20999999999' })).rejects.toThrow(ConflictException);
  });
});

describe('contactos', () => {
  it('addContacto principal desmarca al principal anterior antes de crear', async () => {
    const prisma = buildPrismaMock();
    prisma.cliente.findUnique.mockResolvedValue({ id: 'cli_1' });
    prisma.clienteContacto.create.mockResolvedValue({ id: 'con_2' });
    const service = await crearServicio(prisma);

    await service.addContacto('cli_1', { nombreCompleto: 'Nueva Persona', telefono: '999', esPrincipal: true });

    expect(prisma.clienteContacto.updateMany).toHaveBeenCalledWith({
      where: { clienteId: 'cli_1', esPrincipal: true },
      data: { esPrincipal: false },
    });
    expect(prisma.clienteContacto.updateMany.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.clienteContacto.create.mock.invocationCallOrder[0],
    );
  });

  it('addContacto no principal no toca al principal existente', async () => {
    const prisma = buildPrismaMock();
    prisma.cliente.findUnique.mockResolvedValue({ id: 'cli_1' });
    prisma.clienteContacto.create.mockResolvedValue({ id: 'con_2' });
    const service = await crearServicio(prisma);

    await service.addContacto('cli_1', { nombreCompleto: 'Nueva Persona', telefono: '999' });

    expect(prisma.clienteContacto.updateMany).not.toHaveBeenCalled();
  });

  it('updateContacto rechaza quitar la marca de principal sin designar otro', async () => {
    const prisma = buildPrismaMock();
    prisma.clienteContacto.findFirst.mockResolvedValue({
      id: 'con_1',
      nombreCompleto: 'David',
      telefono: '999',
      esPrincipal: true,
      esRepresentanteLegal: false,
      representacionVerificadaEn: null,
    });
    const service = await crearServicio(prisma);

    await expect(service.updateContacto('cli_1', 'con_1', { esPrincipal: false })).rejects.toThrow(BadRequestException);
  });

  it('updateContacto no encuentra un contacto de otro cliente', async () => {
    const prisma = buildPrismaMock();
    prisma.clienteContacto.findFirst.mockResolvedValue(null);
    const service = await crearServicio(prisma);

    await expect(service.updateContacto('cli_1', 'con_ajeno', { cargo: 'Director' })).rejects.toThrow(NotFoundException);
  });

  it('updateContacto retira la verificación si deja de ser representante legal', async () => {
    const prisma = buildPrismaMock();
    prisma.clienteContacto.findFirst.mockResolvedValue({
      id: 'con_1',
      nombreCompleto: 'David',
      telefono: '999',
      esPrincipal: false,
      esRepresentanteLegal: true,
      representacionVerificadaEn: new Date(),
    });
    prisma.clienteContacto.update.mockResolvedValue({});
    const service = await crearServicio(prisma);

    await service.updateContacto('cli_1', 'con_1', { esRepresentanteLegal: false });

    const data = prisma.clienteContacto.update.mock.calls[0][0].data;
    expect(data.representacionVerificadaEn).toBeNull();
    expect(data.representacionVerificadaPorId).toBeNull();
  });
});

describe('R-C14 · verificarRepresentacion', () => {
  it('registra fecha y el usuario autenticado como verificador', async () => {
    const prisma = buildPrismaMock();
    prisma.clienteContacto.findFirst.mockResolvedValue({ id: 'con_1', esRepresentanteLegal: true });
    prisma.clienteContacto.update.mockResolvedValue({});
    const service = await crearServicio(prisma);

    await service.verificarRepresentacion('cli_1', 'con_1', 'usr_admin');

    const data = prisma.clienteContacto.update.mock.calls[0][0].data;
    expect(data.representacionVerificadaPorId).toBe('usr_admin');
    expect(data.representacionVerificadaEn).toBeInstanceOf(Date);
  });

  it('rechaza verificar a un contacto que no fue declarado representante legal', async () => {
    const prisma = buildPrismaMock();
    prisma.clienteContacto.findFirst.mockResolvedValue({ id: 'con_1', esRepresentanteLegal: false });
    const service = await crearServicio(prisma);

    await expect(service.verificarRepresentacion('cli_1', 'con_1', 'usr_admin')).rejects.toThrow(BadRequestException);
    expect(prisma.clienteContacto.update).not.toHaveBeenCalled();
  });
});

describe('findAll', () => {
  it('por defecto solo lista clientes activos', async () => {
    const prisma = buildPrismaMock();
    prisma.cliente.findMany.mockResolvedValue([]);
    const service = await crearServicio(prisma);

    await service.findAll();

    expect(prisma.cliente.findMany.mock.calls[0][0].where).toEqual({ activo: true });
  });

  it('con incluirInactivos no filtra por estado y combina la búsqueda', async () => {
    const prisma = buildPrismaMock();
    prisma.cliente.findMany.mockResolvedValue([]);
    const service = await crearServicio(prisma);

    await service.findAll('colegio', true);

    const where = prisma.cliente.findMany.mock.calls[0][0].where;
    expect(where.activo).toBeUndefined();
    expect(where.OR).toHaveLength(3);
  });
});

describe('desactivar y activar (los clientes no se borran)', () => {
  it('el servicio ya no ofrece un borrado de clientes', async () => {
    const service = await crearServicio(buildPrismaMock());
    expect((service as any).remove).toBeUndefined();
  });

  it('desactivar conserva la fila, los contactos y los pedidos', async () => {
    const prisma = buildPrismaMock();
    prisma.cliente.findUnique.mockResolvedValue({ id: 'cli_1' });
    prisma.cliente.update.mockResolvedValue({ id: 'cli_1', activo: false, contactos: [] });
    const service = await crearServicio(prisma);

    const resultado = await service.desactivar('cli_1');

    expect(resultado.activo).toBe(false);
    expect(prisma.cliente.update.mock.calls[0][0]).toMatchObject({ where: { id: 'cli_1' }, data: { activo: false } });
  });

  it('activar vuelve a dejarlo disponible para pedidos nuevos', async () => {
    const prisma = buildPrismaMock();
    prisma.cliente.findUnique.mockResolvedValue({ id: 'cli_1' });
    prisma.cliente.update.mockResolvedValue({ id: 'cli_1', activo: true, contactos: [] });
    const service = await crearServicio(prisma);

    await service.activar('cli_1');

    expect(prisma.cliente.update.mock.calls[0][0].data).toEqual({ activo: true });
  });

  it('un cliente inexistente responde 404 y no escribe', async () => {
    const prisma = buildPrismaMock();
    prisma.cliente.findUnique.mockResolvedValue(null);
    const service = await crearServicio(prisma);

    await expect(service.desactivar('nada')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.cliente.update).not.toHaveBeenCalled();
  });
});
