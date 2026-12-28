import { Module } from '@nestjs/common';
import { PersonalizacionesController } from './personalizaciones.controller';
import { PersonalizacionesService } from './personalizaciones.service';
import { AuditoriaModule } from '../../5-auditoria/auditoria/auditoria.module';

@Module({
  imports: [AuditoriaModule],
  controllers: [PersonalizacionesController],
  providers: [PersonalizacionesService],
  exports: [PersonalizacionesService],
})
export class PersonalizacionesModule {}
