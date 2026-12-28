import { Body, Controller, Get, Param, ParseIntPipe, Put, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActorAutenticado } from '../../../core/decorators/actor.decorator';
import { RespuestasDeError } from '../../../core/decorators/respuestas-error.decorator';
import { Roles, ROLES_COMERCIAL, ROLES_DISENO } from '../../../core/decorators/roles.decorator';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { ActorCambio } from '../../5-auditoria/auditoria/auditoria.service';
import { EnlacePreviewPreparacionRespuesta } from '../preparacion/dto/preparacion.respuesta';
import { ANCHO_PARTE_BANDEROLA_CM, LARGO_PARTE_BANDEROLA_CM } from './banderola-regalo';
import { BanderolasService } from './banderolas.service';
import { BanderolasPedidoRespuesta, GuardarBanderolaDto } from './dto/banderola.dto';

const respuesta = (fila: Awaited<ReturnType<BanderolasService['obtener']>>): BanderolasPedidoRespuesta => ({
  ...fila,
  anchoCm: ANCHO_PARTE_BANDEROLA_CM,
  altoCm: LARGO_PARTE_BANDEROLA_CM,
});

@ApiTags('Banderolas de regalo')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('api/pedidos/:pedidoId/banderolas')
export class BanderolasController {
  constructor(private readonly banderolas: BanderolasService) {}

  @Get()
  @Roles(...ROLES_COMERCIAL, ...ROLES_DISENO)
  @ApiOperation({ summary: 'Banderolas acordadas con su contenido, su referencia y su parte de preparación; solo existen si el pedido incluye ese regalo' })
  @ApiOkResponse({ type: BanderolasPedidoRespuesta })
  @RespuestasDeError(401, 403, 404)
  async obtener(@Param('pedidoId') pedidoId: string) {
    return respuesta(await this.banderolas.obtener(pedidoId));
  }

  @Put(':numero')
  @Roles(...ROLES_COMERCIAL)
  @ApiOperation({ summary: 'Registrar el contenido y la imagen de referencia de una banderola; se puede hacer después de aceptar la confirmación y queda bloqueada al aprobar la preparación' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('referencia', { limits: { fileSize: 3 * 1024 * 1024 } }))
  @ApiOkResponse({ type: BanderolasPedidoRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async guardar(
    @Param('pedidoId') pedidoId: string,
    @Param('numero', ParseIntPipe) numero: number,
    @Body() dto: GuardarBanderolaDto,
    @UploadedFile() referencia: Express.Multer.File | undefined,
    @ActorAutenticado() actor: ActorCambio,
  ) {
    return respuesta(await this.banderolas.guardar(pedidoId, numero, dto, referencia, actor));
  }

  @Get(':numero/referencia')
  @Roles(...ROLES_COMERCIAL, ...ROLES_DISENO)
  @ApiOperation({ summary: 'Enlace temporal a la imagen de referencia del cliente' })
  @ApiOkResponse({ type: EnlacePreviewPreparacionRespuesta })
  @RespuestasDeError(401, 403, 404)
  async referencia(@Param('pedidoId') pedidoId: string, @Param('numero', ParseIntPipe) numero: number) {
    return EnlacePreviewPreparacionRespuesta.desde(await this.banderolas.enlaceReferencia(pedidoId, numero));
  }
}
