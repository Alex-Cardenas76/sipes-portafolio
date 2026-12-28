/**
 * Genera el SQL de los usuarios iniciales de una base nueva de SIPES:
 *
 *  - `sistema@sublitex.com`: usuario técnico que el sistema exige (firma los cierres automáticos). No se puede
 *    desactivar ni cambiar de rol. Su clave se genera al azar y se descarta: nadie inicia sesión con él.
 *  - El administrador real, con el correo, el nombre y la clave que usted indique.
 *
 * La clave del administrador NO se escribe en ningún archivo ni en el repositorio: se lee de variables de entorno
 * en su máquina y solo el hash `bcrypt` sale en el SQL.
 *
 *   SIPES_ADMIN_EMAIL=persona@empresa.pe SIPES_ADMIN_NOMBRE="Nombre Apellido" SIPES_ADMIN_CLAVE='...' \
 *     npm run usuarios:sql > usuarios-iniciales.sql
 *
 * Guarde el archivo fuera del repositorio (contiene hashes), ejecútelo con el propietario de la base (por ejemplo en
 * el editor SQL de Supabase) y bórrelo después. El SQL solo inserta lo que falta: no modifica usuarios existentes.
 */
import { AdministradorInicial, generarSqlUsuariosIniciales, validarAdministrador } from '../src/core/utils/usuarios-iniciales';

function principal() {
  const admin: AdministradorInicial = {
    email: process.env.SIPES_ADMIN_EMAIL ?? '',
    nombre: process.env.SIPES_ADMIN_NOMBRE ?? '',
    clave: process.env.SIPES_ADMIN_CLAVE ?? '',
  };
  const problemas = validarAdministrador(admin);
  if (problemas.length) {
    console.error(['Faltan datos del administrador:', ...problemas.map((p) => `- ${p}`), '',
      'Defina SIPES_ADMIN_EMAIL, SIPES_ADMIN_NOMBRE y SIPES_ADMIN_CLAVE (la clave no se muestra ni se guarda).'].join('\n'));
    process.exit(1);
  }
  process.stdout.write(generarSqlUsuariosIniciales(admin, new Date().toISOString().slice(0, 10)));
  console.error('SQL generado en la salida estándar. Redirija a un archivo fuera del repositorio y bórrelo después de ejecutarlo.');
}

if (require.main === module) principal();
