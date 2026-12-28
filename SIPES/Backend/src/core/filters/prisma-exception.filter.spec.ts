import { Prisma } from '@prisma/client';
import { PrismaExceptionFilter } from './prisma-exception.filter';

function ejecutar(excepcion: unknown) {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const host: any = { switchToHttp: () => ({ getResponse: () => ({ status }) }) };
  new PrismaExceptionFilter().catch(excepcion as any, host);
  return { estado: status.mock.calls[0][0], cuerpo: json.mock.calls[0][0] };
}

function errorDesconocido(codigo: string, mensaje: string) {
  return new Prisma.PrismaClientUnknownRequestError(
    `Error occurred during query execution:\nConnectorError(ConnectorError { user_facing_error: None, kind: QueryError(PostgresError { code: "${codigo}", message: "${mensaje}", severity: "ERROR", detail: None }) })`,
    { clientVersion: '5.22.0' },
  );
}

function errorConocido(codigo: string, meta?: Record<string, unknown>) {
  return new Prisma.PrismaClientKnownRequestError('error', { code: codigo, clientVersion: '5.22.0', meta });
}

describe('reglas de negocio de la base (excepciones lanzadas por disparadores)', () => {
  it('un bloque cerrado responde 409 con el texto de la regla', () => {
    const { estado, cuerpo } = ejecutar(errorDesconocido('P0001', 'El bloque LISTA está cerrado'));

    expect(estado).toBe(409);
    expect(cuerpo).toEqual({ statusCode: 409, message: 'El bloque LISTA está cerrado', error: 'Conflict' });
  });

  it('una precondición incumplida responde 400', () => {
    expect(ejecutar(errorDesconocido('P0001', 'EN_REVISION exige Diseño y Lista cerrados')).estado).toBe(400);
    expect(ejecutar(errorDesconocido('P0001', 'Lista contiene prendas incompletas')).estado).toBe(400);
  });

  it('falta de autorización responde 403 y un recurso inexistente 404', () => {
    expect(ejecutar(errorDesconocido('P0001', 'Usuario no autorizado para cancelar')).estado).toBe(403);
    expect(ejecutar(errorDesconocido('P0001', 'Pedido inexistente')).estado).toBe(404);
  });

  it('una excepción de regla en una consulta cruda se trata igual', () => {
    const cruda = new Prisma.PrismaClientKnownRequestError('raw', {
      code: 'P2010',
      clientVersion: '5.22.0',
      meta: { code: 'P0001', message: 'ERROR: Un pedido terminal es inmutable' },
    });

    expect(ejecutar(cruda).estado).toBe(409);
  });
});

describe('otros errores de la base', () => {
  it('una restricción CHECK responde 400 sin exponer el detalle', () => {
    const { estado, cuerpo } = ejecutar(errorDesconocido('23514', 'viola la restricción check enlace_revocacion_valida'));

    expect(estado).toBe(400);
    expect(JSON.stringify(cuerpo)).not.toContain('enlace_revocacion_valida');
  });

  it('un duplicado responde 409, un registro faltante 404 y una llave foránea 400', () => {
    expect(ejecutar(errorConocido('P2002', { target: ['codigo'] })).estado).toBe(409);
    expect(ejecutar(errorConocido('P2025')).estado).toBe(404);
    expect(ejecutar(errorConocido('P2003')).estado).toBe(400);
  });

  it('un error no reconocido responde 500 sin filtrar el mensaje interno', () => {
    const { estado, cuerpo } = ejecutar(errorDesconocido('42501', 'permiso denegado a la función interna'));

    expect(estado).toBe(500);
    expect(JSON.stringify(cuerpo)).not.toContain('permiso denegado');
  });
});
