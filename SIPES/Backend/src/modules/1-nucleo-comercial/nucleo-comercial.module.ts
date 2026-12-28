import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { ClienteModule } from './clientes/cliente.module';
import { PedidoModule } from './pedidos/pedido.module';
import { CatalogoModule } from './catalogos/catalogo.module';
import { BloqueModule } from './bloques/bloque.module';
import { ComercialModule } from './comercial/comercial.module';
import { EntregaModule } from './entrega/entrega.module';
import { RegalosModule } from './regalos/regalos.module';

@Module({
  imports: [
    AuthModule,
    ClienteModule,
    PedidoModule,
    CatalogoModule,
    BloqueModule,
    ComercialModule,
    EntregaModule,
    RegalosModule,
  ],
  exports: [
    AuthModule,
    ClienteModule,
    PedidoModule,
    CatalogoModule,
    BloqueModule,
    ComercialModule,
    EntregaModule,
    RegalosModule,
  ],
})
export class NucleoComercialModule {}