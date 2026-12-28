import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateGrupoDto } from '../../modules/2-operacion-prendas/grupos/dto/create-grupo.dto';
import { UpdateGrupoDto } from '../../modules/2-operacion-prendas/grupos/dto/update-grupo.dto';
import { CalcularCostosDto, DefinirAdelantoCostosDto } from '../../modules/1-nucleo-comercial/comercial/costos/dto/costos.dto';
import { ADELANTO_MAXIMO_PORCENTAJE, ADELANTO_MINIMO_PORCENTAJE, MINIMO_COMPLEMENTO_OTRA_TELA, MINIMO_PARES_MANGAS } from './reglas-comerciales';

async function mensajes<T extends object>(clase: new () => T, datos: object) {
  const errores = await validate(plainToInstance(clase, datos));
  return errores.flatMap((error) => Object.values(error.constraints ?? {}));
}

describe('el grupo ya no exige un mínimo propio (D-40)', () => {
  const grupo = { nombre: 'Jugadores', tipoProductoId: 'tp_1', corteValorId: 'val_corte' };

  it('acepta crear un grupo con pocas prendas porque el mínimo es por tela', async () => {
    for (const cantidad of [1, 2, 3, 7, 12, 40]) {
      expect(await mensajes(CreateGrupoDto, { ...grupo, cantidadContratada: cantidad })).toEqual([]);
    }
  });

  it('rechaza una cantidad contratada menor que 1', async () => {
    expect((await mensajes(CreateGrupoDto, { ...grupo, cantidadContratada: 0 })).length).toBeGreaterThan(0);
    expect((await mensajes(UpdateGrupoDto, { cantidadContratada: 0 })).length).toBeGreaterThan(0);
  });

  it('al editar solo se valida la cantidad cuando se envía', async () => {
    expect(await mensajes(UpdateGrupoDto, { observaciones: 'solo una nota' })).toEqual([]);
    expect(await mensajes(UpdateGrupoDto, { cantidadContratada: 5 })).toEqual([]);
  });
});

describe('mínimos del pedido (D-40 y D-41)', () => {
  it('las cifras vigentes son 12 por tela, 25 pares de mangas y 2 unidades para un complemento en otra tela', () => {
    expect([MINIMO_PARES_MANGAS, MINIMO_COMPLEMENTO_OTRA_TELA]).toEqual([25, 2]);
  });
});

describe('adelanto de los costos: de 50 % a 100 % (D-34)', () => {
  const calcular = (porcentajeAdelanto: number) => mensajes(CalcularCostosDto, { porcentajeAdelanto });
  const definir = (porcentajeAdelanto: number) => mensajes(DefinirAdelantoCostosDto, { porcentajeAdelanto });

  it('los límites vigentes son 50 y 100', () => {
    expect(ADELANTO_MINIMO_PORCENTAJE).toBe(50);
    expect(ADELANTO_MAXIMO_PORCENTAJE).toBe(100);
  });

  it.each([
    ['calcular', calcular],
    ['definir el adelanto', definir],
  ])('rechaza un adelanto menor que 50 %% al %s', async (_nombre, validar) => {
    for (const porcentaje of [0.01, 40, 49.99]) {
      expect(await validar(porcentaje)).toContain('El adelanto no puede ser menor que el 50 %.');
    }
  });

  it.each([
    ['calcular', calcular],
    ['definir el adelanto', definir],
  ])('acepta 50 %%, 80 %% y 100 %% al %s, y rechaza más de 100 %%', async (_nombre, validar) => {
    for (const porcentaje of [50, 80, 100]) expect(await validar(porcentaje)).toEqual([]);
    expect((await validar(100.01)).length).toBeGreaterThan(0);
  });

  it('al calcular el adelanto es opcional, y al definirlo es obligatorio', async () => {
    expect(await mensajes(CalcularCostosDto, {})).toEqual([]);
    expect((await mensajes(DefinirAdelantoCostosDto, {})).length).toBeGreaterThan(0);
  });
});
