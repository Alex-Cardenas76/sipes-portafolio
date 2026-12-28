import { Module } from '@nestjs/common';
import { BloqueController } from './bloque.controller';
import { BloqueService } from './bloque.service';
import { MinimosListaService } from './minimos-lista.service';
import { ContenidoSnapshotsModule } from '../../2-operacion-prendas/contenido-snapshots/contenido-snapshots.module';
import { AuditoriaModule } from '../../5-auditoria/auditoria/auditoria.module';
import { ComercialModule } from '../comercial/comercial.module';
import { NotificacionesModule } from '../../5-auditoria/notificaciones/notificaciones.module';

@Module({
  imports: [AuditoriaModule, NotificacionesModule, ContenidoSnapshotsModule, ComercialModule],
  controllers: [BloqueController],
  providers: [BloqueService, MinimosListaService],
  exports: [BloqueService],
})
export class BloqueModule {}
