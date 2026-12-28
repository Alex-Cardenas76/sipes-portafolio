import { Body, Controller, Get, Param, Patch, Post, Query, Request, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { ClienteService } from './cliente.service';
import { CreateClienteDto } from './dto/create-cliente.dto';
import { CreateClienteContactoDto } from './dto/create-cliente-contacto.dto';
import { UpdateClienteDto } from './dto/update-cliente.dto';
import { UpdateClienteContactoDto } from './dto/update-cliente-contacto.dto';
import { ClienteDetalleRespuesta, ClienteRespuesta, ContactoRespuesta } from './dto/cliente.respuesta';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { Roles, ROLES_ADMIN, ROLES_COMERCIAL, ROLES_TODOS } from '../../../core/decorators/roles.decorator';
import { RespuestasDeError } from '../../../core/decorators/respuestas-error.decorator';

@ApiTags('Clientes')
@Controller('api/clientes')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@ApiBearerAuth()
export class ClienteController {
  constructor(private readonly clienteService: ClienteService) {}

  @Post()
  @Roles(...ROLES_COMERCIAL)
  @ApiOperation({ summary: 'Crear cliente con sus contactos en una sola operación' })
  @ApiCreatedResponse({ type: ClienteRespuesta })
  @RespuestasDeError(400, 401, 403, 409)
  async create(@Body() dto: CreateClienteDto) {
    return ClienteRespuesta.desde(await this.clienteService.create(dto));
  }

  @Get()
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Listar clientes' })
  @ApiQuery({ name: 'q', required: false, description: 'Búsqueda por nombre, nombre comercial o documento' })
  @ApiQuery({ name: 'incluirInactivos', required: false, type: Boolean, description: 'Por defecto solo se listan clientes activos' })
  @ApiOkResponse({ type: [ClienteRespuesta] })
  @RespuestasDeError(401)
  async findAll(@Query('q') q?: string, @Query('incluirInactivos') incluirInactivos?: string) {
    return (await this.clienteService.findAll(q, incluirInactivos === 'true')).map((cliente) => ClienteRespuesta.desde(cliente));
  }

  @Get(':id')
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Cliente con contactos e historial de pedidos' })
  @ApiParam({ name: 'id', description: 'ID del cliente' })
  @ApiOkResponse({ type: ClienteDetalleRespuesta })
  @RespuestasDeError(401, 404)
  async findOne(@Param('id') id: string) {
    return ClienteDetalleRespuesta.desde(await this.clienteService.findOne(id));
  }

  @Patch(':id')
  @Roles(...ROLES_COMERCIAL)
  @ApiOperation({ summary: 'Actualizar datos del cliente; los contactos se administran aparte' })
  @ApiParam({ name: 'id', description: 'ID del cliente' })
  @ApiOkResponse({ type: ClienteRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async update(@Param('id') id: string, @Body() dto: UpdateClienteDto) {
    return ClienteRespuesta.desde(await this.clienteService.update(id, dto));
  }

  @Patch(':id/desactivar')
  @Roles(...ROLES_ADMIN)
  @ApiOperation({ summary: 'Desactivar un cliente sin borrarlo: deja de listarse y no admite pedidos nuevos; sus pedidos e historial se conservan' })
  @ApiParam({ name: 'id', description: 'ID del cliente' })
  @ApiOkResponse({ type: ClienteRespuesta })
  @RespuestasDeError(401, 403, 404)
  async desactivar(@Param('id') id: string) {
    return ClienteRespuesta.desde(await this.clienteService.desactivar(id));
  }

  @Patch(':id/activar')
  @Roles(...ROLES_ADMIN)
  @ApiOperation({ summary: 'Reactivar un cliente desactivado' })
  @ApiParam({ name: 'id', description: 'ID del cliente' })
  @ApiOkResponse({ type: ClienteRespuesta })
  @RespuestasDeError(401, 403, 404)
  async activar(@Param('id') id: string) {
    return ClienteRespuesta.desde(await this.clienteService.activar(id));
  }

  @Post(':id/contactos')
  @Roles(...ROLES_COMERCIAL)
  @ApiOperation({ summary: 'Agregar un contacto; si se marca principal, reemplaza al anterior' })
  @ApiCreatedResponse({ type: ContactoRespuesta })
  @RespuestasDeError(400, 401, 403, 404)
  async addContacto(@Param('id') id: string, @Body() dto: CreateClienteContactoDto) {
    return ContactoRespuesta.desde(await this.clienteService.addContacto(id, dto));
  }

  @Patch(':id/contactos/:contactoId')
  @Roles(...ROLES_COMERCIAL)
  @ApiOperation({ summary: 'Actualizar un contacto o designarlo como principal' })
  @ApiOkResponse({ type: ContactoRespuesta })
  @RespuestasDeError(400, 401, 403, 404)
  async updateContacto(
    @Param('id') id: string,
    @Param('contactoId') contactoId: string,
    @Body() dto: UpdateClienteContactoDto,
  ) {
    return ContactoRespuesta.desde(await this.clienteService.updateContacto(id, contactoId, dto));
  }

  @Post(':id/contactos/:contactoId/verificar-representacion')
  @Roles(...ROLES_ADMIN)
  @ApiOperation({ summary: 'Registrar la verificación de representación; el verificador es el usuario autenticado' })
  @ApiCreatedResponse({ type: ContactoRespuesta })
  @RespuestasDeError(400, 401, 403, 404)
  async verificarRepresentacion(
    @Param('id') id: string,
    @Param('contactoId') contactoId: string,
    @Request() req: { user: { id: string } },
  ) {
    return ContactoRespuesta.desde(await this.clienteService.verificarRepresentacion(id, contactoId, req.user.id));
  }
}
