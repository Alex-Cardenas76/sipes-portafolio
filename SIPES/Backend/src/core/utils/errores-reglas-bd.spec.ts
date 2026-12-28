import { Prisma } from '@prisma/client';
import { estadoHttpDeRegla, extraerErrorBaseDatos } from './errores-reglas-bd';

describe('estadoHttpDeRegla', () => {
  it.each([
    ['Usuario no autorizado para reabrir', 403],
    ['Solo DESPACHO puede marcar ENTREGADO', 403],
    ['Pedido inexistente', 404],
    ['EN_DISENO exige proforma firmada y adelanto completo', 400],
    ['No se puede cerrar Lista sin grupos', 400],
    ['Todo participante debe tener al menos una prenda', 400],
    ['El bloque LISTA está cerrado', 409],
    ['El bloque ya está cerrado', 409],
    ['Un pedido terminal es inmutable', 409],
    ['La paleta de una versión congelada es inmutable', 409],
    ['No se permiten cambios desde EN_PRODUCCION ni en estados terminales', 409],
    ['Transición de pedido no permitida: BORRADOR -> ENTREGADO', 400],
  ])('%s -> %d', (mensaje, estado) => {
    expect(estadoHttpDeRegla(mensaje)).toBe(estado);
  });
});

describe('extraerErrorBaseDatos', () => {
  it('lee el código y el texto de una consulta cruda', () => {
    const error = new Prisma.PrismaClientKnownRequestError('raw', {
      code: 'P2010',
      clientVersion: '5.22.0',
      meta: { code: 'P0001', message: 'ERROR: El motivo es obligatorio' },
    });

    expect(extraerErrorBaseDatos(error)).toEqual({ codigo: 'P0001', mensaje: 'El motivo es obligatorio' });
  });

  it('lee el código y el texto de una operación del ORM', () => {
    const error = new Prisma.PrismaClientUnknownRequestError(
      'ConnectorError { kind: QueryError(PostgresError { code: "P0001", message: "El bloque DISENO está cerrado", severity: "ERROR" }) }',
      { clientVersion: '5.22.0' },
    );

    expect(extraerErrorBaseDatos(error)).toEqual({ codigo: 'P0001', mensaje: 'El bloque DISENO está cerrado' });
  });

  it('devuelve null para errores que no vienen de la base', () => {
    expect(extraerErrorBaseDatos(new Error('otro'))).toBeNull();
    expect(extraerErrorBaseDatos(undefined)).toBeNull();
  });
});
