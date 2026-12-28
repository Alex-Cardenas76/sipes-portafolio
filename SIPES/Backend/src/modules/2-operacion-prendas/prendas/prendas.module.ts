import { Module } from '@nestjs/common';
import { PrendasController } from './prendas.controller';
import { PrendasService } from './prendas.service';
import { AuditoriaModule } from '../../5-auditoria/auditoria/auditoria.module';

@Module({
  imports: [AuditoriaModule],
  controllers: [PrendasController],
  providers: [PrendasService],
  exports: [PrendasService],
})
export class PrendasModule {}
