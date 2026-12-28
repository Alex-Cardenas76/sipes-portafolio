import { Module } from '@nestjs/common';
import { AuditoriaModule } from './auditoria/auditoria.module';
import { NotificacionesModule } from './notificaciones/notificaciones.module';
import { SolicitudesCambioModule } from './solicitudes-cambio/solicitudes-cambio.module';

@Module({
  imports: [AuditoriaModule, NotificacionesModule, SolicitudesCambioModule],
  exports: [AuditoriaModule, NotificacionesModule, SolicitudesCambioModule],
})
export class DominioAuditoriaModule {}
