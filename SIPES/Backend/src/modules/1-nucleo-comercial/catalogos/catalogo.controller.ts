import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { CatalogoService } from './catalogo.service';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { Roles, ROLES_ADMIN, ROLES_TODOS } from '../../../core/decorators/roles.decorator';
import { RespuestasDeError } from '../../../core/decorators/respuestas-error.decorator';
import { ConfirmacionRespuesta } from '../../../core/dto/respuestas-comunes';
import { CreateTipoProductoDto, UpdateTipoProductoDto } from './dto/tipo-producto.dto';
import { CreateTallaDto, UpdateTallaDto } from './dto/talla.dto';
import {
  CreateAtributoDto,
  CreateValorAtributoDto,
  UpdateAtributoDto,
  UpdateValorAtributoDto,
} from './dto/atributo.dto';
import { CreateUbicacionDto, UpdateUbicacionDto } from './dto/ubicacion.dto';
import {
  AtributoRespuesta,
  CompatibilidadUbicacionRespuesta,
  TallaRespuesta,
  TipoProductoRespuesta,
  UbicacionRespuesta,
  ValorAtributoRespuesta,
} from './dto/catalogo.respuesta';

@ApiTags('Catalogos')
@Controller('api/catalogos')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@ApiBearerAuth()
export class CatalogoController {
  constructor(private readonly catalogoService: CatalogoService) {}

  @Get('tipos-producto')
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Tipos de producto con sus componentes' })
  @ApiQuery({ name: 'incluirInactivos', required: false, type: Boolean })
  @ApiOkResponse({ type: [TipoProductoRespuesta] })
  @RespuestasDeError(401)
  async listTiposProducto(@Query('incluirInactivos') incluirInactivos?: string) {
    return (await this.catalogoService.listTiposProducto(incluirInactivos === 'true')).map((producto) =>
      TipoProductoRespuesta.desde(producto),
    );
  }

  @Post('tipos-producto')
  @Roles(...ROLES_ADMIN)
  @ApiOperation({ summary: 'Crear tipo de producto' })
  @ApiCreatedResponse({ type: TipoProductoRespuesta })
  @RespuestasDeError(400, 401, 403, 409)
  async createTipoProducto(@Body() dto: CreateTipoProductoDto) {
    return TipoProductoRespuesta.desde(await this.catalogoService.createTipoProducto(dto));
  }

  @Patch('tipos-producto/:id')
  @Roles(...ROLES_ADMIN)
  @ApiOperation({ summary: 'Actualizar o desactivar un tipo de producto' })
  @ApiOkResponse({ type: TipoProductoRespuesta })
  @RespuestasDeError(400, 401, 403, 404)
  async updateTipoProducto(@Param('id') id: string, @Body() dto: UpdateTipoProductoDto) {
    return TipoProductoRespuesta.desde(await this.catalogoService.updateTipoProducto(id, dto));
  }

  @Get('tallas')
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Tallas permitidas por tipo de producto' })
  @ApiQuery({ name: 'tipoProductoId', required: false })
  @ApiQuery({ name: 'incluirInactivos', required: false, type: Boolean })
  @ApiOkResponse({ type: [TallaRespuesta] })
  @RespuestasDeError(401)
  async listTallas(@Query('tipoProductoId') tipoProductoId?: string, @Query('incluirInactivos') incluirInactivos?: string) {
    return (await this.catalogoService.listTallas(tipoProductoId, incluirInactivos === 'true')).map((talla) =>
      TallaRespuesta.desde(talla),
    );
  }

