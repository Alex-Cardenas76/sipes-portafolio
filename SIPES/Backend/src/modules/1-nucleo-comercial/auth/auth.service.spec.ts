import { Test } from '@nestjs/testing';
import { UnauthorizedException, ConflictException, NotFoundException, ForbiddenException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { PrismaService } from '../../../core/prisma/prisma.service';

jest.mock('@nestjs/jwt', () => ({
  JwtService: jest.fn().mockImplementation(() => ({
    sign: jest.fn().mockReturnValue('token-jwt-mock'),
  })),
}));

import { JwtService } from '@nestjs/jwt';

function buildPrismaMock() {
  return {
    usuario: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
  };
}

async function crearServicio(prisma: any): Promise<AuthService> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      AuthService,
      { provide: PrismaService, useValue: prisma },
      { provide: JwtService, useValue: { sign: jest.fn().mockReturnValue('token-jwt-mock') } },
    ],
  }).compile();
  return moduleRef.get(AuthService);
}

const usuarioActivo: any = {
  id: 'usr_1',
  email: 'admin@sublitex.com',
  nombre: 'Admin',
  rol: 'ADMINISTRADOR',
  activo: true,
  passwordHash: '',
  versionSesion: 0,
};

beforeAll(async () => {
  usuarioActivo.passwordHash = await bcrypt.hash('password123', 10);
});

