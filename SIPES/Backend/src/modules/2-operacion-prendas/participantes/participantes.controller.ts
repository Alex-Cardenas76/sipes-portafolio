import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Roles, ROLES_GESTION_LISTA, ROLES_TODOS } from '../../../core/decorators/roles.decorator';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { CreateParticipanteDto } from './dto/create-participante.dto';
import { UpdateParticipanteDto } from './dto/update-participante.dto';
import { ParticipantesService } from './participantes.service';
import { ActorAutenticado } from '../../../core/decorators/actor.decorator';
import { ActorCambio } from '../../5-auditoria/auditoria/auditoria.service';
import { EliminacionParticipanteRespuesta, ParticipanteDetalleRespuesta, ParticipanteRespuesta } from './dto/participante.respuesta';

@ApiTags('Lista - Participantes')
@ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('api')
export class ParticipantesController {
  constructor(private readonly participantes: ParticipantesService) {}

  @Post('grupos/:grupoId/participantes')
  @Roles(...ROLES_GESTION_LISTA)
  @ApiCreatedResponse({ type: ParticipanteRespuesta })
  async crear(@Param('grupoId') grupoId: string, @Body() dto: CreateParticipanteDto, @ActorAutenticado() actor: ActorCambio) {
    return ParticipanteRespuesta.desde(await this.participantes.crearEnGrupo(grupoId, dto, actor));
  }

  @Get('grupos/:grupoId/participantes')
  @Roles(...ROLES_TODOS)
  @ApiOkResponse({ type: [ParticipanteDetalleRespuesta] })
  async listar(@Param('grupoId') grupoId: string) {
    return (await this.participantes.listarPorGrupo(grupoId)).map((fila) => ParticipanteDetalleRespuesta.desde(fila));
  }

  @Get('participantes/:id')
  @Roles(...ROLES_TODOS)
  @ApiOkResponse({ type: ParticipanteDetalleRespuesta })
  async obtener(@Param('id') id: string) {
    return ParticipanteDetalleRespuesta.desde(await this.participantes.obtener(id));
  }

  @Patch('participantes/:id')
  @Roles(...ROLES_GESTION_LISTA)
  @ApiOkResponse({ type: ParticipanteRespuesta })
  async actualizar(@Param('id') id: string, @Body() dto: UpdateParticipanteDto, @ActorAutenticado() actor: ActorCambio) {
    return ParticipanteRespuesta.desde(await this.participantes.actualizar(id, dto, actor));
  }

  @Delete('participantes/:id')
  @Roles(...ROLES_GESTION_LISTA)
  @ApiOkResponse({ type: EliminacionParticipanteRespuesta })
  @ApiOperation({ summary: 'Elimina participante y prendas mientras Lista esté abierta' })
  async eliminar(@Param('id') id: string, @ActorAutenticado() actor: ActorCambio) {
    return EliminacionParticipanteRespuesta.desde(await this.participantes.eliminar(id, actor));
  }
}
