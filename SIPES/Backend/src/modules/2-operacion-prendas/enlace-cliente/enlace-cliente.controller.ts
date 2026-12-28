import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AtributoRespuesta, TallaRespuesta, UbicacionRespuesta } from '../../1-nucleo-comercial/catalogos/dto/catalogo.respuesta';
import { AuthGuard } from '@nestjs/passport';
import { Roles, ROLES_GESTION_LISTA } from '../../../core/decorators/roles.decorator';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { EnlaceClienteService } from './enlace-cliente.service';
import { CreateParticipanteDto } from '../participantes/dto/create-participante.dto';
import { UpdateParticipanteDto } from '../participantes/dto/update-participante.dto';
import { CreatePrendaDto } from '../prendas/dto/create-prenda.dto';
import { UpdatePrendaDto } from '../prendas/dto/update-prenda.dto';
import { CreateExcepcionDto } from '../excepciones/dto/create-excepcion.dto';
import { ActualizarExcepcionDto } from '../excepciones/dto/actualizar-excepcion.dto';
import { CreatePersonalizacionDto } from '../personalizaciones/dto/create-personalizacion.dto';
import { ActualizarPersonalizacionDto } from '../personalizaciones/dto/actualizar-personalizacion.dto';
import { ActorAutenticado } from '../../../core/decorators/actor.decorator';
import { ActorCambio } from '../../5-auditoria/auditoria/auditoria.service';
import { ConfirmacionListaPortalRespuesta, DisenoPortalRespuesta, EliminacionPortalRespuesta, EnlaceClienteCreadoRespuesta, ExcepcionPortalRespuesta, ImagenMockupPortalRespuesta, ListaPortalClienteRespuesta, ParticipantePortalRespuesta, PersonalizacionPortalRespuesta, PrendaPortalRespuesta, RevocacionEnlaceClienteRespuesta } from './dto/enlace-cliente.respuesta';

@ApiTags('Lista - Enlace del cliente')
@Controller('api')
export class EnlaceClienteController {
  constructor(private readonly enlaces: EnlaceClienteService) {}

  @Post('pedidos/:pedidoId/enlace-cliente')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(...ROLES_GESTION_LISTA)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Crea o renueva el único enlace del pedido por siete días' })
  @ApiCreatedResponse({ type: EnlaceClienteCreadoRespuesta })
  async crear(@Param('pedidoId') pedidoId: string, @Request() req: { user: { id: string } }) {
    return EnlaceClienteCreadoRespuesta.desde(await this.enlaces.crearORenovar(pedidoId, req.user.id));
  }

  @Patch('pedidos/:pedidoId/enlace-cliente/revocar')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(...ROLES_GESTION_LISTA)
  @ApiBearerAuth()
  @ApiOkResponse({ type: RevocacionEnlaceClienteRespuesta })
  async revocar(@Param('pedidoId') pedidoId: string, @ActorAutenticado() actor: ActorCambio) {
    return RevocacionEnlaceClienteRespuesta.desde(await this.enlaces.revocar(pedidoId, actor));
  }

  @Get('publico/lista/:token')
  @ApiOperation({ summary: 'Obtiene la Lista completa autorizada por el enlace' })
  @ApiOkResponse({ type: ListaPortalClienteRespuesta })
  async obtenerLista(@Param('token') token: string) {
    return ListaPortalClienteRespuesta.desde(await this.enlaces.obtenerLista(token));
  }

  @Get('publico/lista/:token/catalogos/tallas')
  @ApiOperation({ summary: 'Tallas activas de los productos del pedido, autorizadas por el enlace' })
  @ApiQuery({ name: 'tipoProductoId', required: false })
  @ApiOkResponse({ type: [TallaRespuesta] })
  async catalogoTallas(@Param('token') token: string, @Query('tipoProductoId') tipoProductoId?: string) {
    return (await this.enlaces.catalogoTallas(token, tipoProductoId)).map((talla) => TallaRespuesta.desde(talla));
  }

  @Get('publico/lista/:token/catalogos/ubicaciones')
  @ApiOperation({ summary: 'Ubicaciones de personalización activas, autorizadas por el enlace' })
  @ApiOkResponse({ type: [UbicacionRespuesta] })
  async catalogoUbicaciones(@Param('token') token: string) {
    return (await this.enlaces.catalogoUbicaciones(token)).map((ubicacion) => UbicacionRespuesta.desde(ubicacion));
  }

  @Get('publico/lista/:token/catalogos/atributos')
  @ApiOperation({ summary: 'Atributos activos con sus valores, autorizados por el enlace' })
  @ApiOkResponse({ type: [AtributoRespuesta] })
  async catalogoAtributos(@Param('token') token: string) {
    return (await this.enlaces.catalogoAtributos(token)).map((atributo) => AtributoRespuesta.desde(atributo));
  }

  @Get('publico/lista/:token/disenos')
  @ApiOperation({ summary: 'Diseños activos del pedido, autorizados por el enlace' })
  @ApiOkResponse({ type: [DisenoPortalRespuesta] })
  async catalogoDisenos(@Param('token') token: string) {
    return (await this.enlaces.catalogoDisenos(token)).map((diseno) => DisenoPortalRespuesta.desde(diseno));
  }

