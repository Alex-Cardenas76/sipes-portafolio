import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EnlaceClienteController } from './enlace-cliente.controller';
import { EnlaceClienteService } from './enlace-cliente.service';
import { DisenoModule } from '../../3-diseno/diseno/diseno.module';
import { BloqueModule } from '../../1-nucleo-comercial/bloques/bloque.module';
import { AuditoriaModule } from '../../5-auditoria/auditoria/auditoria.module';

@Module({
  imports: [ConfigModule, AuditoriaModule, DisenoModule, BloqueModule],
  controllers: [EnlaceClienteController],
  providers: [EnlaceClienteService],
  exports: [EnlaceClienteService],
})
export class EnlaceClienteModule {}
