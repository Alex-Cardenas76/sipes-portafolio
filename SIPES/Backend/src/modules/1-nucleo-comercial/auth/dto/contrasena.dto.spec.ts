import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { RolUsuario } from '@prisma/client';
import { ChangePasswordDto } from './change-password.dto';
import { RegisterDto } from './register.dto';

const base = { email: 'ana@sublitex.com', nombre: 'Ana', rol: RolUsuario.RECEPCIONISTA };

async function erroresDeRegistro(password: unknown) {
  const errores = await validate(plainToInstance(RegisterDto, { ...base, password }));
  return errores.flatMap((error) => Object.values(error.constraints ?? {}));
}

async function erroresDeCambio(newPassword: unknown) {
  const errores = await validate(plainToInstance(ChangePasswordDto, { currentPassword: 'actual', newPassword }));
  return errores.flatMap((error) => Object.values(error.constraints ?? {}));
}

describe('contraseña mínima de 10 caracteres', () => {
  it('rechaza contraseñas cortas al registrar', async () => {
    expect(await erroresDeRegistro('abc12345')).toContain('La contraseña debe tener al menos 10 caracteres.');
    expect(await erroresDeRegistro('123456789')).toContain('La contraseña debe tener al menos 10 caracteres.');
  });

  it('acepta exactamente 10 caracteres y una frase larga', async () => {
    expect(await erroresDeRegistro('Clave12345')).toEqual([]);
    expect(await erroresDeRegistro('una frase larga y facil de recordar')).toEqual([]);
  });

  it('rechaza más de 72 caracteres, que bcrypt truncaría en silencio', async () => {
    expect(await erroresDeRegistro('a'.repeat(73))).toContain('La contraseña no puede superar los 72 caracteres.');
    expect(await erroresDeRegistro('a'.repeat(72))).toEqual([]);
  });

  it('la misma regla aplica a la contraseña nueva al cambiarla', async () => {
    expect(await erroresDeCambio('corta123')).toContain('La contraseña debe tener al menos 10 caracteres.');
    expect(await erroresDeCambio('a'.repeat(73))).toContain('La contraseña no puede superar los 72 caracteres.');
    expect(await erroresDeCambio('Nueva-clave-2026')).toEqual([]);
  });
});
