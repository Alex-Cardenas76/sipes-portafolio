import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Roles, ROLES_GESTION_LISTA, ROLES_TODOS } from '../../../core/decorators/roles.decorator';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { CreateGrupoDto } from './dto/create-grupo.dto';
import { UpdateGrupoDto } from './dto/update-grupo.dto';
import { GruposService } from './grupos.service';
import { ActorAutenticado } from '../../../core/decorators/actor.decorator';
import { ActorCambio } from '../../5-auditoria/auditoria/auditoria.service';
import { EliminacionGrupoRespuesta, GrupoRespuesta } from './dto/grupo.respuesta';

@ApiTags('Lista - Grupos')
@ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('api')
export class GruposController {
  constructor(private readonly grupos: GruposService) {}

  @Post('pedidos/:pedidoId/grupos')
  @Roles(...ROLES_GESTION_LISTA)
  @ApiOperation({ summary: 'Crea un grupo con producto fijo dentro del pedido' })
  @ApiCreatedResponse({ type: GrupoRespuesta })
  async crear(@Param('pedidoId') pedidoId: string, @Body() dto: CreateGrupoDto, @ActorAutenticado() actor: ActorCambio) {
    return GrupoRespuesta.desde(await this.grupos.crear(pedidoId, dto, actor));
  }

  @Get('pedidos/:pedidoId/grupos')
  @Roles(...ROLES_TODOS)
  @ApiOkResponse({ type: [GrupoRespuesta] })
  async listar(@Param('pedidoId') pedidoId: string) {
    return (await this.grupos.listarPorPedido(pedidoId)).map((grupo) => GrupoRespuesta.desde(grupo));
  }

  @Get('grupos/:id')
  @Roles(...ROLES_TODOS)
  @ApiOkResponse({ type: GrupoRespuesta })
  async obtener(@Param('id') id: string) {
    return GrupoRespuesta.desde(await this.grupos.obtener(id));
  }

  @Patch('grupos/:id')
  @Roles(...ROLES_GESTION_LISTA)
  @ApiOperation({ summary: 'Actualiza el grupo; el tipo de producto no es modificable' })
  @ApiOkResponse({ type: GrupoRespuesta })
  async actualizar(@Param('id') id: string, @Body() dto: UpdateGrupoDto, @ActorAutenticado() actor: ActorCambio) {
    return GrupoRespuesta.desde(await this.grupos.actualizar(id, dto, actor));
  }

  @Delete('grupos/:id')
  @Roles(...ROLES_GESTION_LISTA)
  @ApiOkResponse({ type: EliminacionGrupoRespuesta })
  async eliminar(@Param('id') id: string, @ActorAutenticado() actor: ActorCambio) {
    return EliminacionGrupoRespuesta.desde(await this.grupos.eliminar(id, actor));
  }
}
