import { Module } from '@nestjs/common';
import { AuditoriaModule } from '../../5-auditoria/auditoria/auditoria.module';
import { RegalosController } from './regalos.controller';
import { RegalosService } from './regalos.service';

@Module({
  imports: [AuditoriaModule],
  controllers: [RegalosController],
  providers: [RegalosService],
  exports: [RegalosService],
})
export class RegalosModule {}
