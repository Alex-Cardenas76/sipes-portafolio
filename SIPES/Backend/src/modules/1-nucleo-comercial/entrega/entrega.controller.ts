import { Body, Controller, Get, Param, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RolUsuario } from '@prisma/client';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { Roles, ROLES_COMERCIAL } from '../../../core/decorators/roles.decorator';
import { ActorAutenticado } from '../../../core/decorators/actor.decorator';
import { RespuestasDeError } from '../../../core/decorators/respuestas-error.decorator';
import { ActorCambio } from '../../5-auditoria/auditoria/auditoria.service';
import { GuardarDatosEntregaDto, RegistrarGuiaDto, RegistrarEntregaAgenciaDto } from './dto/datos-entrega.dto';
import { EntregaRegaloService } from './entrega-regalo.service';
import { EntregaService } from './entrega.service';
import { RegistrarEntregaRegaloDto } from './dto/entrega-regalo.dto';
import { EntregaRegaloRespuesta } from './dto/entrega-regalo.respuesta';
import { DatosEntregaRespuesta } from './dto/entrega.respuesta';

@ApiTags('Entrega')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('api/pedidos/:pedidoId/entrega')
export class EntregaController {
  constructor(
    private readonly entrega: EntregaService,
    private readonly regalo: EntregaRegaloService,
  ) {}

  @Get()
  @Roles(...ROLES_COMERCIAL, RolUsuario.DESPACHO)
  @ApiOperation({ summary: 'Datos de entrega del pedido' })
  @ApiOkResponse({ type: DatosEntregaRespuesta })
  @RespuestasDeError(401, 403, 404)
  async obtener(@Param('pedidoId') pedidoId: string) {
    return DatosEntregaRespuesta.desde(await this.entrega.obtener(pedidoId));
  }

  @Put()
  @Roles(...ROLES_COMERCIAL)
  @ApiOperation({ summary: 'Crear o reemplazar la modalidad y los datos de entrega' })
  @ApiOkResponse({ type: DatosEntregaRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async guardar(@Param('pedidoId') pedidoId: string, @Body() dto: GuardarDatosEntregaDto, @ActorAutenticado() actor: ActorCambio) {
    return DatosEntregaRespuesta.desde(await this.entrega.guardar(pedidoId, dto, actor));
  }

  @Post('agencia')
  @Roles(...ROLES_COMERCIAL, RolUsuario.DESPACHO)
  @ApiOperation({ summary: 'Confirmar que el paquete fue entregado a la agencia' })
  @ApiCreatedResponse({ type: DatosEntregaRespuesta })
  async registrarAgencia(@Param('pedidoId') pedidoId: string, @Body() dto: RegistrarEntregaAgenciaDto, @ActorAutenticado() actor: ActorCambio) {
    return DatosEntregaRespuesta.desde(await this.entrega.registrarAgencia(pedidoId, dto, actor));
  }

  @Patch('agencia')
  @Roles(...ROLES_COMERCIAL, RolUsuario.DESPACHO)
  @ApiOperation({ summary: 'Actualizar guía y costo del envío entregado a la agencia' })
  @ApiOkResponse({ type: DatosEntregaRespuesta })
  async actualizarAgencia(@Param('pedidoId') pedidoId: string, @Body() dto: RegistrarEntregaAgenciaDto, @ActorAutenticado() actor: ActorCambio) {
    return DatosEntregaRespuesta.desde(await this.entrega.actualizarAgencia(pedidoId, dto, actor));
  }

  @Patch('guia')
  @Roles(...ROLES_COMERCIAL, RolUsuario.DESPACHO)
  @ApiOperation({ summary: 'Registrar o corregir el número de guía de la agencia en un envío' })
  @ApiOkResponse({ type: DatosEntregaRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async registrarGuia(@Param('pedidoId') pedidoId: string, @Body() dto: RegistrarGuiaDto, @ActorAutenticado() actor: ActorCambio) {
    return DatosEntregaRespuesta.desde(await this.entrega.registrarGuia(pedidoId, dto.numeroGuia, actor));
  }

  @Post('clave-entregada')
  @Roles(...ROLES_COMERCIAL, RolUsuario.DESPACHO)
  @ApiOperation({ summary: 'Registrar la entrega de la clave de recojo; exige saldo cubierto' })
  @ApiCreatedResponse({ type: DatosEntregaRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async entregarClave(@Param('pedidoId') pedidoId: string, @ActorAutenticado() actor: ActorCambio) {
    return DatosEntregaRespuesta.desde(await this.entrega.entregarClave(pedidoId, actor));
  }

  @Get('regalo')
  @Roles(...ROLES_COMERCIAL, RolUsuario.DESPACHO)
  @ApiOperation({ summary: 'Regalo esperado y regalo entregado del pedido' })
  @ApiOkResponse({ type: EntregaRegaloRespuesta })
  @RespuestasDeError(401, 403, 404)
  async obtenerRegalo(@Param('pedidoId') pedidoId: string) {
    return EntregaRegaloRespuesta.desde(await this.regalo.obtener(pedidoId));
  }

  @Put('regalo')
  @Roles(...ROLES_COMERCIAL, RolUsuario.DESPACHO)
  @ApiOperation({ summary: 'Registrar o corregir la entrega del regalo; es obligatoria para entregar un pedido que pide regalo' })
  @ApiOkResponse({ type: EntregaRegaloRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async registrarRegalo(@Param('pedidoId') pedidoId: string, @Body() dto: RegistrarEntregaRegaloDto, @ActorAutenticado() actor: ActorCambio) {
    return EntregaRegaloRespuesta.desde(await this.regalo.registrar(pedidoId, dto, actor));
  }
}
