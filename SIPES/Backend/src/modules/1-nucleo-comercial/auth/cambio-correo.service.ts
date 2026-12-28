import { BadRequestException, ConflictException, HttpException, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { CorreoBrevoService } from '../../../core/correo/correo-brevo.service';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { EMAIL_USUARIO_SISTEMA } from './auth.service';
import { crearEnlaceCuenta, hashTokenCuenta } from './enlace-cuenta';

const VIGENCIA_MS = 24 * 60 * 60 * 1000;
const LIMPIAR_CAMBIO = { correoPendiente: null, cambioCorreoHash: null, cambioCorreoExpiraEn: null };

@Injectable()
export class CambioCorreoService {
  private readonly logger = new Logger(CambioCorreoService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly correo: CorreoBrevoService,
  ) {}

  async solicitar(id: string, email: string) {
    const destino = email.trim().toLowerCase();
    const usuario = await this.prisma.usuario.findUnique({
      where: { id },
      select: { email: true, activo: true, correoVerificadoEn: true, cambioCorreoHash: true, versionSesion: true },
    });
    if (!usuario) throw new NotFoundException('Usuario no encontrado.');
    if (!usuario.activo || usuario.email.toLowerCase() === EMAIL_USUARIO_SISTEMA) {
      throw new ConflictException('Esta cuenta no admite cambios de correo.');
    }
    if (destino === usuario.email.toLowerCase() && usuario.correoVerificadoEn) {
      throw new ConflictException('Ese correo ya está verificado en esta cuenta.');
    }
    await this.exigirCorreoDisponible(id, destino, this.prisma);

    const enlace = crearEnlaceCuenta(this.config.get<string>('FRONTEND_URL'), '/verificar-correo');
    const cambio = await this.prisma.usuario.updateMany({
      where: { id, activo: true, email: usuario.email, versionSesion: usuario.versionSesion, cambioCorreoHash: usuario.cambioCorreoHash },
      data: { correoPendiente: destino, cambioCorreoHash: enlace.hash, cambioCorreoExpiraEn: new Date(Date.now() + VIGENCIA_MS) },
    });
    if (cambio.count !== 1) throw new ConflictException('La cuenta cambió. Vuelve a consultarla.');

    try {
      await this.correo.enviar({
        destinatario: destino,
        asunto: 'Verifica tu correo en SIPES',
        texto: 'Abre este enlace para verificar tu correo. Vence en 24 horas.\n\n' + enlace.url,
      });
      return { correoEnviado: true };
    } catch (error) {
      if (error instanceof ServiceUnavailableException) return { correoEnviado: false };
      throw error;
    }
  }

  /** Transición de las cuentas anteriores a las invitaciones: envía a cada una el enlace para verificar el correo que ya tiene. */
  async enviarVerificacionesPendientes() {
    const cuentas = await this.prisma.usuario.findMany({
      where: { activo: true, correoVerificadoEn: null },
      select: { id: true, email: true },
      orderBy: { creadoEn: 'asc' },
    });
    const resultado = { enviados: 0, fallidos: 0, omitidas: 0 };
    for (const cuenta of cuentas.filter((c) => c.email.toLowerCase() !== EMAIL_USUARIO_SISTEMA)) {
      try {
        const { correoEnviado } = await this.solicitar(cuenta.id, cuenta.email);
        if (correoEnviado) resultado.enviados++;
        else resultado.fallidos++;
      } catch (error) {
        if (!(error instanceof HttpException)) throw error;
        resultado.omitidas++;
      }
    }
    return resultado;
  }

  async verificar(token: string) {
    const cambioCorreoHash = hashTokenCuenta(token);
    const usuario = await this.prisma.usuario.findUnique({
      where: { cambioCorreoHash },
      select: { id: true, activo: true, email: true, correoPendiente: true, correoVerificadoEn: true, cambioCorreoExpiraEn: true },
    });
    if (!usuario?.activo || !usuario.correoPendiente || !usuario.cambioCorreoExpiraEn ||
        usuario.cambioCorreoExpiraEn <= new Date() || usuario.email.toLowerCase() === EMAIL_USUARIO_SISTEMA) {
      throw new BadRequestException('Enlace inválido o vencido.');
    }

    const destino = usuario.correoPendiente;
    const cambioDeCorreo = usuario.email !== destino;
    try {
      await this.prisma.$transaction(async (tx) => {
        await this.exigirCorreoDisponible(usuario.id, destino, tx);
        const ahora = new Date();
        const cambio = await tx.usuario.updateMany({
          where: {
            id: usuario.id,
            activo: true,
            email: usuario.email,
            cambioCorreoHash,
            cambioCorreoExpiraEn: { gt: ahora },
          },
          data: {
            email: destino,
            correoVerificadoEn: ahora,
            ...LIMPIAR_CAMBIO,
            ...(cambioDeCorreo ? {
              recuperacionHash: null,
              recuperacionExpiraEn: null,
              versionSesion: { increment: 1 },
            } : {}),
          },
        });
        if (cambio.count !== 1) throw new BadRequestException('Enlace inválido o vencido.');
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('El correo ya está asociado a otra cuenta.');
      }
      throw error;
    }

    if (cambioDeCorreo && usuario.correoVerificadoEn) void this.avisarCambio(usuario.email);
    return { message: 'Correo verificado correctamente.' };
  }

  private async exigirCorreoDisponible(id: string, email: string, db: Prisma.TransactionClient) {
    const otro = await db.usuario.findFirst({
      where: { id: { not: id }, email: { equals: email, mode: 'insensitive' } },
      select: { id: true },
    });
    if (otro || email === EMAIL_USUARIO_SISTEMA) {
      throw new ConflictException('El correo ya está asociado a otra cuenta.');
    }
  }

  private async avisarCambio(email: string) {
    try {
      await this.correo.enviar({
        destinatario: email,
        asunto: 'Cambió el correo de tu cuenta SIPES',
        texto: 'El correo asociado a tu cuenta cambió. Si no reconoces el cambio, comunícate con Administración.',
      });
    } catch {
      this.logger.warn('No se pudo avisar al correo anterior sobre el cambio.');
    }
  }
}
