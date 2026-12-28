import { BadRequestException, Body, Controller, Delete, Get, Param, Post, Put, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { Roles, ROLES_COMERCIAL, ROLES_DISENO, ROLES_TODOS } from '../../../core/decorators/roles.decorator';
import { ActorAutenticado } from '../../../core/decorators/actor.decorator';
import { RespuestasDeError } from '../../../core/decorators/respuestas-error.decorator';
import { ActorCambio } from '../../5-auditoria/auditoria/auditoria.service';
import { AprobarPreparacionDto, EnviarRevisionPreparacionDto, GuardarEnlacesPreparacionDto, GuardarPartePreparacionDto, ObservarPreparacionDto } from './dto/preparacion.dto';
import { PreparacionService } from './preparacion.service';
import { EnlacePreviewPreparacionRespuesta, PreparacionRespuesta } from './dto/preparacion.respuesta';
import { ReferenciaPreparacionRespuesta } from './dto/referencia.respuesta';

@ApiTags('Preparación de Producción')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('api')
export class PreparacionController {
  constructor(private readonly preparaciones: PreparacionService) {}

  @Get('pedidos/:pedidoId/preparaciones')
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Intentos de preparación del pedido con sus partes TIF' })
  @ApiOkResponse({ type: [PreparacionRespuesta] })
  @RespuestasDeError(401, 404)
  async listar(@Param('pedidoId') pedidoId: string) {
    return (await this.preparaciones.listar(pedidoId)).map((fila) => PreparacionRespuesta.desde(fila));
  }

  @Post('pedidos/:pedidoId/preparaciones')
  @Roles(...ROLES_DISENO)
  @ApiOperation({ summary: 'Crear un intento en BORRADOR sobre los cierres vigentes; el pedido debe estar EN_DISENO' })
  @ApiCreatedResponse({ type: PreparacionRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async crear(@Param('pedidoId') pedidoId: string, @ActorAutenticado() actor: ActorCambio) {
    return PreparacionRespuesta.desde(await this.preparaciones.crear(pedidoId, actor));
  }

  @Get('preparaciones/:id')
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Detalle del intento, sus partes y las telas del pedido' })
  @ApiOkResponse({ type: PreparacionRespuesta })
  @RespuestasDeError(401, 404)
  async obtener(@Param('id') id: string) {
    return PreparacionRespuesta.desde(await this.preparaciones.obtener(id));
  }

  @Put('preparaciones/:id/enlaces')
  @Roles(...ROLES_DISENO)
  @ApiOperation({ summary: 'Actualizar los enlaces de los archivos en borrador o tras una observación' })
  @ApiOkResponse({ type: PreparacionRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async guardarEnlaces(@Param('id') id: string, @Body() dto: GuardarEnlacesPreparacionDto, @ActorAutenticado() actor: ActorCambio) {
    return PreparacionRespuesta.desde(await this.preparaciones.guardarEnlaces(id, dto, actor));
  }

  @Get('preparaciones/:id/referencia')
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Lista nominal de la versión aceptada para la tabla «Participantes y prendas»; no lee las prendas actuales' })
  @ApiOkResponse({ type: ReferenciaPreparacionRespuesta })
  @RespuestasDeError(401, 404)
  async referencia(@Param('id') id: string) {
    return ReferenciaPreparacionRespuesta.desde(await this.preparaciones.referencia(id));
  }

  @Post('preparaciones/:id/partes')
  @Roles(...ROLES_DISENO)
  @ApiOperation({ summary: 'Agregar una hoja TIF o una parte de RIB a la preparación' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('preview', { limits: { fileSize: 3 * 1024 * 1024 } }))
  @ApiCreatedResponse({ type: PreparacionRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async crearParte(@Param('id') id: string, @Body() dto: GuardarPartePreparacionDto, @UploadedFile() preview: Express.Multer.File | undefined, @ActorAutenticado() actor: ActorCambio) {
    return PreparacionRespuesta.desde(await this.preparaciones.guardarParte(id, undefined, dto, preview, actor));
  }

  @Put('preparaciones/:id/partes/:parteId')
  @Roles(...ROLES_DISENO)
  @ApiOperation({ summary: 'Corregir medidas, tela o vista previa de una parte' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('preview', { limits: { fileSize: 3 * 1024 * 1024 } }))
  @ApiOkResponse({ type: PreparacionRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async actualizarParte(@Param('id') id: string, @Param('parteId') parteId: string, @Body() dto: GuardarPartePreparacionDto, @UploadedFile() preview: Express.Multer.File | undefined, @ActorAutenticado() actor: ActorCambio) {
    return PreparacionRespuesta.desde(await this.preparaciones.guardarParte(id, parteId, dto, preview, actor));
  }

  @Post('preparaciones/:id/partes/:parteId/verificar')
  @Roles(...ROLES_DISENO)
  @ApiOperation({ summary: 'Confirmar que una parte heredada de la preparación anterior sigue siendo correcta; editarla también la verifica' })
  @ApiCreatedResponse({ type: PreparacionRespuesta })
  @RespuestasDeError(401, 403, 404, 409)
  async verificarParte(@Param('id') id: string, @Param('parteId') parteId: string, @ActorAutenticado() actor: ActorCambio) {
    return PreparacionRespuesta.desde(await this.preparaciones.verificarParte(id, parteId, actor));
  }

  @Delete('preparaciones/:id/partes/:parteId')
  @Roles(...ROLES_DISENO)
  @ApiOkResponse({ type: PreparacionRespuesta })
  @RespuestasDeError(401, 403, 404, 409)
  async eliminarParte(@Param('id') id: string, @Param('parteId') parteId: string, @ActorAutenticado() actor: ActorCambio) {
    return PreparacionRespuesta.desde(await this.preparaciones.eliminarParte(id, parteId, actor));
  }

  @Get('preparaciones/:id/partes/:parteId/preview')
  @Roles(...ROLES_TODOS)
  @ApiOkResponse({ type: EnlacePreviewPreparacionRespuesta })
  @RespuestasDeError(401, 404)
  async previewParte(@Param('id') id: string, @Param('parteId') parteId: string) {
    return EnlacePreviewPreparacionRespuesta.desde(await this.preparaciones.enlacePreviewParte(id, parteId));
  }

  @Post('preparaciones/:id/enviar-revision')
  @Roles(...ROLES_DISENO)
  @ApiOperation({ summary: 'Enviar a revisión de Recepción; avisa internamente a Recepción' })
  @ApiCreatedResponse({ type: PreparacionRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async enviarRevision(@Param('id') id: string, @Body() dto: EnviarRevisionPreparacionDto, @ActorAutenticado() actor: ActorCambio) {
    return PreparacionRespuesta.desde(await this.preparaciones.enviarRevision(id, actor, dto.confirmaRevisionPartes));
  }

  @Post('preparaciones/:id/observar')
  @Roles(...ROLES_COMERCIAL)
  @ApiOperation({ summary: 'Observar con comentario obligatorio; avisa internamente a Diseño' })
  @ApiCreatedResponse({ type: PreparacionRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async observar(@Param('id') id: string, @Body() dto: ObservarPreparacionDto, @ActorAutenticado() actor: ActorCambio) {
    if (!dto.comentario?.trim()) throw new BadRequestException('Observar exige un comentario.');
    return PreparacionRespuesta.desde(await this.preparaciones.observar(id, dto.comentario, actor));
  }

  @Post('preparaciones/:id/aprobar')
  @Roles(...ROLES_COMERCIAL)
  @ApiOperation({ summary: 'Aprobar el intento; exige detalle completo por cada diseño usado' })
  @ApiCreatedResponse({ type: PreparacionRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async aprobar(@Param('id') id: string, @Body() dto: AprobarPreparacionDto, @ActorAutenticado() actor: ActorCambio) {
    return PreparacionRespuesta.desde(await this.preparaciones.aprobar(id, dto.comentario, actor));
  }
}
