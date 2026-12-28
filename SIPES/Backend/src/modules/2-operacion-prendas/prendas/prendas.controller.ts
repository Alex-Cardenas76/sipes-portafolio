import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Roles, ROLES_GESTION_LISTA, ROLES_TODOS } from '../../../core/decorators/roles.decorator';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { CargaMasivaDto } from './dto/carga-masiva.dto';
import { CreatePrendaDto } from './dto/create-prenda.dto';
import { UpdatePrendaDto } from './dto/update-prenda.dto';
import { PrendasService } from './prendas.service';
import { ActorAutenticado } from '../../../core/decorators/actor.decorator';
import { ActorCambio } from '../../5-auditoria/auditoria/auditoria.service';
import { CargaMasivaPrendasRespuesta, DiagnosticoCierreListaRespuesta, EliminacionPrendaRespuesta, PrendaDetalleRespuesta, ResumenProduccionRespuesta, ValoresEfectivosPrendaRespuesta } from './dto/prenda.respuesta';

@ApiTags('Lista - Prendas')
@ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('api')
export class PrendasController {
  constructor(private readonly prendas: PrendasService) {}

  @Post('prendas')
  @Roles(...ROLES_GESTION_LISTA)
  @ApiCreatedResponse({ type: PrendaDetalleRespuesta })
  async crear(@Body() dto: CreatePrendaDto, @ActorAutenticado() actor: ActorCambio) { return PrendaDetalleRespuesta.desde(await this.prendas.crear(dto, actor)); }

  @Get('prendas/:id')
  @Roles(...ROLES_TODOS)
  @ApiOkResponse({ type: PrendaDetalleRespuesta })
  async obtener(@Param('id') id: string) { return PrendaDetalleRespuesta.desde(await this.prendas.obtener(id)); }

  @Patch('prendas/:id')
  @Roles(...ROLES_GESTION_LISTA)
  @ApiOkResponse({ type: PrendaDetalleRespuesta })
  async actualizar(@Param('id') id: string, @Body() dto: UpdatePrendaDto, @ActorAutenticado() actor: ActorCambio) {
    return PrendaDetalleRespuesta.desde(await this.prendas.actualizar(id, dto, actor));
  }

  @Delete('prendas/:id')
  @Roles(...ROLES_GESTION_LISTA)
  @ApiOkResponse({ type: EliminacionPrendaRespuesta })
  async eliminar(@Param('id') id: string, @ActorAutenticado() actor: ActorCambio) { return EliminacionPrendaRespuesta.desde(await this.prendas.eliminar(id, actor)); }

  @Post('grupos/:grupoId/prendas/carga-masiva')
  @Roles(...ROLES_GESTION_LISTA)
  @ApiCreatedResponse({ type: CargaMasivaPrendasRespuesta })
  async cargar(@Param('grupoId') grupoId: string, @Body() dto: CargaMasivaDto, @ActorAutenticado() actor: ActorCambio) {
    return CargaMasivaPrendasRespuesta.desde(await this.prendas.cargaMasiva(grupoId, dto.filas, actor));
  }

  @Get('pedidos/:pedidoId/diagnostico-cierre-lista')
  @Roles(...ROLES_GESTION_LISTA)
  @ApiOkResponse({ type: DiagnosticoCierreListaRespuesta })
  async diagnostico(@Param('pedidoId') pedidoId: string) { return DiagnosticoCierreListaRespuesta.desde(await this.prendas.diagnosticoCierreLista(pedidoId)); }

  @Get('pedidos/:pedidoId/resumen-produccion')
  @Roles(...ROLES_TODOS)
  @ApiOkResponse({ type: ResumenProduccionRespuesta })
  async resumen(@Param('pedidoId') pedidoId: string) { return ResumenProduccionRespuesta.desde(await this.prendas.resumenProduccion(pedidoId)); }

  @Get('prendas/:id/valores-efectivos')
  @Roles(...ROLES_TODOS)
  @ApiOkResponse({ type: ValoresEfectivosPrendaRespuesta })
  async valores(@Param('id') id: string) { return ValoresEfectivosPrendaRespuesta.desde(await this.prendas.valoresEfectivos(id)); }
}
