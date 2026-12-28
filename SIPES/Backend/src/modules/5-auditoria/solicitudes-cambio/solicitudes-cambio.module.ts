import { Module } from '@nestjs/common';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { SolicitudesCambioController } from './solicitudes-cambio.controller';
import { SolicitudesCambioService } from './solicitudes-cambio.service';

@Module({
  imports: [AuditoriaModule],
  controllers: [SolicitudesCambioController],
  providers: [SolicitudesCambioService],
  exports: [SolicitudesCambioService],
})
export class SolicitudesCambioModule {}
