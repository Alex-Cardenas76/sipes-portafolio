import type { PedidoDetalle } from "../types/pedido";
import { EstadoPedidoBadge } from "@/components/ui/EstadoPedidoBadge/EstadoPedidoBadge";
import styles from "./pedidos.module.css";
import { AvanzarTopbar } from "./AvanzarTopbar";
import type { AvanceTopbar } from "../utils/avanceTopbar";

interface PedidoTopbarProps {
  pedido: PedidoDetalle;
  avance: AvanceTopbar | null;
  puedeAvanzar: boolean;
  seguimiento?: string | null;
}

export function PedidoTopbar({ pedido, avance, puedeAvanzar, seguimiento }: PedidoTopbarProps) {
  return (
    <div className={styles.pedidoTopbar}>
      <div className={styles.pedidoTopbarMain}>
        <span className={styles.pedidoTopbarCodigo}>{pedido.codigo}</span>
        <span className={styles.pedidoTopbarSep} aria-hidden="true" />
        {pedido.nombreProyecto && (
          <>
            <span className={styles.pedidoTopbarCliente}>{pedido.nombreProyecto}</span>
            <span className={styles.pedidoTopbarSep} aria-hidden="true" />
          </>
        )}
        <span className={styles.pedidoTopbarCliente}>{pedido.cliente.nombreFacturacion}</span>
      </div>
      <div className={styles.pedidoTopbarEstado}>
        {seguimiento && <span className={styles.pedidoTopbarCliente}>{seguimiento}</span>}
        <EstadoPedidoBadge estado={pedido.estado} />
        {avance && <AvanzarTopbar pedidoId={pedido.id} codigo={pedido.codigo} avance={avance} puedeAvanzar={puedeAvanzar} />}
      </div>
    </div>
  );
}
