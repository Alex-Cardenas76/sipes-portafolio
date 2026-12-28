import { Module } from '@nestjs/common';
import { DisenoController } from './diseno.controller';
import { DisenoService } from './diseno.service';
import { MockupStorageService } from './mockup-storage.service';
import { AuditoriaModule } from '../../5-auditoria/auditoria/auditoria.module';

@Module({
  imports: [AuditoriaModule],
  controllers: [DisenoController],
  providers: [DisenoService, MockupStorageService],
  exports: [DisenoService, MockupStorageService],
})
export class DisenoModule {}
