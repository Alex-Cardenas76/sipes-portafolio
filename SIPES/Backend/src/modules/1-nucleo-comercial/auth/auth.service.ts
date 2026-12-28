import { Injectable, UnauthorizedException, ConflictException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { RolUsuario } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { UpdateUsuarioDto } from './dto/update-usuario.dto';

export const EMAIL_USUARIO_SISTEMA = 'sistema@sublitex.com';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.prisma.usuario.findUnique({
      where: { email: dto.email },
    });

    if (!user || !user.activo || !user.passwordHash) {
      throw new UnauthorizedException('Credenciales invalidas');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Credenciales invalidas');
    }

    const payload = { sub: user.id, email: user.email, rol: user.rol, versionSesion: user.versionSesion };
    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        nombre: user.nombre,
        rol: user.rol,
      },
    };
  }

  async register(dto: RegisterDto) {
    const existing = await this.prisma.usuario.findUnique({
      where: { email: dto.email },
    });

    if (existing) {
      throw new ConflictException('El email ya esta registrado');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    return this.prisma.usuario.create({
      data: {
        email: dto.email,
        passwordHash: hashedPassword,
        nombre: dto.nombre,
        rol: dto.rol,
        activo: dto.activo ?? true,
      },
      select: {
        id: true,
        email: true,
        nombre: true,
        rol: true,
        activo: true,
        creadoEn: true,
      },
    });
  }

  async findAll(rol?: string) {
    return this.prisma.usuario.findMany({
      where: rol ? { rol: rol as RolUsuario } : undefined,
      orderBy: { nombre: 'asc' },
      select: {
        id: true,
        email: true,
        nombre: true,
        rol: true,
        activo: true,
        creadoEn: true,
        invitacionExpiraEn: true,
        correoVerificadoEn: true,
      },
    });
  }

  async findActiveDesigners() {
    return this.prisma.usuario.findMany({
      where: { rol: RolUsuario.DISENO, activo: true },
      orderBy: { nombre: 'asc' },
      select: {
        id: true,
        nombre: true,
        rol: true,
        activo: true,
      },
    });
  }

  async findOne(id: string) {
    const user = await this.prisma.usuario.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        nombre: true,
        rol: true,
        activo: true,
        creadoEn: true,
        actualizadoEn: true,
        invitacionExpiraEn: true,
        correoVerificadoEn: true,
      },
    });

    if (!user) {
      throw new NotFoundException('Usuario no encontrado: ' + id);
    }

    const { invitacionExpiraEn, ...datos } = user;
    return { ...datos, invitacionPendiente: Boolean(invitacionExpiraEn) };
  }

  async update(id: string, dto: UpdateUsuarioDto, callerId: string) {
    const actual = await this.findOne(id);
    if (dto.activo === true && actual.invitacionPendiente) {
      throw new ConflictException('La cuenta debe aceptar su invitación para activarse.');
    }
    await this.exigirCambioPermitido(actual, dto, callerId);

    return this.prisma.usuario.update({
      where: { id },
      data: {
        ...(dto.nombre !== undefined ? { nombre: dto.nombre } : {}),
        ...(dto.rol !== undefined ? { rol: dto.rol } : {}),
        ...(dto.activo !== undefined ? { activo: dto.activo } : {}),
        ...(dto.activo === false && actual.activo ? {
          recuperacionHash: null,
          recuperacionExpiraEn: null,
          correoPendiente: null,
          cambioCorreoHash: null,
          cambioCorreoExpiraEn: null,
          versionSesion: { increment: 1 },
        } : {}),
      },
      select: {
        id: true,
        email: true,
        nombre: true,
        rol: true,
        activo: true,
        creadoEn: true,
        actualizadoEn: true,
      },
    });
  }

  desactivar(id: string, callerId: string) {
    return this.update(id, { activo: false }, callerId);
  }

  activar(id: string, callerId: string) {
    return this.update(id, { activo: true }, callerId);
  }

  private async exigirCambioPermitido(
    actual: { id: string; email: string; rol: RolUsuario; activo: boolean },
    cambio: { activo?: boolean; rol?: RolUsuario },
    callerId: string,
  ) {
    const desactiva = cambio.activo === false && actual.activo;
    const cambiaRol = cambio.rol !== undefined && cambio.rol !== actual.rol;

    if (actual.email === EMAIL_USUARIO_SISTEMA && (desactiva || cambiaRol)) {
      throw new ConflictException('El usuario del sistema no se puede desactivar ni cambiar de rol.');
    }
    if (desactiva && actual.id === callerId) {
      throw new ConflictException('No puedes desactivar tu propia cuenta.');
    }
    const dejaDeSerAdministradorActivo =
      actual.rol === RolUsuario.ADMINISTRADOR &&
      actual.activo &&
      (desactiva || (cambiaRol && cambio.rol !== RolUsuario.ADMINISTRADOR));
    if (dejaDeSerAdministradorActivo) {
      const otros = await this.prisma.usuario.count({
        where: { rol: RolUsuario.ADMINISTRADOR, activo: true, id: { not: actual.id } },
      });
      if (otros === 0) throw new ConflictException('Debe quedar al menos un administrador activo.');
    }
  }

  async changePassword(
    id: string,
    currentPassword: string,
    newPassword: string,
    callerId: string,
    callerRol: RolUsuario,
  ) {
    if (id !== callerId && callerRol !== RolUsuario.ADMINISTRADOR) {
      throw new ForbiddenException('Solo puedes cambiar tu propia contrasena');
    }

    const user = await this.prisma.usuario.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('Usuario no encontrado: ' + id);
    }

    if (user.invitacionHash) {
      throw new ConflictException('La cuenta debe aceptar su invitación para elegir su clave.');
    }

    if (callerId === id) {
      const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!isValid) {
        throw new UnauthorizedException('Contrasena actual incorrecta');
      }
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    const cambio = await this.prisma.usuario.updateMany({
      where: { id, versionSesion: user.versionSesion, invitacionHash: null },
      data: {
        passwordHash: hashedPassword,
        recuperacionHash: null,
        recuperacionExpiraEn: null,
        versionSesion: { increment: 1 },
      },
    });
    if (cambio.count !== 1) throw new ConflictException('La cuenta cambió. Vuelve a intentarlo.');

    return { message: 'Contrasena actualizada correctamente' };
  }

  async validateUser(userId: string) {
    const user = await this.prisma.usuario.findUnique({
      where: { id: userId },
      select: { id: true, email: true, nombre: true, rol: true, activo: true, creadoEn: true },
    });

    if (!user || !user.activo) {
      throw new UnauthorizedException('Usuario no valido');
    }

    return user;
  }

  async getSystemUserId(): Promise<string> {
    const user = await this.prisma.usuario.findFirst({
      where: { email: 'sistema@sublitex.com' },
    });
    if (!user) {
      throw new Error('Usuario sistema no existe. Ejecuta el seed antes de iniciar el servidor.');
    }
    return user.id;
  }
}
