import { Body, Controller, Delete, Param, Patch, Post, Request, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles, ROLES_GESTION_LISTA } from '../../../core/decorators/roles.decorator';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { CreatePersonalizacionDto } from './dto/create-personalizacion.dto';
import { ActualizarPersonalizacionDto } from './dto/actualizar-personalizacion.dto';
import { AplicarPersonalizacionGrupoDto } from './dto/aplicar-personalizacion-grupo.dto';
import { PersonalizacionesService } from './personalizaciones.service';
import { ActorAutenticado } from '../../../core/decorators/actor.decorator';
import { ActorCambio } from '../../5-auditoria/auditoria/auditoria.service';
import { AplicacionPersonalizacionGrupoRespuesta, EliminacionPersonalizacionRespuesta, PersonalizacionRespuesta } from './dto/personalizacion.respuesta';

@ApiTags('Lista - Personalizaciones')
@ApiBearerAuth()
@Controller('api')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(...ROLES_GESTION_LISTA)
export class PersonalizacionesController {
  constructor(private readonly personalizaciones: PersonalizacionesService) {}

  @Post('personalizaciones')
  @ApiCreatedResponse({ type: PersonalizacionRespuesta })
  async crear(@Body() dto: CreatePersonalizacionDto, @Request() req: { user: { id: string } }) {
    return PersonalizacionRespuesta.desde(await this.personalizaciones.crear(dto, { usuarioId: req.user.id }));
  }

  @Post('grupos/:grupoId/personalizaciones')
  @ApiCreatedResponse({ type: AplicacionPersonalizacionGrupoRespuesta })
  async aplicarAGrupo(@Param('grupoId') grupoId: string, @Body() dto: AplicarPersonalizacionGrupoDto, @ActorAutenticado() actor: ActorCambio) {
    return AplicacionPersonalizacionGrupoRespuesta.desde(await this.personalizaciones.aplicarAGrupo(grupoId, dto, actor));
  }

  @Patch('personalizaciones/:id')
  @ApiOkResponse({ type: PersonalizacionRespuesta })
  async actualizar(@Param('id') id: string, @Body() dto: ActualizarPersonalizacionDto, @ActorAutenticado() actor: ActorCambio) {
    return PersonalizacionRespuesta.desde(await this.personalizaciones.actualizar(id, dto, actor));
  }

  @Delete('personalizaciones/:id')
  @ApiOkResponse({ type: EliminacionPersonalizacionRespuesta })
  async eliminar(@Param('id') id: string, @ActorAutenticado() actor: ActorCambio) { return EliminacionPersonalizacionRespuesta.desde(await this.personalizaciones.eliminar(id, actor)); }
}
