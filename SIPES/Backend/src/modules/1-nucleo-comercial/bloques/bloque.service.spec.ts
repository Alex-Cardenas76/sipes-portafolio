import { Test } from '@nestjs/testing';
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { AreaAcuse, EstadoBloque, Prisma, RolUsuario, TipoBloque } from '@prisma/client';
import { BloqueService } from './bloque.service';
import { MinimosListaService } from './minimos-lista.service';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { ContenidoSnapshotsService } from '../../2-operacion-prendas/contenido-snapshots/contenido-snapshots.service';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { NotificacionesService } from '../../5-auditoria/notificaciones/notificaciones.service';
import { CostosService } from '../comercial/costos/costos.service';

function buildPrismaMock() {
  const prisma: any = {
    pedido: { findUnique: jest.fn().mockResolvedValue({ id: 'ped_1' }) },
    bloquePedido: { findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn().mockResolvedValue({ id: 'blo_1' }) },
    registroCambio: { create: jest.fn() },
    usuario: { findMany: jest.fn().mockResolvedValue([{ id: 'usr_dis' }, { id: 'usr_ope' }]) },
    notificacion: { createMany: jest.fn().mockResolvedValue({ count: 2 }) },
    versionBloque: { findUnique: jest.fn(), findMany: jest.fn() },
    acuseVersionBloque: { create: jest.fn() },
    nestingParte: { count: jest.fn().mockResolvedValue(0) },
    diseno: { findMany: jest.fn().mockResolvedValue([]) },
    grupo: { findMany: jest.fn().mockResolvedValue([]) },
    regaloAcordado: { findMany: jest.fn().mockResolvedValue([]) },
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn().mockResolvedValue(1),
  };
  prisma.$queryRaw.mockImplementation(async (consulta: any) => {
    const sql = String(consulta.join('?'));
    if (sql.includes('sipes_cerrar_bloque')) return [{ versionId: 'ver_1' }];
    if (sql.includes('FOR UPDATE')) return [{ id: 'ped_1' }];
    return [];
  });
  prisma.$transaction = jest.fn((callback: any) => callback(prisma));
  return prisma;
}

const exigirMinimos = jest.fn();
const calcularTrasCierre = jest.fn();

