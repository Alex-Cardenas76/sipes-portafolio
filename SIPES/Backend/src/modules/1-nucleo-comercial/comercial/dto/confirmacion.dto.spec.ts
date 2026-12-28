import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FirmarConfirmacionDto } from './confirmacion.dto';

const valido = { nombre: 'Juan Pérez', dni: '12345678', canalAceptacion: 'WHATSAPP', fechaAceptacion: '2026-11-10' };

async function propiedadesConError(datos: object) {
  const errores = await validate(plainToInstance(FirmarConfirmacionDto, datos));
  return errores.map((error) => error.property);
}

describe('FirmarConfirmacionDto (aceptación del cliente)', () => {
  it('acepta nombre, DNI, canal y fecha; el teléfono y el método son opcionales', async () => {
    expect(await propiedadesConError(valido)).toEqual([]);
    expect(await propiedadesConError({ ...valido, telefono: '999888777', metodo: 'BOTON' })).toEqual([]);
  });

  it.each(['nombre', 'dni', 'canalAceptacion', 'fechaAceptacion'])('exige %s', async (campo) => {
    const incompleto: Record<string, unknown> = { ...valido };
    delete incompleto[campo];

    expect(await propiedadesConError(incompleto)).toContain(campo);
  });

  it('el DNI tiene 8 dígitos', async () => {
    for (const dni of ['1234567', '123456789', '1234567A']) {
      expect(await propiedadesConError({ ...valido, dni })).toContain('dni');
    }
  });

  it('el canal es uno de los admitidos', async () => {
    for (const canalAceptacion of ['WHATSAPP', 'LLAMADA', 'PRESENCIAL', 'OTRO']) {
      expect(await propiedadesConError({ ...valido, canalAceptacion })).toEqual([]);
    }
    expect(await propiedadesConError({ ...valido, canalAceptacion: 'TELEPATIA' })).toContain('canalAceptacion');
  });

  it('la fecha puede ser un día o una fecha con hora, pero no cualquier texto', async () => {
    expect(await propiedadesConError({ ...valido, fechaAceptacion: '2026-11-10T14:30:00-05:00' })).toEqual([]);
    expect(await propiedadesConError({ ...valido, fechaAceptacion: 'ayer' })).toContain('fechaAceptacion');
  });
});
