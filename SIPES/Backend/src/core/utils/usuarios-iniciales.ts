/**
 * Lógica del generador de SQL de los usuarios iniciales (ver `scripts/generar-sql-usuarios-iniciales.ts`).
 * Vive en `src` para poder probarse con Jest; no la usa la API.
 */
import { randomBytes } from 'crypto';
import * as bcrypt from 'bcrypt';

export const EMAIL_USUARIO_SISTEMA = 'sistema@sublitex.com';
const RONDAS_BCRYPT = 10;
const CLAVE_MINIMA = 10;
const CLAVE_MAXIMA = 72;

export interface AdministradorInicial {
  email: string;
  nombre: string;
  clave: string;
}

const texto = (valor: string) => `'${valor.replace(/'/g, "''")}'`;
const identificador = () => `usr_${randomBytes(12).toString('hex')}`;

export function validarAdministrador(admin: AdministradorInicial): string[] {
  const problemas: string[] = [];
  const email = admin.email.trim();
  if (!/^[^\s@'";]+@[^\s@'";]+\.[^\s@'";]+$/.test(email)) problemas.push('El correo del administrador no es válido.');
  if (email.toLowerCase() === EMAIL_USUARIO_SISTEMA) problemas.push(`El administrador no puede usar el correo ${EMAIL_USUARIO_SISTEMA}.`);
  if (!admin.nombre.trim()) problemas.push('Indique el nombre del administrador.');
  if (admin.clave.length < CLAVE_MINIMA || admin.clave.length > CLAVE_MAXIMA) {
    problemas.push(`La clave debe tener entre ${CLAVE_MINIMA} y ${CLAVE_MAXIMA} caracteres.`);
  }
  return problemas;
}

export function generarSqlUsuariosIniciales(admin: AdministradorInicial, fecha: string): string {
  const problemas = validarAdministrador(admin);
  if (problemas.length) throw new Error(problemas.join(' '));

  const claveSistema = randomBytes(32).toString('base64url');
  const filas = [
    [identificador(), texto('Usuario del sistema'), texto(EMAIL_USUARIO_SISTEMA), texto(bcrypt.hashSync(claveSistema, RONDAS_BCRYPT))],
    [identificador(), texto(admin.nombre.trim()), texto(admin.email.trim()), texto(bcrypt.hashSync(admin.clave, RONDAS_BCRYPT))],
  ].map(([id, nombre, email, hash]) => `    (${texto(id)}, ${nombre}, ${email}, ${hash}, 'ADMINISTRADOR', true, now(), now())`);

  return `-- Usuarios iniciales de SIPES (${fecha}).
-- Contiene hashes de contraseña: no lo suba a Git; ejecútelo con el propietario de la base y bórrelo después.
-- Solo inserta lo que falta (ON CONFLICT DO NOTHING): no modifica usuarios existentes.

BEGIN;

INSERT INTO "Usuario" (id, nombre, email, "passwordHash", rol, activo, "creadoEn", "actualizadoEn")
VALUES
${filas.join(',\n')}
ON CONFLICT (email) DO NOTHING;

COMMIT;

-- Revisión: debe devolver los dos usuarios, ADMINISTRADOR y activos.
-- SELECT email, rol, activo FROM "Usuario" ORDER BY email;
`;
}
