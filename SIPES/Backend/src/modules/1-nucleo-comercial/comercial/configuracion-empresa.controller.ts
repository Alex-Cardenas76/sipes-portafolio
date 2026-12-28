import { Body, Controller, Get, NotFoundException, Put, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActorAutenticado } from '../../../core/decorators/actor.decorator';
import { RespuestasDeError } from '../../../core/decorators/respuestas-error.decorator';
import { Roles, ROLES_ADMIN } from '../../../core/decorators/roles.decorator';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { ActorCambio } from '../../5-auditoria/auditoria/auditoria.service';
import { ConfiguracionEmpresaService } from './configuracion-empresa.service';
import { GuardarConfiguracionEmpresaDto } from './dto/configuracion-empresa.dto';
import { ConfiguracionEmpresaRespuesta } from './dto/documento-proforma.respuesta';

@ApiTags('Comercial')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(...ROLES_ADMIN)
@Controller('api/configuracion/empresa')
export class ConfiguracionEmpresaController {
  constructor(private readonly configuracion: ConfiguracionEmpresaService) {}

  @Get()
  @ApiOperation({ summary: 'Datos de la empresa que van en el documento de la proforma (cuenta, CCI, contacto, plazos, IGV)' })
  @ApiOkResponse({ type: ConfiguracionEmpresaRespuesta })
  @RespuestasDeError(401, 403, 404)
  async obtener() {
    const fila = await this.configuracion.obtener();
    if (!fila) throw new NotFoundException('Los datos de la empresa aún no se configuraron.');
    return ConfiguracionEmpresaRespuesta.desde(fila);
  }

  @Put()
  @ApiOperation({ summary: 'Crear o reemplazar los datos de la empresa; las proformas ya emitidas conservan los que tenían' })
  @ApiOkResponse({ type: ConfiguracionEmpresaRespuesta })
  @RespuestasDeError(400, 401, 403)
  async guardar(@Body() dto: GuardarConfiguracionEmpresaDto, @ActorAutenticado() actor: ActorCambio) {
    return ConfiguracionEmpresaRespuesta.desde(await this.configuracion.guardar(dto, actor.usuarioId));
  }
}
