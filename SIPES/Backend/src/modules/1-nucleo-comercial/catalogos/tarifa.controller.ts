import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { TipoTarifa } from '@prisma/client';
import { TarifaService } from './tarifa.service';
import { CreateTarifaDto, UpdateTarifaDto } from './dto/tarifa.dto';
import { TarifaRespuesta } from './dto/catalogo.respuesta';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { Roles, ROLES_ADMIN, ROLES_COMERCIAL } from '../../../core/decorators/roles.decorator';
import { RespuestasDeError } from '../../../core/decorators/respuestas-error.decorator';

@ApiTags('Catalogos / Tarifas')
@Controller('api/catalogos/tarifas')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@ApiBearerAuth()
export class TarifaController {
  constructor(private readonly tarifaService: TarifaService) {}

  @Post()
  @Roles(...ROLES_ADMIN)
  @ApiOperation({ summary: 'Crear tarifa; cierra la tarifa vigente del mismo concepto' })
  @ApiCreatedResponse({ type: TarifaRespuesta })
  @RespuestasDeError(400, 401, 403)
  async create(@Body() dto: CreateTarifaDto) {
    return TarifaRespuesta.desde(await this.tarifaService.create(dto));
  }

  @Get()
  @Roles(...ROLES_COMERCIAL)
  @ApiOperation({ summary: 'Historial de tarifas' })
  @ApiQuery({ name: 'tipo', required: false, enum: TipoTarifa })
  @ApiOkResponse({ type: [TarifaRespuesta] })
  @RespuestasDeError(401, 403)
  async findAll(@Query('tipo') tipo?: TipoTarifa) {
    return (await this.tarifaService.findAll(tipo)).map((tarifa) => TarifaRespuesta.desde(tarifa));
  }

  @Get('vigentes')
  @Roles(...ROLES_COMERCIAL)
  @ApiOperation({ summary: 'Tarifas vigentes a la fecha actual' })
  @ApiQuery({ name: 'tipo', required: false, enum: TipoTarifa })
  @ApiOkResponse({ type: [TarifaRespuesta] })
  @RespuestasDeError(401, 403)
  async findVigentes(@Query('tipo') tipo?: TipoTarifa) {
    return (await this.tarifaService.findVigentes(tipo)).map((tarifa) => TarifaRespuesta.desde(tarifa));
  }

  @Get(':id')
  @Roles(...ROLES_COMERCIAL)
  @ApiOperation({ summary: 'Detalle de una tarifa' })
  @ApiOkResponse({ type: TarifaRespuesta })
  @RespuestasDeError(401, 403, 404)
  async findOne(@Param('id') id: string) {
    return TarifaRespuesta.desde(await this.tarifaService.findOne(id));
  }

  @Patch(':id')
  @Roles(...ROLES_ADMIN)
  @ApiOperation({ summary: 'Cerrar vigencia, desactivar o anotar una tarifa; el valor no se edita' })
  @ApiOkResponse({ type: TarifaRespuesta })
  @RespuestasDeError(400, 401, 403, 404)
  async update(@Param('id') id: string, @Body() dto: UpdateTarifaDto) {
    return TarifaRespuesta.desde(await this.tarifaService.update(id, dto));
  }
}
