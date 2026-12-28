import { BadRequestException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { crearEnlaceCuenta, hashTokenCuenta } from './enlace-cuenta';
import { CorreoBrevoService } from '../../../core/correo/correo-brevo.service';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { AceptarInvitacionDto, InvitarUsuarioDto } from './dto/invitacion.dto';

const VIGENCIA_MS = 24 * 60 * 60 * 1000;
const MENSAJE_CORREO_DUPLICADO = 'Ya existe una cuenta con ese correo.';

function correoDuplicado(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw new ConflictException(MENSAJE_CORREO_DUPLICADO);
  }
  throw error;
}

@Injectable()
export class InvitacionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly correo: CorreoBrevoService,
  ) {}

  async invitar(dto: InvitarUsuarioDto) {
    const invitacion = this.crearEnlace();
    const email = dto.email.trim().toLowerCase();
    await this.exigirCorreoLibre(email);

    const usuario = await this.prisma.usuario.create({
      data: {
        email, nombre: dto.nombre, rol: dto.rol, activo: false, passwordHash: '',
        ...invitacion.datos,
      },
      select: { id: true, email: true, nombre: true, rol: true, activo: true, creadoEn: true },
    }).catch(correoDuplicado);
    return { ...usuario, correoEnviado: await this.enviar(email, invitacion.url) };
  }

  async reenviar(id: string, correoCorregido?: string) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id },
      select: { email: true, activo: true, invitacionHash: true },
    });
    if (!usuario) throw new NotFoundException('Usuario no encontrado.');
    if (usuario.activo || !usuario.invitacionHash) {
      throw new ConflictException('La cuenta no tiene una invitación pendiente.');
    }

    const email = correoCorregido?.trim().toLowerCase() ?? usuario.email;
    if (email !== usuario.email.toLowerCase()) await this.exigirCorreoLibre(email);

    const invitacion = this.crearEnlace();
    const cambio = await this.prisma.usuario.updateMany({
      where: { id, activo: false, invitacionHash: usuario.invitacionHash },
      data: { ...invitacion.datos, email },
    }).catch(correoDuplicado);
    if (cambio.count !== 1) throw new ConflictException('La invitación cambió. Vuelve a consultar la cuenta.');
    return { correoEnviado: await this.enviar(email, invitacion.url) };
  }

  async aceptar(dto: AceptarInvitacionDto) {
    if (Buffer.byteLength(dto.password, 'utf8') > 72) {
      throw new BadRequestException('La clave no puede superar 72 bytes.');
    }
    const invitacionHash = hashTokenCuenta(dto.token);
    const pendiente = await this.prisma.usuario.findUnique({
      where: { invitacionHash },
      select: { invitacionExpiraEn: true },
    });
    if (!pendiente?.invitacionExpiraEn || pendiente.invitacionExpiraEn <= new Date()) {
      throw new BadRequestException('Invitación inválida o vencida.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const ahora = new Date();
    const resultado = await this.prisma.usuario.updateMany({
      where: { invitacionHash, activo: false, invitacionExpiraEn: { gt: ahora } },
      data: { passwordHash, activo: true, correoVerificadoEn: ahora, invitacionHash: null, invitacionExpiraEn: null },
    });
    if (resultado.count !== 1) throw new BadRequestException('Invitación inválida o vencida.');
    return { message: 'Cuenta activada. Ya puedes iniciar sesión.' };
  }

  private async exigirCorreoLibre(email: string) {
    const existente = await this.prisma.usuario.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: { id: true },
    });
    if (existente) throw new ConflictException(MENSAJE_CORREO_DUPLICADO);
  }

  private crearEnlace() {
    const enlace = crearEnlaceCuenta(this.config.get<string>('FRONTEND_URL'), '/activar-cuenta');
    return {
      url: enlace.url,
      datos: { invitacionHash: enlace.hash, invitacionExpiraEn: new Date(Date.now() + VIGENCIA_MS) },
    };
  }

  private async enviar(destinatario: string, url: string) {
    try {
      await this.correo.enviar({
        destinatario,
        asunto: 'Activa tu cuenta SIPES',
        texto: 'Abre este enlace para crear tu clave. Vence en 24 horas.\n\n' + url,
      });
      return true;
    } catch (error) {
      if (error instanceof ServiceUnavailableException) return false;
      throw error;
    }
  }
}
