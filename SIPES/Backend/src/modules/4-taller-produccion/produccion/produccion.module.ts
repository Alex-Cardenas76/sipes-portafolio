import { Module } from '@nestjs/common';
import { NotificacionesModule } from '../../5-auditoria/notificaciones/notificaciones.module';
import { PedidoModule } from '../../1-nucleo-comercial/pedidos/pedido.module';
import { AuditoriaModule } from '../../5-auditoria/auditoria/auditoria.module';
import { ProduccionController } from './produccion.controller';
import { ProduccionService } from './produccion.service';

@Module({
  imports: [AuditoriaModule, PedidoModule, NotificacionesModule],
  controllers: [ProduccionController],
  providers: [ProduccionService],
  exports: [ProduccionService],
})
export class ProduccionModule {}
