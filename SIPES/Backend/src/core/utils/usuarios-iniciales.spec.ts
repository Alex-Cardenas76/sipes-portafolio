import * as bcrypt from 'bcrypt';
import { EMAIL_USUARIO_SISTEMA, generarSqlUsuariosIniciales, validarAdministrador } from './usuarios-iniciales';

const admin = { email: 'persona@empresa.pe', nombre: "Ana O'Brien", clave: 'UnaClaveLarga2026' };

function hashesDe(sql: string) {
  return [...sql.matchAll(/'(\$2[aby]\$10\$[./A-Za-z0-9]{53})'/g)].map((m) => m[1]);
}

describe('SQL de los usuarios iniciales', () => {
  const sql = generarSqlUsuariosIniciales(admin, '2026-10-28');

  it('inserta el usuario técnico del sistema y el administrador, ambos ADMINISTRADOR y activos', () => {
    expect(sql).toContain(`'${EMAIL_USUARIO_SISTEMA}'`);
    expect(sql).toContain("'persona@empresa.pe'");
    expect(sql.match(/'ADMINISTRADOR', true/g)).toHaveLength(2);
    expect(sql).toMatch(/ON CONFLICT \(email\) DO NOTHING/);
    expect(sql).toMatch(/BEGIN;[\s\S]*COMMIT;/);
  });

  it('el hash del administrador corresponde a su clave y la clave no aparece en el SQL', () => {
    const [, hashAdmin] = hashesDe(sql);
    expect(bcrypt.compareSync(admin.clave, hashAdmin)).toBe(true);
    expect(sql).not.toContain(admin.clave);
  });

  it('el usuario del sistema tiene una clave al azar que no coincide con la del administrador', () => {
    const [hashSistema, hashAdmin] = hashesDe(sql);
    expect(hashSistema).not.toBe(hashAdmin);
    expect(bcrypt.compareSync(admin.clave, hashSistema)).toBe(false);
    const otro = hashesDe(generarSqlUsuariosIniciales(admin, '2026-10-28'))[0];
    expect(otro).not.toBe(hashSistema);
  });

  it('escapa las comillas del nombre y usa identificadores distintos', () => {
    expect(sql).toContain("'Ana O''Brien'");
    const ids = [...sql.matchAll(/\('(usr_[0-9a-f]{24})'/g)].map((m) => m[1]);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });

  it('rechaza claves fuera de 10 a 72 caracteres, correos inválidos o el correo del sistema', () => {
    expect(validarAdministrador({ ...admin, clave: 'corta123' })).toHaveLength(1);
    expect(validarAdministrador({ ...admin, clave: 'x'.repeat(73) })).toHaveLength(1);
    expect(validarAdministrador({ ...admin, email: 'no-es-correo' })).toHaveLength(1);
    expect(validarAdministrador({ ...admin, email: "a'b@x.pe" })).toHaveLength(1);
    expect(validarAdministrador({ ...admin, email: EMAIL_USUARIO_SISTEMA })).toHaveLength(1);
    expect(validarAdministrador({ ...admin, nombre: '  ' })).toHaveLength(1);
    expect(validarAdministrador(admin)).toEqual([]);
    expect(() => generarSqlUsuariosIniciales({ ...admin, clave: 'corta' }, '2026-10-28')).toThrow(/entre 10 y 72/);
  });
});