async function crearServicio(prisma: any): Promise<BloqueService> {
  exigirMinimos.mockReset().mockResolvedValue(undefined);
  calcularTrasCierre.mockReset().mockResolvedValue(null);
  const moduleRef = await Test.createTestingModule({
    providers: [
      BloqueService,
      ContenidoSnapshotsService,
      AuditoriaService,
      NotificacionesService,
      { provide: MinimosListaService, useValue: { exigir: exigirMinimos } },
      { provide: CostosService, useValue: { calcularTrasCierre } },
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return moduleRef.get(BloqueService);
}

const recepcionista = { id: 'usr_rec', rol: RolUsuario.RECEPCIONISTA };

function errorDeRegla(mensaje: string) {
  return new Prisma.PrismaClientKnownRequestError('raw', {
    code: 'P2010',
    clientVersion: '5.22.0',
    meta: { code: 'P0001', message: `ERROR: ${mensaje}` },
  });
}

describe('getBloques', () => {
  it('lanza NotFoundException si el pedido no existe', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue(null);
    const service = await crearServicio(prisma);

    await expect(service.getBloques('x')).rejects.toThrow(NotFoundException);
  });
});

describe('cerrarBloque', () => {
  it('rechaza el cierre manual de Comercial', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await expect(service.cerrarBloque('ped_1', TipoBloque.COMERCIAL, recepcionista)).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('bloquea la fila del pedido antes de leer los datos y cierra con la función de la base', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    const resultado = await service.cerrarBloque('ped_1', TipoBloque.LISTA, recepcionista, 'Cierre acordado');

    const consultas = prisma.$queryRaw.mock.calls.map((llamada: any) => String(llamada[0].join('?')));
    expect(consultas[0]).toContain('FOR UPDATE');
    expect(consultas[1]).toContain('sipes_cerrar_bloque');
    expect(prisma.grupo.findMany).toHaveBeenCalled();
    expect(prisma.diseno.findMany).not.toHaveBeenCalled();
    expect(resultado.versionId).toBe('ver_1');
  });

  it('pasa como actor al usuario autenticado y como canal RECEPCIONISTA', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await service.cerrarBloque('ped_1', TipoBloque.LISTA, recepcionista);

    const valores = prisma.$queryRaw.mock.calls[1].slice(1);
    expect(valores).toEqual(
      expect.arrayContaining(['ped_1', TipoBloque.LISTA, 'RECEPCIONISTA', 'usr_rec', null]),
    );
  });

  it('valida los mínimos del pedido al cerrar la Lista, dentro de la misma transacción', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await service.cerrarBloque('ped_1', TipoBloque.LISTA, recepcionista);

    expect(exigirMinimos).toHaveBeenCalledWith(prisma, 'ped_1');
  });

  it('si la Lista no cumple los mínimos no llama a la función de cierre de la base', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);
    exigirMinimos.mockRejectedValue(new ConflictException({ message: 'La Lista no cumple los mínimos del pedido.', incumplimientos: ['x'] }));

    await expect(service.cerrarBloque('ped_1', TipoBloque.LISTA, recepcionista)).rejects.toBeInstanceOf(ConflictException);

    const consultas = prisma.$queryRaw.mock.calls.map((llamada: any) => String(llamada[0].join('?')));
    expect(consultas.some((sql: string) => sql.includes('sipes_cerrar_bloque'))).toBe(false);
  });

  it('no valida mínimos al cerrar Diseño', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await service.cerrarBloque('ped_1', TipoBloque.DISENO, recepcionista);

    expect(exigirMinimos).not.toHaveBeenCalled();
  });

  it('cierra Diseño leyendo los mockups y no la Lista', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await service.cerrarBloque('ped_1', TipoBloque.DISENO, recepcionista);

    expect(prisma.diseno.findMany).toHaveBeenCalled();
    expect(prisma.grupo.findMany).not.toHaveBeenCalled();
  });

  it('el cierre por enlace usa canal CLIENTE_ENLACE, sin usuario y solo para Lista', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await service.cerrarListaPorEnlace('ped_1', 'enl_1');

    const valores = prisma.$queryRaw.mock.calls[1].slice(1);
    expect(valores).toEqual(expect.arrayContaining([TipoBloque.LISTA, 'CLIENTE_ENLACE', null, 'enl_1']));
    expect(valores).not.toContain('usr_rec');
  });

  it('calcula los costos tras cerrar, a nombre del usuario que cerró', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await service.cerrarBloque('ped_1', TipoBloque.LISTA, recepcionista);

    expect(calcularTrasCierre).toHaveBeenCalledTimes(1);
    expect(calcularTrasCierre).toHaveBeenCalledWith('ped_1', { usuarioId: 'usr_rec' });
  });

  it('calcula los costos tras el cierre por enlace a nombre del enlace, sin usuario', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await service.cerrarListaPorEnlace('ped_1', 'enl_1');

    expect(calcularTrasCierre).toHaveBeenCalledWith('ped_1', { enlaceId: 'enl_1' });
  });

  it('no calcula costos si la base rechaza el cierre', async () => {
    const prisma = buildPrismaMock();
    prisma.$queryRaw.mockImplementation(async (consulta: any) => {
      if (String(consulta.join('?')).includes('sipes_cerrar_bloque')) throw errorDeRegla('Faltan datos');
      return [{ id: 'ped_1' }];
    });
    const service = await crearServicio(prisma);

    await expect(service.cerrarBloque('ped_1', TipoBloque.LISTA, recepcionista)).rejects.toBeDefined();
    expect(calcularTrasCierre).not.toHaveBeenCalled();
  });

  it('traduce la negativa de la base al cerrar con datos incompletos', async () => {
    const prisma = buildPrismaMock();
    prisma.$queryRaw.mockImplementation(async (consulta: any) => {
      const sql = String(consulta.join('?'));
      if (sql.includes('sipes_cerrar_bloque')) throw errorDeRegla('Lista contiene prendas incompletas');
      return [{ id: 'ped_1' }];
    });
    const service = await crearServicio(prisma);

    await expect(service.cerrarBloque('ped_1', TipoBloque.LISTA, recepcionista)).rejects.toThrow(
      'Lista contiene prendas incompletas',
    );
  });

  it('reintenta la transacción completa ante un deadlock', async () => {
    const prisma = buildPrismaMock();
    prisma.$transaction
      .mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('raw', {
          code: 'P2010',
          clientVersion: '5.22.0',
          meta: { code: '40P01', message: 'ERROR: deadlock detected' },
        }),
      )
      .mockImplementation((callback: any) => callback(prisma));
    const service = await crearServicio(prisma);

    const resultado = await service.cerrarBloque('ped_1', TipoBloque.LISTA, recepcionista);

    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
    expect(resultado.versionId).toBe('ver_1');
  });
});

