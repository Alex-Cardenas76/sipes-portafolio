import { Body, Controller, Get, Param, ParseEnumPipe, Patch, Post, Query, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { RolUsuario, TipoBloque } from '@prisma/client';
import { BloqueService } from './bloque.service';
import { AcusarReciboDto } from './dto/acusar-recibo.dto';
import { CerrarBloqueDto } from './dto/cerrar-bloque.dto';
import { CompararVersionesDto } from './dto/comparar-versiones.dto';
import { ReabrirBloqueDto } from './dto/reabrir-bloque.dto';
import {
  AcusarReciboRespuesta,
  BloqueRespuesta,
  CierreBloqueRespuesta,
  ComparacionVersionesRespuesta,
  PendientesAcuseRespuesta,
} from './dto/bloque.respuesta';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { RespuestasDeError } from '../../../core/decorators/respuestas-error.decorator';
import { Roles, ROLES_ACUSE_DISENO, ROLES_COMERCIAL, ROLES_TODOS } from '../../../core/decorators/roles.decorator';

type SolicitudAutenticada = { user: { id: string; rol: RolUsuario } };

@ApiTags('Bloques de Pedido')
@Controller('api/pedidos')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@ApiBearerAuth()
export class BloqueController {
  constructor(private readonly bloqueService: BloqueService) {}

  @Get(':id/bloques')
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Estado de los tres bloques del pedido con sus últimas versiones y acuses' })
  @ApiParam({ name: 'id', description: 'ID del pedido' })
  @ApiOkResponse({ type: [BloqueRespuesta] })
  @RespuestasDeError(401, 404)
  async getBloques(@Param('id') id: string) {
    return (await this.bloqueService.getBloques(id)).map((bloque) => BloqueRespuesta.desde(bloque));
  }

  @Post(':id/bloques/:tipo/cerrar')
  @Roles(...ROLES_COMERCIAL)
  @ApiOperation({ summary: 'Cerrar Diseño o Lista y crear su snapshot de forma atómica' })
  @ApiParam({ name: 'tipo', enum: TipoBloque })
  @ApiCreatedResponse({ type: CierreBloqueRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async cerrarBloque(
    @Param('id') id: string,
    @Param('tipo', new ParseEnumPipe(TipoBloque)) tipo: TipoBloque,
    @Body() dto: CerrarBloqueDto,
    @Request() req: SolicitudAutenticada,
  ) {
    return CierreBloqueRespuesta.desde(await this.bloqueService.cerrarBloque(id, tipo, req.user, dto.motivo));
  }

  @Post(':id/bloques/:tipo/reabrir')
  @Roles(...ROLES_COMERCIAL)
  @ApiOperation({ summary: 'Reabrir Diseño o Lista con motivo escrito' })
  @ApiParam({ name: 'tipo', enum: TipoBloque })
  @ApiCreatedResponse({ type: [BloqueRespuesta] })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async reabrirBloque(
    @Param('id') id: string,
    @Param('tipo', new ParseEnumPipe(TipoBloque)) tipo: TipoBloque,
    @Body() dto: ReabrirBloqueDto,
    @Request() req: SolicitudAutenticada,
  ) {
    return (await this.bloqueService.reabrirBloque(id, tipo, dto, req.user)).map((bloque) => BloqueRespuesta.desde(bloque));
  }

  @Patch(':id/bloques/versiones/:versionId/acusar')
  @Roles(...ROLES_ACUSE_DISENO)
  @ApiOperation({ summary: 'Registrar el acuse de recibo de la versión vigente tras una reapertura' })
  @ApiOkResponse({ type: AcusarReciboRespuesta })
  @RespuestasDeError(400, 401, 403, 404)
  async acusarRecibo(
    @Param('id') id: string,
    @Param('versionId') versionId: string,
    @Body() dto: AcusarReciboDto,
    @Request() req: SolicitudAutenticada,
  ) {
    return AcusarReciboRespuesta.desde(await this.bloqueService.acusarReciboVersion(id, versionId, req.user, dto));
  }

  @Get(':id/bloques/versiones-pendientes-acuse')
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Versiones vigentes posteriores a una reapertura con áreas sin acusar' })
  @ApiOkResponse({ type: PendientesAcuseRespuesta })
  @RespuestasDeError(401, 404)
  async listarPendientesAcuse(@Param('id') id: string) {
    return PendientesAcuseRespuesta.desde(await this.bloqueService.listarVersionesPendientesAcuse(id));
  }

  @Get(':id/bloques/:tipo/comparar')
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Diferencias entre dos versiones de un bloque, calculadas bajo demanda' })
  @ApiParam({ name: 'tipo', enum: TipoBloque })
  @ApiOkResponse({ type: ComparacionVersionesRespuesta })
  @RespuestasDeError(400, 401, 404)
  compararVersiones(
    @Param('id') id: string,
    @Param('tipo', new ParseEnumPipe(TipoBloque)) tipo: TipoBloque,
    @Query() query: CompararVersionesDto,
  ) {
    return this.bloqueService.compararVersiones(id, tipo, query.desde, query.hasta);
  }
}
