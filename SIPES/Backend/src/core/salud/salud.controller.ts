import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProperty, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { SaludService } from './salud.service';

export class SaludRespuesta {
  @ApiProperty({ enum: ['ok', 'error'], example: 'ok' })
  estado: 'ok' | 'error';
}

@ApiTags('Salud')
@Controller('api/salud')
@SkipThrottle()
export class SaludController {
  constructor(private readonly salud: SaludService) {}

  @Get()
  @ApiOperation({ summary: 'Estado del servicio para el orquestador: la API responde y la base de datos contesta (público)' })
  @ApiOkResponse({ type: SaludRespuesta })
  @ApiServiceUnavailableResponse({ type: SaludRespuesta, description: 'La base de datos no contestó a tiempo' })
  async comprobar(): Promise<SaludRespuesta> {
    if (!(await this.salud.baseDeDatosResponde())) throw new ServiceUnavailableException({ estado: 'error' });
    return { estado: 'ok' };
  }
}
