import { Module } from '@nestjs/common';
import { ParticipantesModule } from './participantes/participantes.module';
import { PrendasModule } from './prendas/prendas.module';
import { ExcepcionesModule } from './excepciones/excepciones.module';
import { PersonalizacionesModule } from './personalizaciones/personalizaciones.module';
import { GruposModule } from './grupos/grupos.module';
import { EnlaceClienteModule } from './enlace-cliente/enlace-cliente.module';
import { DocumentosFuenteModule } from './documentos-fuente/documentos-fuente.module';
import { ContenidoSnapshotsModule } from './contenido-snapshots/contenido-snapshots.module';

@Module({
  imports: [
    GruposModule,
    ParticipantesModule,
    PrendasModule,
    ExcepcionesModule,
    PersonalizacionesModule,
    EnlaceClienteModule,
    DocumentosFuenteModule,
    ContenidoSnapshotsModule,
  ],
  exports: [
    GruposModule,
    ParticipantesModule,
    PrendasModule,
    ExcepcionesModule,
    PersonalizacionesModule,
    EnlaceClienteModule,
    DocumentosFuenteModule,
    ContenidoSnapshotsModule,
  ],
})
export class OperacionPrendasModule {}
