import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { CatalogoService } from './catalogo.service';
import { TipoProductoRespuesta } from './dto/catalogo.respuesta';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { Roles, ROLES_TODOS } from '../../../core/decorators/roles.decorator';
import { RespuestasDeError } from '../../../core/decorators/respuestas-error.decorator';

@ApiTags('Catalogos')
@Controller('api/tipos-producto')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@ApiBearerAuth()
export class TipoProductoController {
  constructor(private readonly catalogoService: CatalogoService) {}

  @Get()
  @Roles(...ROLES_TODOS)
  @ApiOperation({ summary: 'Tipos de producto activos (alias de GET /api/catalogos/tipos-producto)' })
  @ApiOkResponse({ type: [TipoProductoRespuesta] })
  @RespuestasDeError(401)
  async list() {
    return (await this.catalogoService.listTiposProducto()).map((producto) => TipoProductoRespuesta.desde(producto));
  }
}
