import { ServiceUnavailableException } from '@nestjs/common';
import { SaludController } from './salud.controller';
import { SaludService } from './salud.service';

function servicio(consulta: () => Promise<unknown>) {
  return new SaludService({ $queryRaw: jest.fn(consulta) } as never);
}

describe('SaludService', () => {
  it('con la base viva responde verdadero', async () => {
    await expect(servicio(async () => [{ '?column?': 1 }]).baseDeDatosResponde()).resolves.toBe(true);
  });

  it('si la consulta falla responde falso y no propaga el error', async () => {
    await expect(servicio(async () => Promise.reject(new Error('conexión rechazada'))).baseDeDatosResponde()).resolves.toBe(false);
  });

  it('si la base no contesta a tiempo responde falso', async () => {
    jest.useFakeTimers();
    try {
      const pendiente = servicio(() => new Promise(() => undefined)).baseDeDatosResponde();
      await jest.advanceTimersByTimeAsync(2500);
      await expect(pendiente).resolves.toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('SaludController', () => {
  it('responde ok cuando la base contesta', async () => {
    const controlador = new SaludController({ baseDeDatosResponde: async () => true } as never);
    await expect(controlador.comprobar()).resolves.toEqual({ estado: 'ok' });
  });

  it('responde 503 sin detalles internos cuando la base no contesta', async () => {
    const controlador = new SaludController({ baseDeDatosResponde: async () => false } as never);
    const error = await controlador.comprobar().catch((e) => e);
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect(error.getStatus()).toBe(503);
    expect(error.getResponse()).toEqual({ estado: 'error' });
  });
});
