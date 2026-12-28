import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { RolUsuario } from '@prisma/client';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { Roles, ROLES_TODOS } from '../../../core/decorators/roles.decorator';
import { ActorAutenticado } from '../../../core/decorators/actor.decorator';
import { RespuestasDeError } from '../../../core/decorators/respuestas-error.decorator';
import { ActorCambio } from '../../5-auditoria/auditoria/auditoria.service';
import { ActualizarNestingDto, CrearNestingDto, CrearParteNestingDto } from './dto/nesting.dto';
import { NestingService } from './nesting.service';
import { EnlacePreviewNestingRespuesta, NestingRespuesta } from './dto/nesting.respuesta';

const ROLES_NESTING = [RolUsuario.ADMINISTRADOR, RolUsuario.DISENO, RolUsuario.OPERARIO_PRODUCCION];

@ApiTags('Nesting')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('api/nestings')
export class NestingController {
  constructor(private readonly nestings: NestingService) {}

  @Get()
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Nestings con sus partes y el consumo por pedido' })
  @ApiQuery({ name: 'pedidoId', required: false })
  @ApiQuery({ name: 'telaId', required: false })
  @ApiOkResponse({ type: [NestingRespuesta] })
  @RespuestasDeError(401)
  async listar(@Query('pedidoId') pedidoId?: string, @Query('telaId') telaId?: string) {
    return (await this.nestings.listar({ pedidoId, telaId })).map((fila) => NestingRespuesta.desde(fila));
  }

  @Post()
  @Roles(...ROLES_NESTING)
  @ApiOperation({ summary: 'Crear un nesting de una tela; preview liviano opcional (campo preview)' })
  @ApiConsumes('multipart/form-data', 'application/json')
  @UseInterceptors(FileInterceptor('preview', { limits: { fileSize: 3 * 1024 * 1024 } }))
  @ApiCreatedResponse({ type: NestingRespuesta })
  @RespuestasDeError(400, 401, 403, 409)
  async crear(@Body() dto: CrearNestingDto, @UploadedFile() preview: Express.Multer.File | undefined, @ActorAutenticado() actor: ActorCambio) {
    return NestingRespuesta.desde(await this.nestings.crear(dto, preview, actor));
  }

  @Get(':id')
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Detalle del nesting con partes, área y consumo proporcional por pedido' })
  @ApiOkResponse({ type: NestingRespuesta })
  @RespuestasDeError(401, 404)
  async obtener(@Param('id') id: string) {
    return NestingRespuesta.desde(await this.nestings.obtener(id));
  }

  @Patch(':id')
  @Roles(...ROLES_NESTING)
  @ApiOperation({ summary: 'Actualizar el largo total consumido del nesting' })
  @ApiOkResponse({ type: NestingRespuesta })
  @RespuestasDeError(400, 401, 403, 404)
  async actualizar(@Param('id') id: string, @Body() dto: ActualizarNestingDto) {
    return NestingRespuesta.desde(await this.nestings.actualizar(id, dto));
  }

  @Get(':id/preview')
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Enlace temporal de descarga del preview del nesting' })
  @ApiOkResponse({ type: EnlacePreviewNestingRespuesta })
  @RespuestasDeError(401, 404)
  async preview(@Param('id') id: string) {
    return EnlacePreviewNestingRespuesta.desde(await this.nestings.enlacePreview(id));
  }

  @Post(':id/partes')
  @Roles(...ROLES_NESTING)
  @ApiOperation({ summary: 'Agregar una parte ligada al detalle aprobado de un pedido, de la misma tela y no más ancha que el nesting' })
  @ApiCreatedResponse({ type: NestingRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async agregarParte(@Param('id') id: string, @Body() dto: CrearParteNestingDto, @ActorAutenticado() actor: ActorCambio) {
    return NestingRespuesta.desde(await this.nestings.agregarParte(id, dto, actor));
  }

  @Delete(':id/partes/:parteId')
  @Roles(...ROLES_NESTING)
  @ApiOperation({ summary: 'Quitar una parte del nesting' })
  @ApiOkResponse({ type: NestingRespuesta })
  @RespuestasDeError(401, 403, 404)
  async quitarParte(@Param('id') id: string, @Param('parteId') parteId: string, @ActorAutenticado() actor: ActorCambio) {
    return NestingRespuesta.desde(await this.nestings.quitarParte(id, parteId, actor));
  }
}
