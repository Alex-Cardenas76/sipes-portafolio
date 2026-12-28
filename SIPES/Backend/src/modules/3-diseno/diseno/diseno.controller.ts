import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Request, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiConsumes, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags, PartialType } from '@nestjs/swagger';
import {
  Roles,
  ROLES_GESTION_DISENO,
  ROLES_DISENO_APROBACION,
  ROLES_TODOS,
} from '../../../core/decorators/roles.decorator';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { DisenoService } from './diseno.service';
import { ActualizarColorVersionDto, ActualizarDisenoDto, CrearColorPedidoDto, CrearDisenoDto, GuardarConfiguracionDto, ProductosCompatiblesDto, RechazarVersionDto, VincularColorVersionDto } from './dto/diseno.dto';
import { ColorPedidoRespuesta, ColorVersionDisenoRespuesta, DiagnosticoCierreDisenoRespuesta, DisenoRespuesta, EliminacionColorVersionRespuesta, EnlaceImagenDisenoRespuesta, VersionDisenoRespuesta } from './dto/diseno.respuesta';

class ActualizarColorPedidoDto extends PartialType(CrearColorPedidoDto) {}

@ApiTags('Diseño y mockups')
@ApiBearerAuth()
@Controller('api')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
export class DisenoController {
  constructor(private readonly disenos: DisenoService) {}

  @Post('pedidos/:pedidoId/disenos')
  @Roles(...ROLES_GESTION_DISENO)
  @ApiCreatedResponse({ type: DisenoRespuesta })
  async crear(@Param('pedidoId') pedidoId: string, @Body() dto: CrearDisenoDto, @Request() req: { user: { id: string } }) {
    return DisenoRespuesta.desde(await this.disenos.crear(pedidoId, dto, req.user.id));
  }

  @Get('pedidos/:pedidoId/disenos')
  @Roles(...ROLES_TODOS)
  @ApiOkResponse({ type: [DisenoRespuesta] })
  async listar(@Param('pedidoId') pedidoId: string) { return (await this.disenos.listar(pedidoId)).map((fila) => DisenoRespuesta.desde(fila)); }

  @Get('disenos/:id')
  @Roles(...ROLES_TODOS)
  @ApiOkResponse({ type: DisenoRespuesta })
  async obtener(@Param('id') id: string) { return DisenoRespuesta.desde(await this.disenos.obtener(id)); }

  @Patch('disenos/:id')
  @Roles(...ROLES_GESTION_DISENO)
  @ApiOkResponse({ type: DisenoRespuesta })
  async actualizar(@Param('id') id: string, @Body() dto: ActualizarDisenoDto, @Request() req: { user: { id: string } }) {
    return DisenoRespuesta.desde((await this.disenos.actualizar(id, dto, req.user.id))!);
  }

  @Delete('disenos/:id')
  @Roles(...ROLES_DISENO_APROBACION)
  @HttpCode(204)
  @ApiOperation({ summary: 'Eliminar un diseño sin uso ni versiones propuestas o revisadas' })
  async eliminar(@Param('id') id: string, @Request() req: { user: { id: string } }) {
    await this.disenos.eliminar(id, req.user.id);
  }

  @Patch('disenos/:id/productos')
  @Roles(...ROLES_GESTION_DISENO)
  @ApiOkResponse({ type: DisenoRespuesta })
  async productos(@Param('id') id: string, @Body() dto: ProductosCompatiblesDto, @Request() req: { user: { id: string } }) {
    return DisenoRespuesta.desde(await this.disenos.cambiarCompatibilidad(id, dto.tipoProductoIds, req.user.id));
  }

  @Patch('disenos/:id/configuracion')
  @Roles(...ROLES_GESTION_DISENO)
  @ApiOkResponse({ type: DisenoRespuesta })
  async configurar(@Param('id') id: string, @Body() dto: GuardarConfiguracionDto, @Request() req: { user: { id: string } }) {
    return DisenoRespuesta.desde(await this.disenos.guardarConfiguracion(id, dto, req.user.id));
  }

  @Post('disenos/:id/versiones')
  @Roles(...ROLES_GESTION_DISENO)
  @ApiCreatedResponse({ type: VersionDisenoRespuesta })
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Crea una versión visual y guarda su imagen en un bucket privado' })
  @UseInterceptors(FileInterceptor('imagen', { limits: { fileSize: 10 * 1024 * 1024 } }))
  async crearVersion(@Param('id') id: string, @UploadedFile() file: Express.Multer.File, @Request() req: { user: { id: string } }) {
    if (!file) throw new BadRequestException('Debe adjuntar la imagen del mockup.');
    return VersionDisenoRespuesta.desde((await this.disenos.crearVersion(id, file, req.user.id))!);
  }

