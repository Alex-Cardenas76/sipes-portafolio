import { Module } from '@nestjs/common';
import { AuditoriaModule } from '../../5-auditoria/auditoria/auditoria.module';
import { EntregaController } from './entrega.controller';
import { EntregaRegaloService } from './entrega-regalo.service';
import { EntregaService } from './entrega.service';

@Module({
  imports: [AuditoriaModule],
  controllers: [EntregaController],
  providers: [EntregaService, EntregaRegaloService],
  exports: [EntregaService, EntregaRegaloService],
})
export class EntregaModule {}
