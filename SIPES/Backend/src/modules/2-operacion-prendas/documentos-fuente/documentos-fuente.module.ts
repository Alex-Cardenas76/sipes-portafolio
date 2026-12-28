import { Module } from '@nestjs/common';
import { DocumentosFuenteController } from './documentos-fuente.controller';
import { DocumentosFuenteService } from './documentos-fuente.service';
import { FuenteStorageService } from './fuente-storage.service';
import { AuditoriaModule } from '../../5-auditoria/auditoria/auditoria.module';

@Module({
  imports: [AuditoriaModule],
  controllers: [DocumentosFuenteController],
  providers: [DocumentosFuenteService, FuenteStorageService],
  exports: [DocumentosFuenteService],
})
export class DocumentosFuenteModule {}
