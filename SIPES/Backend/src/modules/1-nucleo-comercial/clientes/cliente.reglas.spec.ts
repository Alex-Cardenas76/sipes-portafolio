import { BadRequestException } from '@nestjs/common';
import { TipoCliente, TipoDocumento } from '@prisma/client';
import { validarContacto, validarContactoPrincipalUnico, validarIdentidadCliente } from './cliente.reglas';

describe('R-C01 · validarIdentidadCliente', () => {
  const validos: [TipoCliente, TipoDocumento, string][] = [
    [TipoCliente.PARTICULAR, TipoDocumento.DNI, '12345678'],
    [TipoCliente.EMPRESA, TipoDocumento.RUC, '20123456789'],
    [TipoCliente.COLEGIO, TipoDocumento.RUC, '20123456789'],
    [TipoCliente.CLUB, TipoDocumento.RUC, '20123456789'],
    [TipoCliente.PROMOCION, TipoDocumento.DNI, '12345678'],
    [TipoCliente.PROMOCION, TipoDocumento.RUC, '20123456789'],
  ];

  it.each(validos)('acepta %s con %s', (tipo, tipoDocumento, numeroDocumento) => {
    expect(() => validarIdentidadCliente({ tipo, tipoDocumento, numeroDocumento })).not.toThrow();
  });

  const invalidos: [TipoCliente, TipoDocumento, string][] = [
    [TipoCliente.PARTICULAR, TipoDocumento.RUC, '20123456789'],
    [TipoCliente.EMPRESA, TipoDocumento.DNI, '12345678'],
    [TipoCliente.COLEGIO, TipoDocumento.DNI, '12345678'],
    [TipoCliente.CLUB, TipoDocumento.DNI, '12345678'],
  ];

  it.each(invalidos)('rechaza %s con %s', (tipo, tipoDocumento, numeroDocumento) => {
    expect(() => validarIdentidadCliente({ tipo, tipoDocumento, numeroDocumento })).toThrow(BadRequestException);
  });

  it('permite omitir el DNI de un cliente particular', () => {
    expect(() => validarIdentidadCliente({ tipo: TipoCliente.PARTICULAR, tipoDocumento: TipoDocumento.DNI })).not.toThrow();
  });

  it('mantiene el RUC obligatorio para una empresa', () => {
    expect(() => validarIdentidadCliente({ tipo: TipoCliente.EMPRESA, tipoDocumento: TipoDocumento.RUC })).toThrow(BadRequestException);
  });

  it('rechaza un DNI que no tiene 8 dígitos', () => {
    expect(() =>
      validarIdentidadCliente({ tipo: TipoCliente.PARTICULAR, tipoDocumento: TipoDocumento.DNI, numeroDocumento: '123' }),
    ).toThrow(BadRequestException);
  });

  it('rechaza nombre comercial en un cliente con DNI', () => {
    expect(() =>
      validarIdentidadCliente({
        tipo: TipoCliente.PROMOCION,
        tipoDocumento: TipoDocumento.DNI,
        numeroDocumento: '12345678',
        nombreComercial: 'Promo 2026',
      }),
    ).toThrow(BadRequestException);
  });
});

describe('R-C02 / R-C14 · validarContacto', () => {
  it('acepta un contacto con teléfono o con correo', () => {
    expect(() => validarContacto({ nombreCompleto: 'David Pérez', telefono: '999888777' })).not.toThrow();
    expect(() => validarContacto({ nombreCompleto: 'David Pérez', email: 'd@correo.com' })).not.toThrow();
  });

  it('rechaza un contacto sin teléfono ni correo', () => {
    expect(() => validarContacto({ nombreCompleto: 'David Pérez', telefono: '  ' })).toThrow(BadRequestException);
  });

  it('rechaza tipo de documento sin número y número sin tipo', () => {
    expect(() =>
      validarContacto({ nombreCompleto: 'David', telefono: '999', tipoDocumento: TipoDocumento.DNI }),
    ).toThrow(BadRequestException);
    expect(() => validarContacto({ nombreCompleto: 'David', telefono: '999', numeroDocumento: '12345678' })).toThrow(
      BadRequestException,
    );
  });

  it('rechaza un DNI de contacto con longitud incorrecta', () => {
    expect(() =>
      validarContacto({
        nombreCompleto: 'David',
        telefono: '999',
        tipoDocumento: TipoDocumento.DNI,
        numeroDocumento: '1234',
      }),
    ).toThrow(BadRequestException);
  });
});

describe('R-C02 · validarContactoPrincipalUnico', () => {
  it('rechaza lista vacía, sin principal o con dos principales', () => {
    expect(() => validarContactoPrincipalUnico([])).toThrow(BadRequestException);
    expect(() => validarContactoPrincipalUnico([{ esPrincipal: false }])).toThrow(BadRequestException);
    expect(() => validarContactoPrincipalUnico([{ esPrincipal: true }, { esPrincipal: true }])).toThrow(
      BadRequestException,
    );
  });

  it('acepta exactamente un principal', () => {
    expect(() => validarContactoPrincipalUnico([{ esPrincipal: true }, { esPrincipal: false }])).not.toThrow();
  });
});