describe('reabrirBloque', () => {
  it('rechaza reabrir Comercial', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await expect(
      service.reabrirBloque('ped_1', TipoBloque.COMERCIAL, { motivoReapertura: 'Cambio de tallas' }, recepcionista),
    ).rejects.toThrow(BadRequestException);
  });

  it('reabre con la función de la base usando motivo y actor autenticado', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await service.reabrirBloque('ped_1', TipoBloque.LISTA, { motivoReapertura: 'Cambio de tallas' }, recepcionista);

    const [, id, tipo, actor, motivo] = prisma.$executeRaw.mock.calls[0];
    expect([id, tipo, actor, motivo]).toEqual(['ped_1', TipoBloque.LISTA, 'usr_rec', 'Cambio de tallas']);
  });

  it('R-A09: traduce el rechazo de la base desde EN_PRODUCCION', async () => {
    const prisma = buildPrismaMock();
    prisma.$executeRaw.mockRejectedValue(errorDeRegla('No se admiten reaperturas desde EN_PRODUCCION'));
    const service = await crearServicio(prisma);

    await expect(
      service.reabrirBloque('ped_1', TipoBloque.DISENO, { motivoReapertura: 'Cambio de diseño' }, recepcionista),
    ).rejects.toThrow('No se admiten reaperturas desde EN_PRODUCCION');
  });
});

