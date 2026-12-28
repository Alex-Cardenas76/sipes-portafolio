import { Module } from '@nestjs/common';
import { PedidoController } from './pedido.controller';
import { PedidoService } from './pedido.service';
import { AuditoriaModule } from '../../5-auditoria/auditoria/auditoria.module';
import { NotificacionesModule } from '../../5-auditoria/notificaciones/notificaciones.module';

@Module({
  imports: [AuditoriaModule, NotificacionesModule],
  controllers: [PedidoController],
  providers: [PedidoService],
  exports: [PedidoService],
})
export class PedidoModule {}
