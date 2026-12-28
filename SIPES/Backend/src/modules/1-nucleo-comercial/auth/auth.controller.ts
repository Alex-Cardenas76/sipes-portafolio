import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards, Request, ForbiddenException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery, ApiParam, ApiOkResponse, ApiCreatedResponse } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import { RolUsuario } from '@prisma/client';
import { AceptarInvitacionDto, InvitarUsuarioDto, ReenviarInvitacionDto } from './dto/invitacion.dto';
import { SolicitarRecuperacionDto, RestablecerPasswordDto } from './dto/recuperacion.dto';
import { CambioCorreoService } from './cambio-correo.service';
import { SolicitarCambioCorreoDto, VerificarCorreoDto } from './dto/cambio-correo.dto';
import { RecuperacionService } from './recuperacion.service';
import { InvitacionService } from './invitacion.service';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { UpdateUsuarioDto } from './dto/update-usuario.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { EnvioInvitacionRespuesta, InvitacionUsuarioRespuesta, LoginRespuesta, LoteVerificacionRespuesta, UsuarioRespuesta } from './dto/usuario.respuesta';
import { DisenadorRespuesta } from './dto/disenador.respuesta';
import { MensajeRespuesta } from '../../../core/dto/respuestas-comunes';
import { RespuestasDeError } from '../../../core/decorators/respuestas-error.decorator';
import { Roles, ROLES_COORDINACION } from '../../../core/decorators/roles.decorator';
import { RolesGuard } from '../../../core/guards/roles.guard';

function requireAdmin(user: { rol: RolUsuario }) {
  if (user.rol !== RolUsuario.ADMINISTRADOR) {
    throw new ForbiddenException('Solo los administradores pueden realizar esta accion');
  }
}