  @Patch('disenos/versiones/:id/imagen')
  @Roles(...ROLES_GESTION_DISENO)
  @ApiOkResponse({ type: VersionDisenoRespuesta })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('imagen', { limits: { fileSize: 10 * 1024 * 1024 } }))
  async imagen(@Param('id') id: string, @UploadedFile() file: Express.Multer.File, @Request() req: { user: { id: string } }) {
    if (!file) throw new BadRequestException('Debe adjuntar la imagen del mockup.');
    return VersionDisenoRespuesta.desde((await this.disenos.cambiarImagenBorrador(id, file, req.user.id))!);
  }

  @Get('disenos/versiones/:id/imagen')
  @Roles(...ROLES_TODOS)
  @ApiOkResponse({ type: EnlaceImagenDisenoRespuesta })
  async imagenFirmada(@Param('id') id: string) { return EnlaceImagenDisenoRespuesta.desde(await this.disenos.enlaceImagen(id)); }

  @Patch('disenos/versiones/:id/proponer')
  @Roles(...ROLES_GESTION_DISENO)
  @ApiOkResponse({ type: VersionDisenoRespuesta })
  async proponer(@Param('id') id: string, @Request() req: { user: { id: string } }) {
    return VersionDisenoRespuesta.desde((await this.disenos.proponer(id, req.user.id))!);
  }

  @Patch('disenos/versiones/:id/aprobar')
  @Roles(...ROLES_DISENO_APROBACION)
  @ApiOkResponse({ type: DisenoRespuesta })
  async aprobar(@Param('id') id: string, @Request() req: { user: { id: string } }) {
    return DisenoRespuesta.desde((await this.disenos.aprobar(id, req.user.id))!);
  }

  @Patch('disenos/versiones/:id/rechazar')
  @Roles(...ROLES_DISENO_APROBACION)
  @ApiOkResponse({ type: VersionDisenoRespuesta })
  async rechazar(@Param('id') id: string, @Body() dto: RechazarVersionDto, @Request() req: { user: { id: string } }) {
    return VersionDisenoRespuesta.desde((await this.disenos.rechazar(id, req.user.id, dto.motivo))!);
  }

  @Post('pedidos/:pedidoId/colores')
  @Roles(...ROLES_GESTION_DISENO)
  @ApiCreatedResponse({ type: ColorPedidoRespuesta })
  async crearColor(@Param('pedidoId') pedidoId: string, @Body() dto: CrearColorPedidoDto, @Request() req: { user: { id: string } }) {
    return ColorPedidoRespuesta.desde(await this.disenos.crearColor(pedidoId, dto, req.user.id));
  }

  @Get('pedidos/:pedidoId/colores')
  @Roles(...ROLES_TODOS)
  @ApiOkResponse({ type: [ColorPedidoRespuesta] })
  async listarColores(@Param('pedidoId') pedidoId: string) { return (await this.disenos.listarColores(pedidoId)).map((fila) => ColorPedidoRespuesta.desde(fila)); }

  @Patch('colores/:id')
  @Roles(...ROLES_GESTION_DISENO)
  @ApiOkResponse({ type: ColorPedidoRespuesta })
  async color(@Param('id') id: string, @Body() dto: ActualizarColorPedidoDto, @Request() req: { user: { id: string } }) {
    return ColorPedidoRespuesta.desde(await this.disenos.actualizarColor(id, dto as CrearColorPedidoDto, req.user.id));
  }

  @Delete('colores/:id')
  @Roles(...ROLES_GESTION_DISENO)
  @ApiOperation({ summary: 'Eliminar un color del pedido que no está asociado a ninguna versión' })
  @ApiOkResponse({ type: EliminacionColorVersionRespuesta })
  async eliminarColorPedido(@Param('id') id: string, @Request() req: { user: { id: string } }) {
    return EliminacionColorVersionRespuesta.desde(await this.disenos.eliminarColorPedido(id, req.user.id));
  }

  @Post('disenos/versiones/:id/colores')
  @Roles(...ROLES_GESTION_DISENO)
  @ApiCreatedResponse({ type: ColorVersionDisenoRespuesta })
  async vincular(@Param('id') id: string, @Body() dto: VincularColorVersionDto, @Request() req: { user: { id: string } }) {
    return ColorVersionDisenoRespuesta.desde(await this.disenos.vincularColor(id, dto, req.user.id));
  }

  @Patch('disenos/versiones/colores/:id')
  @Roles(...ROLES_GESTION_DISENO)
  @ApiOkResponse({ type: ColorVersionDisenoRespuesta })
  async actualizarColorVersion(@Param('id') id: string, @Body() dto: ActualizarColorVersionDto, @Request() req: { user: { id: string } }) {
    return ColorVersionDisenoRespuesta.desde(await this.disenos.actualizarColorVersion(id, dto, req.user.id));
  }

  @Delete('disenos/versiones/colores/:id')
  @Roles(...ROLES_GESTION_DISENO)
  @ApiOkResponse({ type: EliminacionColorVersionRespuesta })
  async quitarColorVersion(@Param('id') id: string, @Request() req: { user: { id: string } }) {
    return EliminacionColorVersionRespuesta.desde(await this.disenos.quitarColorVersion(id, req.user.id));
  }

  @Get('pedidos/:pedidoId/diagnostico-cierre-diseno')
  @Roles(...ROLES_TODOS)
  @ApiOkResponse({ type: DiagnosticoCierreDisenoRespuesta })
  async diagnostico(@Param('pedidoId') pedidoId: string) { return DiagnosticoCierreDisenoRespuesta.desde(await this.disenos.diagnostico(pedidoId)); }
}
