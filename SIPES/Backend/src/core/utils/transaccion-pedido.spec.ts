import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ejecutarConReintento, traducirErrorDeRegla } from './transaccion-pedido';

function errorRaw(codigo: string, mensaje: string) {
  return new Prisma.PrismaClientKnownRequestError('Raw query failed', {
    code: 'P2010',
    clientVersion: '5.22.0',
    meta: { code: codigo, message: `ERROR: ${mensaje}` },
  });
}

describe('ejecutarConReintento', () => {
  it('devuelve el resultado cuando no hay error', async () => {
    const operacion = jest.fn().mockResolvedValue('ok');

    await expect(ejecutarConReintento(operacion)).resolves.toBe('ok');
    expect(operacion).toHaveBeenCalledTimes(1);
  });

  it('reintenta ante un deadlock transitorio', async () => {
    const operacion = jest.fn().mockRejectedValueOnce(errorRaw('40P01', 'deadlock detected')).mockResolvedValue('ok');

    await expect(ejecutarConReintento(operacion)).resolves.toBe('ok');
    expect(operacion).toHaveBeenCalledTimes(2);
  });

  it('se rinde tras el máximo de intentos', async () => {
    const operacion = jest.fn().mockRejectedValue(errorRaw('40P01', 'deadlock detected'));

    await expect(ejecutarConReintento(operacion, 3)).rejects.toBeDefined();
    expect(operacion).toHaveBeenCalledTimes(3);
  });

  it('no reintenta errores que no son transitorios', async () => {
    const operacion = jest.fn().mockRejectedValue(new Error('fallo'));

    await expect(ejecutarConReintento(operacion)).rejects.toThrow('fallo');
    expect(operacion).toHaveBeenCalledTimes(1);
  });
});

describe('traducirErrorDeRegla', () => {
  it('traduce una precondición incumplida a BadRequestException con el mensaje de la base', () => {
    expect(() => traducirErrorDeRegla(errorRaw('P0001', 'EN_REVISION exige Diseño y Lista cerrados'))).toThrow(BadRequestException);
    expect(() => traducirErrorDeRegla(errorRaw('P0001', 'EN_REVISION exige Diseño y Lista cerrados'))).toThrow(
      'EN_REVISION exige Diseño y Lista cerrados',
    );
  });

  it('traduce un conflicto de estado a ConflictException', () => {
    expect(() => traducirErrorDeRegla(errorRaw('P0001', 'El bloque ya está cerrado'))).toThrow(ConflictException);
  });

  it('traduce falta de autorización a ForbiddenException', () => {
    expect(() => traducirErrorDeRegla(errorRaw('P0001', 'Usuario no autorizado para cancelar'))).toThrow(
      ForbiddenException,
    );
    expect(() => traducirErrorDeRegla(errorRaw('P0001', 'Solo DESPACHO puede marcar ENTREGADO'))).toThrow(
      ForbiddenException,
    );
  });

  it('traduce un pedido inexistente a NotFoundException', () => {
    expect(() => traducirErrorDeRegla(errorRaw('P0001', 'Pedido inexistente'))).toThrow(NotFoundException);
  });

  it('relanza los errores que no provienen de una regla', () => {
    const original = new Error('otro');

    expect(() => traducirErrorDeRegla(original)).toThrow(original);
  });
});
