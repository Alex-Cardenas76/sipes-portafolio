import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus, Logger } from '@nestjs/common';
import { Response } from 'express';
import { Prisma } from '@prisma/client';
import { estadoHttpDeRegla, extraerErrorBaseDatos } from '../utils/errores-reglas-bd';

const REGLA_DE_NEGOCIO = 'P0001';
const VIOLACION_CHECK = '23514';

const NOMBRES_ESTADO: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'Bad Request',
  [HttpStatus.FORBIDDEN]: 'Forbidden',
  [HttpStatus.NOT_FOUND]: 'Not Found',
  [HttpStatus.CONFLICT]: 'Conflict',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'Internal Server Error',
};

@Catch(Prisma.PrismaClientKnownRequestError, Prisma.PrismaClientUnknownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(exception: Prisma.PrismaClientKnownRequestError | Prisma.PrismaClientUnknownRequestError, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();

    const errorBaseDatos = extraerErrorBaseDatos(exception);
    if (errorBaseDatos?.codigo === REGLA_DE_NEGOCIO) {
      const estado = estadoHttpDeRegla(errorBaseDatos.mensaje);
      response.status(estado).json({
        statusCode: estado,
        message: errorBaseDatos.mensaje,
        error: NOMBRES_ESTADO[estado],
      });
      return;
    }

    if (errorBaseDatos?.codigo === VIOLACION_CHECK) {
      this.logger.warn(errorBaseDatos.mensaje);
      response.status(HttpStatus.BAD_REQUEST).json({
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'Un dato incumple una restricción de la base de datos.',
        error: NOMBRES_ESTADO[HttpStatus.BAD_REQUEST],
      });
      return;
    }

    const conocido = exception instanceof Prisma.PrismaClientKnownRequestError ? exception : null;
    let estado = HttpStatus.INTERNAL_SERVER_ERROR;
    let mensaje = 'Error en la base de datos';

    switch (conocido?.code) {
      case 'P2002':
        estado = HttpStatus.CONFLICT;
        mensaje = `Violación de restricción única en: ${conocido.meta?.target ?? 'campo único'}.`;
        break;
      case 'P2025':
        estado = HttpStatus.NOT_FOUND;
        mensaje = 'El registro solicitado no fue encontrado.';
        break;
      case 'P2003':
        estado = HttpStatus.BAD_REQUEST;
        mensaje = 'Violación de llave foránea o relación inválida.';
        break;
      default:
        this.logger.error(exception.message);
    }

    response.status(estado).json({
      statusCode: estado,
      error: conocido?.code ?? 'ERROR_BASE_DE_DATOS',
      message: mensaje,
      timestamp: new Date().toISOString(),
    });
  }
}
