import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActorAutenticado } from '../../../core/decorators/actor.decorator';
import { RespuestasDeError } from '../../../core/decorators/respuestas-error.decorator';
import { Roles, ROLES_COMERCIAL } from '../../../core/decorators/roles.decorator';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { ActorCambio } from '../../5-auditoria/auditoria/auditoria.service';
import { DefinirRegalosDto } from './dto/regalos.dto';
import { RegalosPedidoRespuesta } from './dto/regalos.respuesta';
import { RegalosService } from './regalos.service';

@ApiTags('Regalos')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(...ROLES_COMERCIAL)
@Controller('api/pedidos/:pedidoId/regalos')
export class RegalosController {
  constructor(private readonly regalos: RegalosService) {}

  @Get()
  @ApiOperation({ summary: 'Regalos acordados del pedido, el máximo que admite, lo disponible y los avisos antes de cerrar la Lista' })
  @ApiOkResponse({ type: RegalosPedidoRespuesta })
  @RespuestasDeError(401, 403, 404)
  async obtener(@Param('pedidoId') pedidoId: string) {
    return RegalosPedidoRespuesta.desde(pedidoId, await this.regalos.obtener(pedidoId));
  }

  @Put()
  @ApiOperation({
    summary:
      'Acordar los regalos del pedido (camiseta, cinta de capitán o banderola, repetibles): reemplaza lo anterior, un regalo por cada 12 productos de venta como máximo. Con la Lista cerrada solo cambian la cinta y la banderola, esta última hasta que se apruebe la preparación',
  })
  @ApiOkResponse({ type: RegalosPedidoRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async definir(@Param('pedidoId') pedidoId: string, @Body() dto: DefinirRegalosDto, @ActorAutenticado() actor: ActorCambio) {
    return RegalosPedidoRespuesta.desde(pedidoId, await this.regalos.definir(pedidoId, dto, actor));
  }
}