  @Get('publico/lista/:token/disenos/versiones/:versionId/imagen')
  @ApiOkResponse({ type: ImagenMockupPortalRespuesta })
  async obtenerImagenMockup(@Param('token') token: string, @Param('versionId') versionId: string) {
    return ImagenMockupPortalRespuesta.desde(await this.enlaces.imagenMockup(token, versionId));
  }

  @Post('publico/lista/:token/confirmar')
  @ApiCreatedResponse({ type: ConfirmacionListaPortalRespuesta })
  async confirmarLista(@Param('token') token: string) {
    return ConfirmacionListaPortalRespuesta.desde(await this.enlaces.confirmarLista(token));
  }

  @Post('publico/lista/:token/grupos/:grupoId/participantes')
  @ApiCreatedResponse({ type: ParticipantePortalRespuesta })
  async crearParticipante(
    @Param('token') token: string,
    @Param('grupoId') grupoId: string,
    @Body() dto: CreateParticipanteDto,
  ) { return ParticipantePortalRespuesta.desde(await this.enlaces.crearParticipante(token, grupoId, dto)); }

  @Patch('publico/lista/:token/participantes/:id')
  @ApiOkResponse({ type: ParticipantePortalRespuesta })
  async actualizarParticipante(
    @Param('token') token: string,
    @Param('id') id: string,
    @Body() dto: UpdateParticipanteDto,
  ) { return ParticipantePortalRespuesta.desde(await this.enlaces.actualizarParticipante(token, id, dto)); }

  @Delete('publico/lista/:token/participantes/:id')
  @ApiOkResponse({ type: EliminacionPortalRespuesta })
  async eliminarParticipante(@Param('token') token: string, @Param('id') id: string) {
    return EliminacionPortalRespuesta.desde(await this.enlaces.eliminarParticipante(token, id));
  }

  @Post('publico/lista/:token/prendas')
  @ApiCreatedResponse({ type: PrendaPortalRespuesta })
  async crearPrenda(@Param('token') token: string, @Body() dto: CreatePrendaDto) {
    return PrendaPortalRespuesta.desde(await this.enlaces.crearPrenda(token, dto));
  }

  @Patch('publico/lista/:token/prendas/:id')
  @ApiOkResponse({ type: PrendaPortalRespuesta })
  async actualizarPrenda(
    @Param('token') token: string,
    @Param('id') id: string,
    @Body() dto: UpdatePrendaDto,
  ) { return PrendaPortalRespuesta.desde(await this.enlaces.actualizarPrenda(token, id, dto)); }

  @Delete('publico/lista/:token/prendas/:id')
  @ApiOkResponse({ type: EliminacionPortalRespuesta })
  async eliminarPrenda(@Param('token') token: string, @Param('id') id: string) {
    return EliminacionPortalRespuesta.desde(await this.enlaces.eliminarPrenda(token, id));
  }

  @Post('publico/lista/:token/excepciones')
  @ApiCreatedResponse({ type: ExcepcionPortalRespuesta })
  async crearExcepcion(@Param('token') token: string, @Body() dto: CreateExcepcionDto) {
    return ExcepcionPortalRespuesta.desde(await this.enlaces.crearExcepcion(token, dto));
  }

  @Patch('publico/lista/:token/excepciones/:id')
  @ApiOkResponse({ type: ExcepcionPortalRespuesta })
  async actualizarExcepcion(@Param('token') token: string, @Param('id') id: string, @Body() dto: ActualizarExcepcionDto) {
    return ExcepcionPortalRespuesta.desde(await this.enlaces.actualizarExcepcion(token, id, dto));
  }

  @Delete('publico/lista/:token/excepciones/:id')
  @ApiOkResponse({ type: EliminacionPortalRespuesta })
  async eliminarExcepcion(@Param('token') token: string, @Param('id') id: string) {
    return EliminacionPortalRespuesta.desde(await this.enlaces.eliminarExcepcion(token, id));
  }

  @Post('publico/lista/:token/personalizaciones')
  @ApiCreatedResponse({ type: PersonalizacionPortalRespuesta })
  async crearPersonalizacion(@Param('token') token: string, @Body() dto: CreatePersonalizacionDto) {
    return PersonalizacionPortalRespuesta.desde(await this.enlaces.crearPersonalizacion(token, dto));
  }

  @Patch('publico/lista/:token/personalizaciones/:id')
  @ApiOkResponse({ type: PersonalizacionPortalRespuesta })
  async actualizarPersonalizacion(@Param('token') token: string, @Param('id') id: string, @Body() dto: ActualizarPersonalizacionDto) {
    return PersonalizacionPortalRespuesta.desde(await this.enlaces.actualizarPersonalizacion(token, id, dto));
  }

  @Delete('publico/lista/:token/personalizaciones/:id')
  @ApiOkResponse({ type: EliminacionPortalRespuesta })
  async eliminarPersonalizacion(@Param('token') token: string, @Param('id') id: string) {
    return EliminacionPortalRespuesta.desde(await this.enlaces.eliminarPersonalizacion(token, id));
  }
}
