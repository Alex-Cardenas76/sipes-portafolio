import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActorAutenticado } from '../../../../core/decorators/actor.decorator';
import { RespuestasDeError } from '../../../../core/decorators/respuestas-error.decorator';
import { Roles, ROLES_COMERCIAL } from '../../../../core/decorators/roles.decorator';
import { RolesGuard } from '../../../../core/guards/roles.guard';
import { ActorCambio } from '../../../5-auditoria/auditoria/auditoria.service';
import { CostosAjustesService } from './costos-ajustes.service';
import { CostosService } from './costos.service';
import {
  AgregarAjusteCostosDto,
  CalcularCostosDto,
  ConfirmarCostosDto,
  DefinirAdelantoCostosDto,
  EditarItemCostosDto,
  MotivoCostosDto,
} from './dto/costos.dto';
import { CostosPedidoRespuesta } from './dto/costos.respuesta';

@ApiTags('Comercial')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(...ROLES_COMERCIAL)
@Controller('api')
export class CostosController {
  constructor(
    private readonly costos: CostosService,
    private readonly ajustes: CostosAjustesService,
  ) {}

  @Get('pedidos/:pedidoId/costos')
  @ApiOperation({ summary: 'Historial de versiones de costos del pedido, la más reciente primero' })
  @ApiOkResponse({ type: [CostosPedidoRespuesta] })
  @RespuestasDeError(401, 403, 404)
  async listar(@Param('pedidoId') pedidoId: string) {
    return (await this.costos.listar(pedidoId)).map((fila) => CostosPedidoRespuesta.desde(fila));
  }

  @Get('pedidos/:pedidoId/costos/vigente')
  @ApiOperation({ summary: 'Versión de costos vigente (en BORRADOR o CONFIRMADO); 404 si todavía no se calculó' })
  @ApiOkResponse({ type: CostosPedidoRespuesta })
  @RespuestasDeError(401, 403, 404)
  async vigente(@Param('pedidoId') pedidoId: string) {
    return CostosPedidoRespuesta.desde(await this.costos.vigente(pedidoId));
  }

  @Post('pedidos/:pedidoId/costos/calcular')
  @ApiOperation({ summary: 'Calcular los costos desde los cierres vigentes de Lista y Diseño con las tarifas vigentes' })
  @ApiCreatedResponse({ type: CostosPedidoRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async calcular(@Param('pedidoId') pedidoId: string, @Body() dto: CalcularCostosDto, @ActorAutenticado() actor: ActorCambio) {
    return CostosPedidoRespuesta.desde(await this.costos.calcular(pedidoId, dto, actor));
  }

  @Get('costos/:id')
  @ApiOperation({ summary: 'Detalle de una versión de costos con sus ítems y ajustes' })
  @ApiOkResponse({ type: CostosPedidoRespuesta })
  @RespuestasDeError(401, 403, 404)
  async obtener(@Param('id') id: string) {
    return CostosPedidoRespuesta.desde(await this.costos.obtener(id));
  }

  @Patch('costos/:id/adelanto')
  @ApiOperation({ summary: 'Definir el porcentaje de adelanto (mínimo 50 %) mientras los costos están en BORRADOR' })
  @ApiOkResponse({ type: CostosPedidoRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async definirAdelanto(@Param('id') id: string, @Body() dto: DefinirAdelantoCostosDto, @ActorAutenticado() actor: ActorCambio) {
    return CostosPedidoRespuesta.desde(await this.costos.definirAdelanto(id, dto, actor));
  }

  @Post('costos/:id/items')
  @ApiOperation({ summary: 'Agregar un ajuste a mano (adicional, descuento autorizado, envío u otro) con su motivo' })
  @ApiCreatedResponse({ type: CostosPedidoRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async agregarAjuste(@Param('id') id: string, @Body() dto: AgregarAjusteCostosDto, @ActorAutenticado() actor: ActorCambio) {
    return CostosPedidoRespuesta.desde(await this.ajustes.agregar(id, dto, actor));
  }

  @Patch('costos/:id/items/:itemId')
  @ApiOperation({ summary: 'Editar el precio de un concepto (con motivo si difiere del calculado) o un ajuste agregado a mano; resuelve su revisión' })
  @ApiOkResponse({ type: CostosPedidoRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async editarItem(@Param('id') id: string, @Param('itemId') itemId: string, @Body() dto: EditarItemCostosDto, @ActorAutenticado() actor: ActorCambio) {
    return CostosPedidoRespuesta.desde(await this.ajustes.editar(id, itemId, dto, actor));
  }

  @Post('costos/:id/items/:itemId/mantener')
  @ApiOperation({ summary: 'Mantener un ajuste pendiente de revisión tal como está' })
  @ApiCreatedResponse({ type: CostosPedidoRespuesta })
  @RespuestasDeError(401, 403, 404, 409)
  async mantenerItem(@Param('id') id: string, @Param('itemId') itemId: string, @ActorAutenticado() actor: ActorCambio) {
    return CostosPedidoRespuesta.desde(await this.ajustes.mantener(id, itemId, actor));
  }

  @Post('costos/:id/items/:itemId/quitar')
  @ApiOperation({ summary: 'Quitar un ajuste agregado a mano; los conceptos calculados por el sistema no se quitan' })
  @ApiCreatedResponse({ type: CostosPedidoRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async quitarItem(@Param('id') id: string, @Param('itemId') itemId: string, @Body() dto: MotivoCostosDto, @ActorAutenticado() actor: ActorCambio) {
    return CostosPedidoRespuesta.desde(await this.ajustes.quitar(id, itemId, dto, actor));
  }

  @Post('costos/:id/confirmar')
  @ApiOperation({ summary: 'Confirmar los costos: sin ajustes pendientes, con las advertencias revisadas y sobre los cierres vigentes' })
  @ApiCreatedResponse({ type: CostosPedidoRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async confirmar(@Param('id') id: string, @Body() dto: ConfirmarCostosDto, @ActorAutenticado() actor: ActorCambio) {
    return CostosPedidoRespuesta.desde(await this.costos.confirmar(id, dto, actor));
  }
}
