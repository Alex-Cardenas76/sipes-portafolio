import type { EstadoPedido } from "@/types/pedido";
import { ETIQUETA_ESTADO_PEDIDO } from "@/lib/pedidos/estados";
import styles from "./estadoPedidoBadge.module.css";

interface EstadoPedidoBadgeProps {
  estado: EstadoPedido;
  size?: "md" | "lg";
}

export function EstadoPedidoBadge({ estado, size = "md" }: EstadoPedidoBadgeProps) {
  const isLarge = size === "lg";
  return (
    <span
      className={`${styles.badge} ${isLarge ? styles.badgeLg : ""} ${styles[`estado_${estado}`]}`}
      role="status"
    >
      <span className={styles.statusDot} aria-hidden="true" />
      <span>{ETIQUETA_ESTADO_PEDIDO[estado]}</span>
    </span>
  );
}
