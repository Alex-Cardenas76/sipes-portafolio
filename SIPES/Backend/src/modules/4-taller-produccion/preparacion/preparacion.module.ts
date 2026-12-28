import { Module } from '@nestjs/common';
import { AuditoriaModule } from '../../5-auditoria/auditoria/auditoria.module';
import { NotificacionesModule } from '../../5-auditoria/notificaciones/notificaciones.module';
import { TallerStorageService } from '../taller-storage.service';
import { BanderolasController } from '../banderolas/banderolas.controller';
import { BanderolasService } from '../banderolas/banderolas.service';
import { PreparacionController } from './preparacion.controller';
import { PreparacionService } from './preparacion.service';

@Module({
  imports: [AuditoriaModule, NotificacionesModule],
  controllers: [PreparacionController, BanderolasController],
  providers: [PreparacionService, BanderolasService, TallerStorageService],
  exports: [PreparacionService, BanderolasService, TallerStorageService],
})
export class PreparacionModule {}
