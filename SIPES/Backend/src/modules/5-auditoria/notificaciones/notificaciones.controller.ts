import { Controller, Get, HttpCode, Param, Patch, Post, Query, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { RolUsuario } from '@prisma/client';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { Roles, ROLES_TODOS } from '../../../core/decorators/roles.decorator';
import { RespuestasDeError } from '../../../core/decorators/respuestas-error.decorator';
import { NotificacionesService } from './notificaciones.service';
import { NotificacionRespuesta, NotificacionesMarcadasRespuesta, PreparacionDisponibleRespuesta, PreparacionTomadaRespuesta } from './dto/notificacion.respuesta';

type SolicitudAutenticada = { user: { id: string; rol: RolUsuario } };

@ApiTags('Notificaciones')
@Controller('api/notificaciones')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(...ROLES_TODOS)
@ApiBearerAuth()
export class NotificacionesController {
  constructor(private readonly notificaciones: NotificacionesService) {}

  @Get()
  @ApiOperation({ summary: 'Avisos internos del usuario autenticado, los más recientes primero' })
  @ApiQuery({ name: 'noLeidas', required: false, description: 'true para devolver solo las no leídas' })
  @ApiQuery({ name: 'pedidoId', required: false, type: String, description: 'Limita los avisos a un pedido' })
  @ApiOkResponse({ type: [NotificacionRespuesta] })
  @RespuestasDeError(401)
  async listar(@Request() req: SolicitudAutenticada, @Query('noLeidas') noLeidas?: string, @Query('pedidoId') pedidoId?: string) {
    return (await this.notificaciones.listar(req.user.id, req.user.rol, noLeidas === 'true', pedidoId)).map((fila) => NotificacionRespuesta.desde(fila));
  }

  @Get('preparaciones-disponibles')
  @Roles(RolUsuario.DISENO)
  @ApiOperation({ summary: 'Preparaciones disponibles para tomar por Diseño' })
  @ApiOkResponse({ type: [PreparacionDisponibleRespuesta] })
  @RespuestasDeError(401, 403)
  async disponibles() {
    return (await this.notificaciones.preparacionesDisponibles()).map(PreparacionDisponibleRespuesta.desde);
  }

  @Post('preparaciones-disponibles/:pedidoId/tomar')
  @HttpCode(200)
  @Roles(RolUsuario.DISENO)
  @ApiOperation({ summary: 'Tomar una preparación disponible y asignarse como diseñador' })
  @ApiOkResponse({ type: PreparacionTomadaRespuesta })
  @RespuestasDeError(401, 403, 404, 409)
  async tomar(@Param('pedidoId') pedidoId: string, @Request() req: SolicitudAutenticada) {
    return this.notificaciones.tomarPreparacion(pedidoId, req.user.id);
  }
  @Patch('leidas')
  @ApiOperation({ summary: 'Marcar como leídas todas las notificaciones del usuario' })
  @ApiQuery({ name: 'pedidoId', required: false, type: String, description: 'Limita los avisos a un pedido' })
  @ApiOkResponse({ type: NotificacionesMarcadasRespuesta })
  @RespuestasDeError(401)
  async marcarTodas(@Request() req: SolicitudAutenticada, @Query('pedidoId') pedidoId?: string) {
    return NotificacionesMarcadasRespuesta.desde(await this.notificaciones.marcarTodasLeidas(req.user.id, req.user.rol, pedidoId));
  }

  @Patch(':id/leida')
  @ApiOperation({ summary: 'Marcar una notificación propia como leída' })
  @ApiQuery({ name: 'pedidoId', required: false, type: String, description: 'Limita los avisos a un pedido' })
  @ApiOkResponse({ type: NotificacionRespuesta })
  @RespuestasDeError(401, 404)
  async marcar(@Param('id') id: string, @Request() req: SolicitudAutenticada, @Query('pedidoId') pedidoId?: string) {
    return NotificacionRespuesta.desde(await this.notificaciones.marcarLeida(id, req.user.id, req.user.rol, pedidoId));
  }
}
