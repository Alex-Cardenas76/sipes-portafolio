import { Module } from '@nestjs/common';
import { ContenidoSnapshotsService } from './contenido-snapshots.service';

@Module({ providers: [ContenidoSnapshotsService], exports: [ContenidoSnapshotsService] })
export class ContenidoSnapshotsModule {}
