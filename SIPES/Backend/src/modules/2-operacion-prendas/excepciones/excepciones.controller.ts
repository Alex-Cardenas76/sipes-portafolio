import { Body, Controller, Delete, Get, Param, Patch, Post, Request, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles, ROLES_GESTION_LISTA, ROLES_TODOS } from '../../../core/decorators/roles.decorator';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { CreateExcepcionDto } from './dto/create-excepcion.dto';
import { ActualizarExcepcionDto } from './dto/actualizar-excepcion.dto';
import { ExcepcionesService } from './excepciones.service';
import { ActorAutenticado } from '../../../core/decorators/actor.decorator';
import { ActorCambio } from '../../5-auditoria/auditoria/auditoria.service';
import { EliminacionExcepcionRespuesta, ExcepcionPrendaRespuesta } from './dto/excepcion.respuesta';

@ApiTags('Lista - Excepciones')
@ApiBearerAuth()
@Controller('api')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
export class ExcepcionesController {
  constructor(private readonly excepciones: ExcepcionesService) {}

  @Post('excepciones-prenda')
  @Roles(...ROLES_GESTION_LISTA)
  @ApiCreatedResponse({ type: ExcepcionPrendaRespuesta })
  async crear(@Body() dto: CreateExcepcionDto, @Request() req: { user: { id: string } }) {
    return ExcepcionPrendaRespuesta.desde(await this.excepciones.crear(dto, { usuarioId: req.user.id }));
  }

  @Patch('excepciones-prenda/:id')
  @Roles(...ROLES_GESTION_LISTA)
  @ApiOkResponse({ type: ExcepcionPrendaRespuesta })
  async actualizar(@Param('id') id: string, @Body() dto: ActualizarExcepcionDto, @ActorAutenticado() actor: ActorCambio) {
    return ExcepcionPrendaRespuesta.desde(await this.excepciones.actualizar(id, dto, actor));
  }

  @Delete('excepciones-prenda/:id')
  @Roles(...ROLES_GESTION_LISTA)
  @ApiOkResponse({ type: EliminacionExcepcionRespuesta })
  async eliminar(@Param('id') id: string, @ActorAutenticado() actor: ActorCambio) { return EliminacionExcepcionRespuesta.desde(await this.excepciones.eliminar(id, actor)); }

  @Get('pedidos/:pedidoId/excepciones/resumen')
  @Roles(...ROLES_TODOS)
  @ApiOkResponse({ type: [ExcepcionPrendaRespuesta] })
  async resumen(@Param('pedidoId') pedidoId: string) { return (await this.excepciones.resumenPorPedido(pedidoId)).map((fila) => ExcepcionPrendaRespuesta.desde(fila)); }
}
