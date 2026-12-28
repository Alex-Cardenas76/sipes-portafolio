import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RolUsuario } from '@prisma/client';
import { aIso } from '../../../../core/dto/respuestas-comunes';

export class UsuarioResumenRespuesta {
  @ApiProperty({ example: 'cm2x8k0a10000abcd1234wxyz' })
  id: string;

  @ApiProperty({ example: 'recepcion@sublitex.com' })
  email: string;

  @ApiProperty({ example: 'Ana Torres' })
  nombre: string;

  @ApiProperty({ enum: RolUsuario, example: RolUsuario.RECEPCIONISTA })
  rol: RolUsuario;

  static desde(usuario: { id: string; email: string; nombre: string; rol: RolUsuario }): UsuarioResumenRespuesta {
    return { id: usuario.id, email: usuario.email, nombre: usuario.nombre, rol: usuario.rol };
  }
}

export class UsuarioRespuesta extends UsuarioResumenRespuesta {
  @ApiProperty({ example: true })
  activo: boolean;

  @ApiPropertyOptional({ description: "La cuenta aún debe aceptar su invitación" })
  invitacionPendiente?: boolean;

  @ApiPropertyOptional({ description: "El usuario verificó su correo" })
  correoVerificado?: boolean;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-10-21T14:00:00.000Z' })
  creadoEn: string;

  static desde(usuario: {
    id: string;
    email: string;
    nombre: string;
    rol: RolUsuario;
    activo: boolean;
    creadoEn: Date;
    invitacionPendiente?: boolean;
    invitacionExpiraEn?: Date | null;
    correoVerificadoEn?: Date | null;
  }): UsuarioRespuesta {
    return {
      ...UsuarioResumenRespuesta.desde(usuario),
      activo: usuario.activo,
      ...(usuario.correoVerificadoEn !== undefined ? { correoVerificado: Boolean(usuario.correoVerificadoEn) } : {}),
      ...(usuario.invitacionPendiente || usuario.invitacionExpiraEn ? { invitacionPendiente: true } : {}),
      creadoEn: aIso(usuario.creadoEn),
    };
  }
}

export class LoginRespuesta {
  @ApiProperty({ description: 'JWT que se envía como Authorization: Bearer <token>' })
  accessToken: string;

  @ApiProperty({ type: UsuarioResumenRespuesta })
  user: UsuarioResumenRespuesta;
}

export class EnvioInvitacionRespuesta {
  @ApiProperty({ description: 'Brevo aceptó la solicitud de envío' })
  correoEnviado: boolean;
}

export class LoteVerificacionRespuesta {
  @ApiProperty({ description: 'Cuentas a las que Brevo aceptó enviar el enlace de verificación' })
  enviados: number;

  @ApiProperty({ description: 'Cuentas con enlace generado que Brevo no aceptó; se pueden reintentar' })
  fallidos: number;

  @ApiProperty({ description: 'Cuentas que cambiaron mientras se procesaba el lote y no recibieron enlace' })
  omitidas: number;
}

export class InvitacionUsuarioRespuesta extends UsuarioRespuesta {
  @ApiProperty({ description: 'Brevo aceptó la solicitud de envío' })
  correoEnviado: boolean;
}
