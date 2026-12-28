import { Module } from '@nestjs/common';
import { GruposController } from './grupos.controller';
import { GruposService } from './grupos.service';
import { AuditoriaModule } from '../../5-auditoria/auditoria/auditoria.module';

@Module({
  imports: [AuditoriaModule],
  controllers: [GruposController],
  providers: [GruposService],
  exports: [GruposService],
})
export class GruposModule {}
