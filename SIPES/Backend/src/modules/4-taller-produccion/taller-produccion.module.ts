import { Module } from '@nestjs/common';
import { NestingModule } from './nesting/nesting.module';
import { PreparacionModule } from './preparacion/preparacion.module';
import { ProduccionModule } from './produccion/produccion.module';

@Module({
  imports: [PreparacionModule, ProduccionModule, NestingModule],
  exports: [PreparacionModule, ProduccionModule, NestingModule],
})
export class TallerProduccionModule {}