describe('R-H20 · acusarReciboVersion', () => {
  function versionVigente(sobrescritura: any = {}) {
    return {
      id: 'ver_2',
      numero: 2,
      requiereAcuseDiseno: true,
      acuses: [],
      bloque: {
        pedidoId: 'ped_1',
        estado: EstadoBloque.CERRADO,
        versiones: [{ id: 'ver_2' }],
      },
      ...sobrescritura,
    };
  }

  it('DISENO acusa y producción no puede acusar cambios', async () => {
    const prisma = buildPrismaMock();
    prisma.versionBloque.findUnique.mockResolvedValue(versionVigente());
    prisma.acuseVersionBloque.create.mockResolvedValue({});
    const service = await crearServicio(prisma);

    await service.acusarReciboVersion('ped_1', 'ver_2', { id: 'usr_dis', rol: RolUsuario.DISENO });
    await expect(service.acusarReciboVersion('ped_1', 'ver_2', { id: 'usr_op', rol: RolUsuario.OPERARIO_PRODUCCION })).rejects.toThrow(ForbiddenException);

    expect(prisma.acuseVersionBloque.create.mock.calls[0][0].data).toEqual({
      versionBloqueId: 'ver_2',
      area: AreaAcuse.DISENO,
      usuarioId: 'usr_dis',
    });
    expect(prisma.acuseVersionBloque.create).toHaveBeenCalledTimes(1);
  });

  it('el administrador debe indicar el área', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await expect(
      service.acusarReciboVersion('ped_1', 'ver_2', { id: 'usr_adm', rol: RolUsuario.ADMINISTRADOR }),
    ).rejects.toThrow(BadRequestException);
  });

  it('otros roles no pueden acusar recibo', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await expect(service.acusarReciboVersion('ped_1', 'ver_2', recepcionista)).rejects.toThrow(ForbiddenException);
  });

  it('rechaza una versión de otro pedido', async () => {
    const prisma = buildPrismaMock();
    prisma.versionBloque.findUnique.mockResolvedValue(
      versionVigente({ bloque: { pedidoId: 'ped_otro', estado: EstadoBloque.CERRADO, versiones: [{ id: 'ver_2' }] } }),
    );
    const service = await crearServicio(prisma);

    await expect(
      service.acusarReciboVersion('ped_1', 'ver_2', { id: 'usr_dis', rol: RolUsuario.DISENO }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rechaza la primera versión, que no sigue a una reapertura', async () => {
    const prisma = buildPrismaMock();
    prisma.versionBloque.findUnique.mockResolvedValue(versionVigente({ numero: 1, requiereAcuseDiseno: false }));
    const service = await crearServicio(prisma);

    await expect(
      service.acusarReciboVersion('ped_1', 'ver_2', { id: 'usr_dis', rol: RolUsuario.DISENO }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rechaza una versión que ya no es la vigente', async () => {
    const prisma = buildPrismaMock();
    prisma.versionBloque.findUnique.mockResolvedValue(
      versionVigente({ bloque: { pedidoId: 'ped_1', estado: EstadoBloque.CERRADO, versiones: [{ id: 'ver_3' }] } }),
    );
    const service = await crearServicio(prisma);

    await expect(
      service.acusarReciboVersion('ped_1', 'ver_2', { id: 'usr_dis', rol: RolUsuario.DISENO }),
    ).rejects.toThrow(BadRequestException);
  });

  it('es idempotente: no crea otro acuse para la misma área', async () => {
    const prisma = buildPrismaMock();
    prisma.versionBloque.findUnique.mockResolvedValue(versionVigente({ acuses: [{ area: AreaAcuse.DISENO }] }));
    const service = await crearServicio(prisma);

    const resultado = await service.acusarReciboVersion('ped_1', 'ver_2', { id: 'usr_dis', rol: RolUsuario.DISENO });

    expect(resultado.yaAcusado).toBe(true);
    expect(prisma.acuseVersionBloque.create).not.toHaveBeenCalled();
  });
});

describe('listarVersionesPendientesAcuse', () => {
  it('lista solo versiones vigentes posteriores a una reapertura con áreas pendientes', async () => {
    const prisma = buildPrismaMock();
    prisma.bloquePedido.findMany.mockResolvedValue([
      {
        id: 'blo_lista',
        tipo: TipoBloque.LISTA,
        motivoReapertura: 'Cambio de tallas',
        versiones: [{ id: 'v2', numero: 2, requiereAcuseDiseno: true, cerradoEn: new Date(), acuses: [] }],
      },
      {
        id: 'blo_diseno',
        tipo: TipoBloque.DISENO,
        motivoReapertura: null,
        versiones: [{ id: 'v1', numero: 1, requiereAcuseDiseno: false, cerradoEn: new Date(), acuses: [] }],
      },
      {
        id: 'blo_com',
        tipo: TipoBloque.COMERCIAL,
        motivoReapertura: null,
        versiones: [
          { id: 'v3', numero: 3, cerradoEn: new Date(), acuses: [{ area: AreaAcuse.DISENO }, { area: AreaAcuse.PRODUCCION }] },
        ],
      },
    ]);
    prisma.nestingParte.count.mockResolvedValue(4);
    const service = await crearServicio(prisma);

    const resultado = await service.listarVersionesPendientesAcuse('ped_1');

    expect(resultado.totalPendientes).toBe(1);
    expect(resultado.versiones[0]).toMatchObject({ id: 'v2', areasPendientes: [AreaAcuse.DISENO] });
    expect(resultado.alertaTallerActiva).toBe(true);
  });
});

describe('compararVersiones', () => {
  it('lanza NotFoundException si falta alguna de las versiones', async () => {
    const prisma = buildPrismaMock();
    prisma.versionBloque.findMany.mockResolvedValue([{ numero: 1, contenido: {} }]);
    const service = await crearServicio(prisma);

    await expect(service.compararVersiones('ped_1', TipoBloque.LISTA, 1, 2)).rejects.toThrow(NotFoundException);
  });

  it('calcula la diferencia entre los snapshots almacenados', async () => {
    const prisma = buildPrismaMock();
    prisma.versionBloque.findMany.mockResolvedValue([
      { numero: 1, contenido: { datos: { grupos: [{ id: 'g1', cantidadContratada: 10 }] } } },
      { numero: 2, contenido: { datos: { grupos: [{ id: 'g1', cantidadContratada: 12 }] } } },
    ]);
    const service = await crearServicio(prisma);

    const resultado = await service.compararVersiones('ped_1', TipoBloque.LISTA, 1, 2);

    expect(resultado.modificados).toEqual([
      { ruta: 'datos.grupos[id=g1].cantidadContratada', antes: 10, despues: 12 },
    ]);
  });
});

describe('auditoría de cierres y reaperturas', () => {
  it('cerrar un bloque registra ABIERTO -> CERRADO con el usuario autenticado y el motivo', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await service.cerrarBloque('ped_1', TipoBloque.LISTA, recepcionista, 'Cierre acordado');

    expect(prisma.registroCambio.create.mock.calls[0][0].data).toMatchObject({
      pedidoId: 'ped_1',
      entidad: 'BloquePedido',
      entidadId: 'blo_1',
      campo: 'estado',
      valorAnterior: EstadoBloque.ABIERTO,
      valorNuevo: EstadoBloque.CERRADO,
      motivo: 'Cierre acordado',
      origen: 'USUARIO',
      autorUsuarioId: 'usr_rec',
      autorEnlaceId: null,
    });
  });

  it('el cierre por enlace queda atribuido a CLIENTE_ENLACE y no a un usuario', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await service.cerrarListaPorEnlace('ped_1', 'enl_1');

    expect(prisma.registroCambio.create.mock.calls[0][0].data).toMatchObject({
      origen: 'CLIENTE_ENLACE',
      autorUsuarioId: null,
      autorEnlaceId: 'enl_1',
    });
  });

  it('un cierre rechazado por la base no deja registro de cambio', async () => {
    const prisma = buildPrismaMock();
    prisma.$queryRaw.mockImplementation(async (consulta: any) => {
      const sql = String(consulta.join('?'));
      if (sql.includes('sipes_cerrar_bloque')) throw errorDeRegla('Lista contiene prendas incompletas');
      return [{ id: 'ped_1' }];
    });
    const service = await crearServicio(prisma);

    await expect(service.cerrarBloque('ped_1', TipoBloque.LISTA, recepcionista)).rejects.toThrow();
    expect(prisma.registroCambio.create).not.toHaveBeenCalled();
  });

  it('reabrir registra CERRADO -> ABIERTO con el motivo y el retroceso del estado del pedido', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique
      .mockResolvedValueOnce({ id: 'ped_1' })
      .mockResolvedValueOnce({ estado: 'EN_REVISION' })
      .mockResolvedValueOnce({ estado: 'EN_RECOLECCION' });
    const service = await crearServicio(prisma);

    await service.reabrirBloque('ped_1', TipoBloque.LISTA, { motivoReapertura: 'Cambio de tallas' }, recepcionista);

    const registros = prisma.registroCambio.create.mock.calls.map((llamada: any) => llamada[0].data);
    expect(registros).toHaveLength(2);
    expect(registros[0]).toMatchObject({
      entidad: 'BloquePedido',
      campo: 'estado',
      valorAnterior: EstadoBloque.CERRADO,
      valorNuevo: EstadoBloque.ABIERTO,
      motivo: 'Cambio de tallas',
      autorUsuarioId: 'usr_rec',
    });
    expect(registros[1]).toMatchObject({
      entidad: 'Pedido',
      campo: 'estado',
      valorAnterior: 'EN_REVISION',
      valorNuevo: 'EN_RECOLECCION',
    });
  });

  it('reabrir sin retroceso de estado registra solo el bloque', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique
      .mockResolvedValueOnce({ id: 'ped_1' })
      .mockResolvedValueOnce({ estado: 'EN_RECOLECCION' })
      .mockResolvedValueOnce({ estado: 'EN_RECOLECCION' });
    const service = await crearServicio(prisma);

    await service.reabrirBloque('ped_1', TipoBloque.DISENO, { motivoReapertura: 'Cambio de color' }, recepcionista);

    expect(prisma.registroCambio.create).toHaveBeenCalledTimes(1);
  });
});

