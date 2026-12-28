import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { CorreoBrevoService } from '../../../core/correo/correo-brevo.service';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { EMAIL_USUARIO_SISTEMA } from './auth.service';
import { RestablecerPasswordDto } from './dto/recuperacion.dto';
import { crearEnlaceCuenta, hashTokenCuenta } from './enlace-cuenta';

const VIGENCIA_MS = 30 * 60 * 1000;
const ESPERA_MS = 60 * 1000;
const RESPUESTA_SOLICITUD = {
  message: 'Si el correo corresponde a una cuenta habilitada, recibirás un enlace para restablecer tu contraseña.',
};

@Injectable()
export class RecuperacionService {
  private readonly logger = new Logger(RecuperacionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly correo: CorreoBrevoService,
  ) {}

  async solicitar(email: string) {
    const enlace = crearEnlaceCuenta(this.config.get<string>('FRONTEND_URL'), '/restablecer-contrasena');
    const usuarios = await this.prisma.usuario.findMany({
      where: {
        email: { equals: email.trim().toLowerCase(), mode: 'insensitive' },
        activo: true,
        correoVerificadoEn: { not: null },
      },
      select: { id: true, email: true, versionSesion: true },
      take: 2,
    });

    const usuario = usuarios[0];
    if (usuarios.length !== 1 || usuario.email.toLowerCase() === EMAIL_USUARIO_SISTEMA) {
      return RESPUESTA_SOLICITUD;
    }

    const ahora = Date.now();
    const resultado = await this.prisma.usuario.updateMany({
      where: {
        id: usuario.id,
        email: usuario.email,
        versionSesion: usuario.versionSesion,
        activo: true,
        correoVerificadoEn: { not: null },
        OR: [
          { recuperacionExpiraEn: null },
          { recuperacionExpiraEn: { lte: new Date(ahora + VIGENCIA_MS - ESPERA_MS) } },
        ],
      },
      data: { recuperacionHash: enlace.hash, recuperacionExpiraEn: new Date(ahora + VIGENCIA_MS) },
    });

    if (resultado.count === 1) {
      // La respuesta pública no espera a Brevo ni revela si hubo un envío.
      void this.enviar(usuario.email, enlace.url);
    }
    return RESPUESTA_SOLICITUD;
  }

  async restablecer(dto: RestablecerPasswordDto) {
    if (Buffer.byteLength(dto.password, 'utf8') > 72) {
      throw new BadRequestException('La clave no puede superar 72 bytes.');
    }
    const recuperacionHash = hashTokenCuenta(dto.token);
    const usuario = await this.prisma.usuario.findUnique({
      where: { recuperacionHash },
      select: { id: true, email: true, activo: true, correoVerificadoEn: true, recuperacionExpiraEn: true },
    });
    if (!usuario?.activo || !usuario.correoVerificadoEn || !usuario.recuperacionExpiraEn ||
        usuario.recuperacionExpiraEn <= new Date() || usuario.email.toLowerCase() === EMAIL_USUARIO_SISTEMA) {
      throw new BadRequestException('Enlace inválido o vencido.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const resultado = await this.prisma.usuario.updateMany({
      where: {
        id: usuario.id,
        email: usuario.email,
        activo: true,
        correoVerificadoEn: { not: null },
        recuperacionHash,
        recuperacionExpiraEn: { gt: new Date() },
      },
      data: {
        passwordHash,
        recuperacionHash: null,
        recuperacionExpiraEn: null,
        versionSesion: { increment: 1 },
      },
    });
    if (resultado.count !== 1) throw new BadRequestException('Enlace inválido o vencido.');
    return { message: 'Contraseña restablecida. Ya puedes iniciar sesión.' };
  }

  private async enviar(destinatario: string, enlace: string) {
    try {
      await this.correo.enviar({
        destinatario,
        asunto: 'Restablece tu contraseña de SIPES',
        texto: 'Abre este enlace para elegir una nueva contraseña. Vence en 30 minutos.\n\n' + enlace,
      });
    } catch {
      this.logger.warn('No se pudo enviar el correo de recuperación.');
    }
  }
}