@ApiTags('Auth / Usuarios')
@Controller('api/auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly invitaciones: InvitacionService,
    private readonly recuperacion: RecuperacionService,
    private readonly cambioCorreo: CambioCorreoService,
  ) {}

  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Iniciar sesión y obtener el JWT' })
  @ApiCreatedResponse({ type: LoginRespuesta })
  @RespuestasDeError(400, 401, 429)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('register')
  @ApiOperation({ summary: 'Registrar un usuario interno (solo ADMINISTRADOR)' })
  @ApiCreatedResponse({ type: UsuarioRespuesta })
  @RespuestasDeError(400, 401, 403, 409)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  async register(@Body() dto: RegisterDto, @Request() req: { user: { rol: RolUsuario } }) {
    requireAdmin(req.user);
    return UsuarioRespuesta.desde(await this.authService.register(dto));
  }


  @Post('invitaciones')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Invitar a un trabajador (solo ADMINISTRADOR)' })
  @RespuestasDeError(400, 401, 403, 409, 429, 503)
  @ApiCreatedResponse({ type: InvitacionUsuarioRespuesta })
  async invitar(@Body() dto: InvitarUsuarioDto, @Request() req: { user: { rol: RolUsuario } }) {
    requireAdmin(req.user);
    const resultado = await this.invitaciones.invitar(dto);
    return { ...UsuarioRespuesta.desde(resultado), invitacionPendiente: true, correoEnviado: resultado.correoEnviado };
  }

  @Post('invitaciones/:id/reenviar')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Reenviar una invitación pendiente, con la opción de corregir el correo (solo ADMINISTRADOR)' })
  @RespuestasDeError(401, 403, 404, 409, 429, 503)
  @ApiCreatedResponse({ type: EnvioInvitacionRespuesta })
  reenviarInvitacion(@Param('id') id: string, @Body() dto: ReenviarInvitacionDto, @Request() req: { user: { rol: RolUsuario } }) {
    requireAdmin(req.user);
    return this.invitaciones.reenviar(id, dto.email);
  }

  @Post('invitaciones/aceptar')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Activar la cuenta y elegir una clave' })
  @ApiCreatedResponse({ type: MensajeRespuesta })
  @RespuestasDeError(400, 429)
  aceptarInvitacion(@Body() dto: AceptarInvitacionDto) {
    return this.invitaciones.aceptar(dto);
  }

  @Post('recuperar-contrasena')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Solicitar un enlace de recuperación de contraseña' })
  @ApiCreatedResponse({ type: MensajeRespuesta })
  @RespuestasDeError(400, 429, 503)
  solicitarRecuperacion(@Body() dto: SolicitarRecuperacionDto) {
    return this.recuperacion.solicitar(dto.email);
  }

  @Post('restablecer-contrasena')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Restablecer la contraseña con un enlace de recuperación' })
  @ApiCreatedResponse({ type: MensajeRespuesta })
  @RespuestasDeError(400, 429)
  restablecerPassword(@Body() dto: RestablecerPasswordDto) {
    return this.recuperacion.restablecer(dto);
  }

  @Post(':id/cambio-correo')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Enviar un enlace al correo indicado por Administración' })
  @ApiCreatedResponse({ type: EnvioInvitacionRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409, 429, 503)
  solicitarCambioCorreo(
    @Param('id') id: string,
    @Body() dto: SolicitarCambioCorreoDto,
    @Request() req: { user: { rol: RolUsuario } },
  ) {
    requireAdmin(req.user);
    return this.cambioCorreo.solicitar(id, dto.email);
  }

  @Post('verificacion-correo/lote')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @Throttle({ default: { limit: 1, ttl: 60_000 } })
  @ApiOperation({ summary: 'Enviar el enlace de verificación a las cuentas activas con el correo sin verificar (solo ADMINISTRADOR)' })
  @ApiCreatedResponse({ type: LoteVerificacionRespuesta })
  @RespuestasDeError(401, 403, 429)
  enviarVerificacionesPendientes(@Request() req: { user: { rol: RolUsuario } }) {
    requireAdmin(req.user);
    return this.cambioCorreo.enviarVerificacionesPendientes();
  }

  @Post('verificar-correo')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Verificar el correo mediante un enlace de un solo uso' })
  @ApiCreatedResponse({ type: MensajeRespuesta })
  @RespuestasDeError(400, 409, 429)
  verificarCorreo(@Body() dto: VerificarCorreoDto) {
    return this.cambioCorreo.verificar(dto.token);
  }

  @Get('me')
  @ApiOperation({ summary: 'Usuario autenticado' })
  @ApiOkResponse({ type: UsuarioRespuesta })
  @RespuestasDeError(401)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  async me(@Request() req: { user: { id: string } }) {
    return UsuarioRespuesta.desde(await this.authService.validateUser(req.user.id));
  }

  @Get('disenadores')
  @ApiOperation({ summary: 'Listar diseñadores activos para selectores de pedidos' })
  @ApiOkResponse({ type: [DisenadorRespuesta] })
  @RespuestasDeError(401, 403)
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(...ROLES_COORDINACION)
  @ApiBearerAuth()
  async findActiveDesigners() {
    return (await this.authService.findActiveDesigners()).map((usuario) => DisenadorRespuesta.desde(usuario));
  }

  @Get()
  @ApiOperation({ summary: 'Listar usuarios (solo ADMINISTRADOR)' })
  @ApiQuery({ name: 'rol', required: false, enum: RolUsuario })
  @ApiOkResponse({ type: [UsuarioRespuesta] })
  @RespuestasDeError(401, 403)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  async findAll(@Query('rol') rol: string | undefined, @Request() req: { user: { rol: RolUsuario } }) {
    requireAdmin(req.user);
    return (await this.authService.findAll(rol)).map((usuario) => UsuarioRespuesta.desde(usuario));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Usuario por ID (ADMINISTRADOR o el propio usuario)' })
  @ApiParam({ name: 'id', description: 'ID del usuario' })
  @ApiOkResponse({ type: UsuarioRespuesta })
  @RespuestasDeError(401, 403, 404)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  async findOne(@Param('id') id: string, @Request() req: { user: { id: string; rol: RolUsuario } }) {
    if (req.user.rol !== RolUsuario.ADMINISTRADOR && req.user.id !== id) {
      throw new ForbiddenException('No tienes permiso para consultar este usuario');
    }
    return UsuarioRespuesta.desde(await this.authService.findOne(id));
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar nombre, rol o estado de un usuario (solo ADMINISTRADOR)' })
  @ApiParam({ name: 'id', description: 'ID del usuario' })
  @ApiOkResponse({ type: UsuarioRespuesta })
  @RespuestasDeError(400, 401, 403, 404)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  async update(@Param('id') id: string, @Body() dto: UpdateUsuarioDto, @Request() req: { user: { id: string; rol: RolUsuario } }) {
    requireAdmin(req.user);
    return UsuarioRespuesta.desde(await this.authService.update(id, dto, req.user.id));
  }

  @Patch(':id/desactivar')
  @ApiOperation({ summary: 'Desactivar un usuario sin borrarlo (solo ADMINISTRADOR); no puede ser uno mismo, el usuario del sistema ni el último administrador activo' })
  @ApiParam({ name: 'id', description: 'ID del usuario' })
  @ApiOkResponse({ type: UsuarioRespuesta })
  @RespuestasDeError(401, 403, 404, 409)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  async desactivar(@Param('id') id: string, @Request() req: { user: { id: string; rol: RolUsuario } }) {
    requireAdmin(req.user);
    return UsuarioRespuesta.desde(await this.authService.desactivar(id, req.user.id));
  }

  @Patch(':id/activar')
  @ApiOperation({ summary: 'Reactivar un usuario desactivado (solo ADMINISTRADOR)' })
  @ApiParam({ name: 'id', description: 'ID del usuario' })
  @ApiOkResponse({ type: UsuarioRespuesta })
  @RespuestasDeError(401, 403, 404)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  async activar(@Param('id') id: string, @Request() req: { user: { id: string; rol: RolUsuario } }) {
    requireAdmin(req.user);
    return UsuarioRespuesta.desde(await this.authService.activar(id, req.user.id));
  }

  @Patch(':id/password')
  @ApiOperation({ summary: 'Cambiar contraseña (el propio usuario o ADMINISTRADOR)' })
  @ApiParam({ name: 'id', description: 'ID del usuario' })
  @ApiOkResponse({ type: MensajeRespuesta })
  @RespuestasDeError(400, 401, 403, 404)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  changePassword(
    @Param('id') id: string,
    @Body() dto: ChangePasswordDto,
    @Request() req: { user: { id: string; rol: RolUsuario } },
  ) {
    return this.authService.changePassword(id, dto.currentPassword, dto.newPassword, req.user.id, req.user.rol);
  }
}
