import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { Roles, ROLES_COMERCIAL, ROLES_TODOS } from '../../../core/decorators/roles.decorator';
import { ActorAutenticado } from '../../../core/decorators/actor.decorator';
import { RespuestasDeError } from '../../../core/decorators/respuestas-error.decorator';
import { ActorCambio } from '../auditoria/auditoria.service';
import { CrearSolicitudCambioDto, ListarSolicitudesCambioDto } from './dto/solicitud-cambio.dto';
import { SolicitudesCambioService } from './solicitudes-cambio.service';
import { SolicitudCambioRespuesta } from './dto/solicitud-cambio.respuesta';

@ApiTags('Solicitudes de cambio')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('api')
export class SolicitudesCambioController {
  constructor(private readonly solicitudes: SolicitudesCambioService) {}

  @Get('pedidos/:pedidoId/solicitudes-cambio')
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Solicitudes de cambio del pedido, con filtro opcional por estado' })
  @ApiOkResponse({ type: [SolicitudCambioRespuesta] })
  @RespuestasDeError(401, 404)
  async listar(@Param('pedidoId') pedidoId: string, @Query() filtro: ListarSolicitudesCambioDto) {
    return (await this.solicitudes.listar(pedidoId, filtro.estado)).map((fila) => SolicitudCambioRespuesta.desde(fila));
  }

  @Post('pedidos/:pedidoId/solicitudes-cambio')
  @Roles(...ROLES_COMERCIAL)
  @ApiOperation({ summary: 'Registrar una solicitud humana de cambio, opcionalmente ligada a una prenda' })
  @ApiCreatedResponse({ type: SolicitudCambioRespuesta })
  @RespuestasDeError(400, 401, 403, 404)
  async crear(@Param('pedidoId') pedidoId: string, @Body() dto: CrearSolicitudCambioDto, @ActorAutenticado() actor: ActorCambio) {
    return SolicitudCambioRespuesta.desde((await this.solicitudes.crear(pedidoId, dto, actor))!);
  }

  @Post('solicitudes-cambio/:id/atender')
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Marcar la solicitud como ATENDIDA; no se puede deshacer ni borrar' })
  @ApiCreatedResponse({ type: SolicitudCambioRespuesta })
  @RespuestasDeError(401, 404, 409)
  async atender(@Param('id') id: string, @ActorAutenticado() actor: ActorCambio) {
    return SolicitudCambioRespuesta.desde((await this.solicitudes.atender(id, actor))!);
  }
}
