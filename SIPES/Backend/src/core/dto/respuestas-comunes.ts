import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ErrorRespuesta {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({
    description: 'Texto del error; en validaciones de entrada es un arreglo con un mensaje por campo',
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: 'El responsable del pedido debe ser un usuario RECEPCIONISTA activo.',
  })
  message: string | string[];

  @ApiPropertyOptional({
    description:
      'Nombre del error HTTP; en errores de base de datos es el código de Prisma (por ejemplo P2002). Ausente en el 401 que produce la autenticación',
    example: 'Bad Request',
  })
  error?: string;

  @ApiPropertyOptional({ type: String, format: 'date-time', description: 'Solo en errores de base de datos' })
  timestamp?: string;
}

export class MensajeRespuesta {
  @ApiProperty({ example: 'Operación realizada correctamente' })
  message: string;
}

export class ConfirmacionRespuesta {
  @ApiProperty({ example: true })
  ok: boolean;

  @ApiProperty({ example: 'Registro eliminado correctamente' })
  message: string;
}

export function aIso(fecha: Date | string | null | undefined): string | null {
  if (!fecha) return null;
  return (fecha instanceof Date ? fecha : new Date(fecha)).toISOString();
}

export function aDinero(valor: { toString(): string } | number | string): string {
  return Number(valor.toString()).toFixed(2);
}