describe('login', () => {
  it('devuelve accessToken y datos del usuario con credenciales correctas', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue(usuarioActivo);
    const service = await crearServicio(prisma);

    const result = await service.login({ email: 'admin@sublitex.com', password: 'password123' });

    expect(result.accessToken).toBe('token-jwt-mock');
    expect(result.user.email).toBe('admin@sublitex.com');
    expect((result.user as any).password).toBeUndefined();
  });

  it('lanza UnauthorizedException con contrasena incorrecta', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue(usuarioActivo);
    const service = await crearServicio(prisma);

    await expect(
      service.login({ email: 'admin@sublitex.com', password: 'incorrecta' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('lanza UnauthorizedException si el usuario no existe', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue(null);
    const service = await crearServicio(prisma);

    await expect(
      service.login({ email: 'nadie@sublitex.com', password: 'abc' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('lanza UnauthorizedException si el usuario esta inactivo', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue({ ...usuarioActivo, activo: false });
    const service = await crearServicio(prisma);

    await expect(
      service.login({ email: 'admin@sublitex.com', password: 'password123' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});

describe('register', () => {
  it('crea usuario con password hasheada y no devuelve la password', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue(null);
    prisma.usuario.create.mockImplementation(async ({ data }: any) => ({
      id: 'usr_nuevo',
      email: data.email,
      nombre: data.nombre,
      rol: data.rol,
      activo: data.activo,
      creadoEn: new Date(),
    }));
    const service = await crearServicio(prisma);

    const result = await service.register({
      email: 'nuevo@sublitex.com',
      password: 'abc123',
      nombre: 'Nuevo',
      rol: 'RECEPCIONISTA' as any,
    });

    expect(result.email).toBe('nuevo@sublitex.com');
    expect((result as any).password).toBeUndefined();

    const dataPersistida = prisma.usuario.create.mock.calls[0][0].data;
    expect(dataPersistida.passwordHash).not.toBe('abc123');
    const esHash = await bcrypt.compare('abc123', dataPersistida.passwordHash);
    expect(esHash).toBe(true);
  });

  it('lanza ConflictException si el email ya existe', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue(usuarioActivo);
    const service = await crearServicio(prisma);

    await expect(
      service.register({ email: 'admin@sublitex.com', password: 'x', nombre: 'X', rol: 'RECEPCIONISTA' as any }),
    ).rejects.toThrow(ConflictException);
  });
});

describe('findAll', () => {
  it('devuelve todos los usuarios sin filtro', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findMany.mockResolvedValue([usuarioActivo]);
    const service = await crearServicio(prisma);

    const result = await service.findAll();

    expect(result).toHaveLength(1);
    expect(prisma.usuario.findMany.mock.calls[0][0].where).toBeUndefined();
  });

  it('filtra por rol cuando se indica', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findMany.mockResolvedValue([usuarioActivo]);
    const service = await crearServicio(prisma);

    await service.findAll('ADMINISTRADOR');

    const where = prisma.usuario.findMany.mock.calls[0][0].where;
    expect(where).toEqual({ rol: 'ADMINISTRADOR' });
  });
});

describe('findActiveDesigners', () => {
  it('devuelve solo diseñadores activos y selecciona únicamente id, nombre y activo', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findMany.mockResolvedValue([{ id: 'dis_1', nombre: 'Ana Torres', activo: true }]);
    const service = await crearServicio(prisma);

    const result = await service.findActiveDesigners();

    expect(result).toEqual([{ id: 'dis_1', nombre: 'Ana Torres', activo: true }]);
    expect(prisma.usuario.findMany.mock.calls[0][0]).toEqual({
      where: { rol: 'DISENO', activo: true },
      orderBy: { nombre: 'asc' },
      select: { id: true, nombre: true, rol: true, activo: true },
    });
  });
});

describe('findOne', () => {
  it('lanza NotFoundException si el id no existe', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue(null);
    const service = await crearServicio(prisma);

    await expect(service.findOne('id-inexistente')).rejects.toThrow(NotFoundException);
  });

  it('devuelve el usuario sin password cuando existe', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue({ id: 'usr_1', email: 'admin@sublitex.com' });
    const service = await crearServicio(prisma);

    const result = await service.findOne('usr_1');

    expect(result.id).toBe('usr_1');
    expect(prisma.usuario.findUnique.mock.calls[0][0].select.password).toBeUndefined();
  });
});

describe('update', () => {
  it('actualiza solo los campos enviados', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue({ ...usuarioActivo, id: 'usr_2', email: 'rec@sublitex.com', rol: 'RECEPCIONISTA' });
    prisma.usuario.update.mockResolvedValue({ id: 'usr_2', nombre: 'Nuevo nombre' });
    const service = await crearServicio(prisma);

    await service.update('usr_2', { nombre: 'Nuevo nombre' }, 'adm_9');

    expect(prisma.usuario.update.mock.calls[0][0].data).toEqual({ nombre: 'Nuevo nombre' });
  });

  it('permite desactivar un usuario', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue({ ...usuarioActivo, id: 'usr_2', email: 'rec@sublitex.com', rol: 'RECEPCIONISTA' });
    prisma.usuario.update.mockResolvedValue({ id: 'usr_2', activo: false });
    const service = await crearServicio(prisma);

    await service.update('usr_2', { activo: false }, 'adm_9');

    expect(prisma.usuario.update.mock.calls[0][0].data).toEqual({ activo: false, recuperacionHash: null, recuperacionExpiraEn: null, correoPendiente: null, cambioCorreoHash: null, cambioCorreoExpiraEn: null, versionSesion: { increment: 1 } });
  });

  it('lanza NotFoundException si el usuario no existe', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue(null);
    const service = await crearServicio(prisma);

    await expect(service.update('id-inexistente', { nombre: 'X' }, 'adm_9')).rejects.toThrow(NotFoundException);
    expect(prisma.usuario.update).not.toHaveBeenCalled();
  });
});

describe('changePassword', () => {
  it('lanza NotFoundException si el usuario no existe', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue(null);
    const service = await crearServicio(prisma);

    await expect(service.changePassword('id-x', 'actual', 'nueva', 'id-x', 'ADMINISTRADOR' as any)).rejects.toThrow(NotFoundException);
  });

  it('lanza UnauthorizedException si la contrasena actual es incorrecta', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue(usuarioActivo);
    const service = await crearServicio(prisma);

    await expect(service.changePassword('usr_1', 'incorrecta', 'nueva123', 'usr_1', 'RECEPCIONISTA' as any)).rejects.toThrow(UnauthorizedException);
  });

  it('actualiza la password hasheada cuando la actual es correcta', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue(usuarioActivo);
    prisma.usuario.updateMany.mockResolvedValue({ count: 1 });
    const service = await crearServicio(prisma);

    await service.changePassword('usr_1', 'password123', 'nueva456', 'usr_1', 'RECEPCIONISTA' as any);

    const dataUpdate = prisma.usuario.updateMany.mock.calls[0][0].data;
    const esHash = await bcrypt.compare('nueva456', dataUpdate.passwordHash);
    expect(esHash).toBe(true);
  });

  it('lanza ForbiddenException si un no administrador cambia la password de otro usuario', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await expect(
      service.changePassword('usr_2', 'actual', 'nueva456', 'usr_1', 'RECEPCIONISTA' as any),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.usuario.updateMany).not.toHaveBeenCalled();
  });

  it('permite al administrador cambiar la password de otro usuario sin la actual', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue(usuarioActivo);
    prisma.usuario.updateMany.mockResolvedValue({ count: 1 });
    const service = await crearServicio(prisma);

    await service.changePassword('usr_1', '', 'nueva456', 'adm_1', 'ADMINISTRADOR' as any);

    const dataUpdate = prisma.usuario.updateMany.mock.calls[0][0].data;
    expect(await bcrypt.compare('nueva456', dataUpdate.passwordHash)).toBe(true);
  });
});

