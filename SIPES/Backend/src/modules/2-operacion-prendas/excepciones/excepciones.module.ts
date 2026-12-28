import { Module } from '@nestjs/common';
import { ExcepcionesController } from './excepciones.controller';
import { ExcepcionesService } from './excepciones.service';
import { AuditoriaModule } from '../../5-auditoria/auditoria/auditoria.module';

@Module({
  imports: [AuditoriaModule],
  controllers: [ExcepcionesController],
  providers: [ExcepcionesService],
  exports: [ExcepcionesService],
})
export class ExcepcionesModule {}
