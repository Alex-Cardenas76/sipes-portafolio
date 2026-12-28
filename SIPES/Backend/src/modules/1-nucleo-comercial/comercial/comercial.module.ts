import { Module } from '@nestjs/common';
import { AuditoriaModule } from '../../5-auditoria/auditoria/auditoria.module';
import { ComercialController } from './comercial.controller';
import { ConfirmacionController } from './confirmacion.controller';
import { ConfirmacionService } from './confirmacion.service';
import { CostosAjustesService } from './costos/costos-ajustes.service';
import { CostosController } from './costos/costos.controller';
import { CostosService } from './costos/costos.service';
import { ConfiguracionEmpresaController } from './configuracion-empresa.controller';
import { ConfiguracionEmpresaService } from './configuracion-empresa.service';
import { DocumentoConfirmacionService } from './documento-confirmacion.service';
import { DocumentoProformaService } from './documento-proforma.service';
import { PagoService } from './pago.service';
import { ProformaService } from './proforma.service';
import { ProformaStorageService } from './proforma-storage.service';

@Module({
  imports: [AuditoriaModule],
  controllers: [ComercialController, ConfirmacionController, CostosController, ConfiguracionEmpresaController],
  providers: [
    ProformaService,
    ConfirmacionService,
    CostosService,
    CostosAjustesService,
    PagoService,
    ProformaStorageService,
    ConfiguracionEmpresaService,
    DocumentoProformaService,
    DocumentoConfirmacionService,
  ],
  exports: [ProformaService, PagoService, ConfirmacionService, CostosService],
})
export class ComercialModule {}
