import { Controller, Get, Param, Post, Request, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RolUsuario } from '@prisma/client';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { Roles, ROLES_TODOS } from '../../../core/decorators/roles.decorator';
import { RespuestasDeError } from '../../../core/decorators/respuestas-error.decorator';
import { ProduccionService } from './produccion.service';
import { ProduccionPedidoRespuesta } from './produccion.respuesta';

type SolicitudAutenticada = { user: { id: string; rol: RolUsuario } };

@ApiTags('Producción')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('api/pedidos/:pedidoId/produccion')
export class ProduccionController {
  constructor(private readonly produccion: ProduccionService) {}

  @Get()
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Registro de inicio y finalización de Producción del pedido' })
  @ApiOkResponse({ type: ProduccionPedidoRespuesta })
  @RespuestasDeError(401, 404)
  async obtener(@Param('pedidoId') pedidoId: string) {
    return ProduccionPedidoRespuesta.desde(await this.produccion.obtener(pedidoId));
  }

  @Post('iniciar')
  @Roles(RolUsuario.OPERARIO_PRODUCCION)
  @ApiOperation({ summary: 'Registrar el inicio y pasar el pedido de COLA_PRODUCCION a EN_PRODUCCION' })
  @ApiCreatedResponse({ type: ProduccionPedidoRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async iniciar(@Param('pedidoId') pedidoId: string, @Request() req: SolicitudAutenticada) {
    return ProduccionPedidoRespuesta.desde(await this.produccion.iniciar(pedidoId, req.user));
  }

  @Post('finalizar')
  @Roles(RolUsuario.OPERARIO_PRODUCCION)
  @ApiOperation({ summary: 'Registrar la finalización y pasar el pedido de EN_PRODUCCION a LISTO_PARA_ENTREGA' })
  @ApiCreatedResponse({ type: ProduccionPedidoRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async finalizar(@Param('pedidoId') pedidoId: string, @Request() req: SolicitudAutenticada) {
    return ProduccionPedidoRespuesta.desde(await this.produccion.finalizar(pedidoId, req.user));
  }
}
