import { Module } from '@nestjs/common';
import { ParticipantesController } from './participantes.controller';
import { ParticipantesService } from './participantes.service';
import { AuditoriaModule } from '../../5-auditoria/auditoria/auditoria.module';

@Module({
  imports: [AuditoriaModule],
  controllers: [ParticipantesController],
  providers: [ParticipantesService],
  exports: [ParticipantesService],
})
export class ParticipantesModule {}