describe('desactivar y activar (los usuarios no se borran)', () => {
  const recepcion = { ...usuarioActivo, id: 'usr_2', email: 'rec@sublitex.com', rol: 'RECEPCIONISTA' };
  const sistema = { ...usuarioActivo, id: 'usr_sis', email: 'sistema@sublitex.com', rol: 'ADMINISTRADOR' };

  it('el servicio ya no ofrece un borrado de usuarios', async () => {
    const service = await crearServicio(buildPrismaMock());
    expect((service as any).remove).toBeUndefined();
  });

  it('desactiva a un usuario sin borrarlo y conserva su fila', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue(recepcion);
    prisma.usuario.update.mockResolvedValue({ ...recepcion, activo: false });
    const service = await crearServicio(prisma);

    const resultado = await service.desactivar('usr_2', 'adm_9');

    expect(resultado.activo).toBe(false);
    expect(prisma.usuario.update.mock.calls[0][0]).toMatchObject({ where: { id: 'usr_2' }, data: { activo: false } });
  });

  it('un usuario inexistente responde 404', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue(null);
    const service = await crearServicio(prisma);

    await expect(service.desactivar('nada', 'adm_9')).rejects.toThrow(NotFoundException);
  });

  it('nadie puede desactivar su propia cuenta', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue(recepcion);
    const service = await crearServicio(prisma);

    await expect(service.desactivar('usr_2', 'usr_2')).rejects.toThrow('No puedes desactivar tu propia cuenta.');
    expect(prisma.usuario.update).not.toHaveBeenCalled();
  });

  it('el usuario del sistema no se desactiva ni cambia de rol', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue(sistema);
    const service = await crearServicio(prisma);

    await expect(service.desactivar('usr_sis', 'adm_9')).rejects.toBeInstanceOf(ConflictException);
    await expect(service.update('usr_sis', { rol: 'DESPACHO' as any }, 'adm_9')).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.usuario.update).not.toHaveBeenCalled();
  });

  it('no se desactiva ni se degrada al último administrador activo', async () => {
    const prisma = buildPrismaMock();
    const admin = { ...usuarioActivo, id: 'adm_1', email: 'otro@sublitex.com' };
    prisma.usuario.findUnique.mockResolvedValue(admin);
    prisma.usuario.count.mockResolvedValue(0);
    const service = await crearServicio(prisma);

    await expect(service.desactivar('adm_1', 'adm_9')).rejects.toThrow('Debe quedar al menos un administrador activo.');
    await expect(service.update('adm_1', { rol: 'RECEPCIONISTA' as any }, 'adm_9')).rejects.toThrow('Debe quedar al menos un administrador activo.');
    expect(prisma.usuario.update).not.toHaveBeenCalled();
  });

  it('con otro administrador activo sí se puede desactivar a un administrador', async () => {
    const prisma = buildPrismaMock();
    const admin = { ...usuarioActivo, id: 'adm_1', email: 'otro@sublitex.com' };
    prisma.usuario.findUnique.mockResolvedValue(admin);
    prisma.usuario.count.mockResolvedValue(1);
    prisma.usuario.update.mockResolvedValue({ ...admin, activo: false });
    const service = await crearServicio(prisma);

    await service.desactivar('adm_1', 'adm_9');

    expect(prisma.usuario.count.mock.calls[0][0].where).toEqual({ rol: 'ADMINISTRADOR', activo: true, id: { not: 'adm_1' } });
    expect(prisma.usuario.update).toHaveBeenCalled();
  });

  it('reactivar no tiene restricciones y vuelve a poner activo', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue({ ...recepcion, activo: false });
    prisma.usuario.update.mockResolvedValue({ ...recepcion, activo: true });
    const service = await crearServicio(prisma);

    const resultado = await service.activar('usr_2', 'adm_9');

    expect(resultado.activo).toBe(true);
    expect(prisma.usuario.count).not.toHaveBeenCalled();
  });
});

describe('validateUser', () => {
  it('devuelve el usuario activo', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValue({ id: 'usr_1', activo: true });
    const service = await crearServicio(prisma);

    const result = await service.validateUser('usr_1');

    expect(result.id).toBe('usr_1');
  });

  it('lanza UnauthorizedException si el usuario esta inactivo o no existe', async () => {
    const prisma = buildPrismaMock();
    prisma.usuario.findUnique.mockResolvedValueOnce({ id: 'usr_1', activo: false });
    prisma.usuario.findUnique.mockResolvedValueOnce(null);
    const service = await crearServicio(prisma);

    await expect(service.validateUser('usr_1')).rejects.toThrow(UnauthorizedException);
    await expect(service.validateUser('usr_x')).rejects.toThrow(UnauthorizedException);
  });
});
