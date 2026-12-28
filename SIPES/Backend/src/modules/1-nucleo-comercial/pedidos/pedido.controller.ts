import { Body, Controller, Get, Param, Patch, Post, Query, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { EstadoPedido, RolUsuario } from '@prisma/client';
import { PedidoService } from './pedido.service';
import { CreatePedidoDto } from './dto/create-pedido.dto';
import { UpdatePedidoDto } from './dto/update-pedido.dto';
import { CambiarEstadoDto } from './dto/cambiar-estado.dto';
import { CancelarPedidoDto } from './dto/cancelar-pedido.dto';
import { ConfirmarEntregaDto } from './dto/confirmar-entrega.dto';
import { PedidoDetalleRespuesta, PedidoRespuesta } from './dto/pedido.respuesta';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { Roles, ROLES_COMERCIAL, ROLES_TODOS } from '../../../core/decorators/roles.decorator';
import { RespuestasDeError } from '../../../core/decorators/respuestas-error.decorator';

type SolicitudAutenticada = { user: { id: string; rol: RolUsuario } };

@ApiTags('Pedidos')
@Controller('api/pedidos')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@ApiBearerAuth()
export class PedidoController {
  constructor(private readonly pedidoService: PedidoService) {}

  @Post()
  @Roles(...ROLES_COMERCIAL)
  @ApiOperation({ summary: 'Crear pedido en BORRADOR con código SUB-NNNNNN y sus tres bloques; fechaPedido solo ADMINISTRADOR' })
  @ApiCreatedResponse({ type: PedidoRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async create(@Body() dto: CreatePedidoDto, @Request() req: SolicitudAutenticada) {
    return PedidoRespuesta.desde(await this.pedidoService.create(dto, req.user));
  }

  @Get()
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Listar pedidos' })
  @ApiQuery({ name: 'estado', required: false, enum: EstadoPedido })
  @ApiQuery({ name: 'clienteId', required: false })
  @ApiQuery({ name: 'q', required: false, description: 'Código del pedido, código legado, nombre del proyecto o nombre del cliente' })
  @ApiQuery({ name: 'deporte', required: false })
  @ApiQuery({ name: 'disenadorId', required: false, description: 'Diseñador principal o de apoyo' })
  @ApiOkResponse({ type: [PedidoRespuesta] })
  @RespuestasDeError(401)
  async findAll(
    @Query('estado') estado?: EstadoPedido,
    @Query('clienteId') clienteId?: string,
    @Query('q') q?: string,
    @Query('deporte') deporte?: string,
    @Query('disenadorId') disenadorId?: string,
  ) {
    return (await this.pedidoService.findAll({ estado, clienteId, q, deporte, disenadorId })).map((pedido) =>
      PedidoRespuesta.desde(pedido),
    );
  }

  @Get(':id')
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Detalle del pedido con cliente, contacto, responsable y estado de bloques' })
  @ApiParam({ name: 'id', description: 'ID del pedido' })
  @ApiOkResponse({ type: PedidoDetalleRespuesta })
  @RespuestasDeError(401, 404)
  async findOne(@Param('id') id: string) {
    return PedidoDetalleRespuesta.desde(await this.pedidoService.findOne(id));
  }

  @Patch(':id')
  @Roles(...ROLES_COMERCIAL)
  @ApiOperation({ summary: 'Actualizar contacto, responsable, fecha de compromiso, observaciones y datos de ficha' })
  @ApiOkResponse({ type: PedidoDetalleRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async update(@Param('id') id: string, @Body() dto: UpdatePedidoDto, @Request() req: SolicitudAutenticada) {
    return PedidoDetalleRespuesta.desde(await this.pedidoService.update(id, dto, req.user));
  }

  @Patch(':id/estado')
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Avanzar el pedido al siguiente estado; la base valida rol y precondiciones' })
  @ApiOkResponse({ type: PedidoDetalleRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async cambiarEstado(@Param('id') id: string, @Body() dto: CambiarEstadoDto, @Request() req: SolicitudAutenticada) {
    return PedidoDetalleRespuesta.desde(await this.pedidoService.cambiarEstado(id, dto.estado, req.user));
  }

  @Post(':id/cancelar')
  @Roles(...ROLES_COMERCIAL)
  @ApiOperation({ summary: 'Cancelar el pedido con motivo (hasta EN_REVISION)' })
  @ApiCreatedResponse({ type: PedidoDetalleRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async cancelar(@Param('id') id: string, @Body() dto: CancelarPedidoDto, @Request() req: SolicitudAutenticada) {
    return PedidoDetalleRespuesta.desde(await this.pedidoService.cancelar(id, dto.motivo, req.user));
  }

  @Post(':id/entregar')
  @Roles(RolUsuario.DESPACHO, RolUsuario.RECEPCIONISTA, RolUsuario.ADMINISTRADOR)
  @ApiOperation({ summary: 'Marcar el pedido como ENTREGADO; exige Comercial cerrado y datos de entrega' })
  @ApiBody({ type: ConfirmarEntregaDto, required: false })
  @ApiCreatedResponse({ type: PedidoDetalleRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async entregar(@Param('id') id: string, @Request() req: SolicitudAutenticada, @Body() dto?: ConfirmarEntregaDto) {
    return PedidoDetalleRespuesta.desde(await this.pedidoService.marcarEntregado(id, req.user, dto?.dniVerificado));
  }
}