  @Post('tallas')
  @Roles(...ROLES_ADMIN)
  @ApiOperation({ summary: 'Crear talla de un tipo de producto' })
  @ApiCreatedResponse({ type: TallaRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async createTalla(@Body() dto: CreateTallaDto) {
    return TallaRespuesta.desde(await this.catalogoService.createTalla(dto));
  }

  @Patch('tallas/:id')
  @Roles(...ROLES_ADMIN)
  @ApiOperation({ summary: 'Actualizar o desactivar una talla' })
  @ApiOkResponse({ type: TallaRespuesta })
  @RespuestasDeError(400, 401, 403, 404)
  async updateTalla(@Param('id') id: string, @Body() dto: UpdateTallaDto) {
    return TallaRespuesta.desde(await this.catalogoService.updateTalla(id, dto));
  }

  @Get('atributos')
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Atributos con sus valores cerrados' })
  @ApiQuery({ name: 'incluirInactivos', required: false, type: Boolean })
  @ApiOkResponse({ type: [AtributoRespuesta] })
  @RespuestasDeError(401)
  async listAtributos(@Query('incluirInactivos') incluirInactivos?: string) {
    return (await this.catalogoService.listAtributos(incluirInactivos === 'true')).map((atributo) =>
      AtributoRespuesta.desde(atributo),
    );
  }

  @Post('atributos')
  @Roles(...ROLES_ADMIN)
  @ApiOperation({ summary: 'Crear atributo' })
  @ApiCreatedResponse({ type: AtributoRespuesta })
  @RespuestasDeError(400, 401, 403, 409)
  async createAtributo(@Body() dto: CreateAtributoDto) {
    return AtributoRespuesta.desde(await this.catalogoService.createAtributo(dto));
  }

  @Patch('atributos/:id')
  @Roles(...ROLES_ADMIN)
  @ApiOperation({ summary: 'Actualizar o desactivar un atributo' })
  @ApiOkResponse({ type: AtributoRespuesta })
  @RespuestasDeError(400, 401, 403, 404)
  async updateAtributo(@Param('id') id: string, @Body() dto: UpdateAtributoDto) {
    return AtributoRespuesta.desde(await this.catalogoService.updateAtributo(id, dto));
  }

  @Post('atributos/:id/valores')
  @Roles(...ROLES_ADMIN)
  @ApiOperation({ summary: 'Agregar un valor a un atributo' })
  @ApiCreatedResponse({ type: ValorAtributoRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async createValorAtributo(@Param('id') id: string, @Body() dto: CreateValorAtributoDto) {
    return ValorAtributoRespuesta.desde(await this.catalogoService.createValorAtributo(id, dto));
  }

  @Patch('valores-atributo/:id')
  @Roles(...ROLES_ADMIN)
  @ApiOperation({ summary: 'Actualizar o desactivar un valor de atributo' })
  @ApiOkResponse({ type: ValorAtributoRespuesta })
  @RespuestasDeError(400, 401, 403, 404)
  async updateValorAtributo(@Param('id') id: string, @Body() dto: UpdateValorAtributoDto) {
    return ValorAtributoRespuesta.desde(await this.catalogoService.updateValorAtributo(id, dto));
  }

  @Get('ubicaciones')
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Ubicaciones de personalización con los productos donde son compatibles' })
  @ApiQuery({ name: 'incluirInactivos', required: false, type: Boolean })
  @ApiOkResponse({ type: [UbicacionRespuesta] })
  @RespuestasDeError(401)
  async listUbicaciones(@Query('incluirInactivos') incluirInactivos?: string) {
    return (await this.catalogoService.listUbicaciones(incluirInactivos === 'true')).map((ubicacion) =>
      UbicacionRespuesta.desde(ubicacion),
    );
  }

  @Post('ubicaciones')
  @Roles(...ROLES_ADMIN)
  @ApiOperation({ summary: 'Crear ubicación de personalización' })
  @ApiCreatedResponse({ type: UbicacionRespuesta })
  @RespuestasDeError(400, 401, 403, 409)
  async createUbicacion(@Body() dto: CreateUbicacionDto) {
    return UbicacionRespuesta.desde(await this.catalogoService.createUbicacion(dto));
  }

  @Patch('ubicaciones/:id')
  @Roles(...ROLES_ADMIN)
  @ApiOperation({ summary: 'Actualizar o desactivar una ubicación' })
  @ApiOkResponse({ type: UbicacionRespuesta })
  @RespuestasDeError(400, 401, 403, 404)
  async updateUbicacion(@Param('id') id: string, @Body() dto: UpdateUbicacionDto) {
    return UbicacionRespuesta.desde(await this.catalogoService.updateUbicacion(id, dto));
  }

  @Post('ubicaciones/:ubicacionId/tipos-producto/:tipoProductoId')
  @Roles(...ROLES_ADMIN)
  @ApiOperation({ summary: 'Habilitar una ubicación para un tipo de producto (idempotente)' })
  @ApiCreatedResponse({ type: CompatibilidadUbicacionRespuesta })
  @RespuestasDeError(401, 403, 404)
  async habilitarUbicacion(@Param('ubicacionId') ubicacionId: string, @Param('tipoProductoId') tipoProductoId: string) {
    return CompatibilidadUbicacionRespuesta.desde(
      await this.catalogoService.habilitarUbicacionParaProducto(ubicacionId, tipoProductoId),
    );
  }

  @Delete('ubicaciones/:ubicacionId/tipos-producto/:tipoProductoId')
  @Roles(...ROLES_ADMIN)
  @ApiOperation({ summary: 'Retirar la compatibilidad de una ubicación con un tipo de producto' })
  @ApiOkResponse({ type: ConfirmacionRespuesta })
  @RespuestasDeError(401, 403, 404, 409)
  retirarUbicacion(@Param('ubicacionId') ubicacionId: string, @Param('tipoProductoId') tipoProductoId: string) {
    return this.catalogoService.retirarUbicacionDeProducto(ubicacionId, tipoProductoId);
  }
}