describe('aviso interno de reapertura', () => {
  it('avisa a Diseño si la preparación ya había comenzado', async () => {
    const prisma = buildPrismaMock();
    prisma.bloquePedido.findUnique.mockResolvedValue({ id: 'blo_1', requiereAcuseDiseno: true });
    prisma.pedido.findUnique
      .mockResolvedValueOnce({ id: 'ped_1', codigo: 'SUB-000001', estado: 'EN_RECOLECCION' })
      .mockResolvedValueOnce({ id: 'ped_1', codigo: 'SUB-000001', estado: 'EN_RECOLECCION' })
      .mockResolvedValueOnce({ estado: 'EN_RECOLECCION' });
    const service = await crearServicio(prisma);

    await service.reabrirBloque('ped_1', TipoBloque.LISTA, { motivoReapertura: 'Cambio de tallas' }, recepcionista);

    const consulta = prisma.usuario.findMany.mock.calls[0][0];
    expect(consulta.where.rol.in).toEqual([RolUsuario.DISENO]);
    expect(consulta.where.id).toEqual({ not: 'usr_rec' });
    const avisos = prisma.notificacion.createMany.mock.calls[0][0].data;
    expect(avisos).toHaveLength(2);
    expect(avisos[0]).toMatchObject({ pedidoId: 'ped_1', tipo: 'BLOQUE_REABIERTO', entidad: 'BloquePedido' });
    expect(avisos[0].mensaje).toContain('Cambio de tallas');
  });
});
