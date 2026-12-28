import { Module } from '@nestjs/common';
import { CatalogoController } from './catalogo.controller';
import { CatalogoService } from './catalogo.service';
import { TarifaController } from './tarifa.controller';
import { TarifaService } from './tarifa.service';
import { TipoProductoController } from './tipo-producto.controller';

@Module({
  controllers: [CatalogoController, TarifaController, TipoProductoController],
  providers: [CatalogoService, TarifaService],
  exports: [CatalogoService, TarifaService],
})
export class CatalogoModule {}
