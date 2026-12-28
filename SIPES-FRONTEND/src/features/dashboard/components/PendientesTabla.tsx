import Link from "next/link";
import { EstadoPedidoBadge } from "@/components/ui/EstadoPedidoBadge/EstadoPedidoBadge";
import { esEstadoTerminal } from "@/lib/pedidos/estados";
import { enlacePedido, estaVencido, type PedidoOperativo, type Pendiente } from "../data/operativo";
import styles from "./dashboard.module.css";

interface Fila { pedido: PedidoOperativo; pendiente: Omit<Pendiente, "tipo"> & { tipo: string; href?: string } }

function Fecha({ pedido, hoy }: { pedido: PedidoOperativo; hoy: string }) {
  const vencido = estaVencido(pedido, hoy);
  const entregaHoy = pedido.fecha === hoy && !esEstadoTerminal(pedido.estado);
  return <span className={vencido ? styles.overdue : entregaHoy ? styles.dueToday : styles.dateCell}>
    {pedido.fecha ? <time dateTime={pedido.fecha}>{pedido.fecha.split("-").reverse().join("/")}</time> : "Sin fecha"}
    {vencido && <span> · Vencido</span>}
    {entregaHoy && <span> · Entrega hoy</span>}
  </span>;
}

function Accion({ pedido, pendiente }: Fila) {
  const enlace = pendiente.href ?? enlacePedido(pedido, pendiente.destino);
  return <Link className={styles.action} href={enlace}>{pendiente.accion}</Link>;
}

export function PendientesTabla({ filas, hoy, mostrarMotivo = true }: { filas: Fila[]; hoy: string; mostrarMotivo?: boolean }) {
  return <>
    <div className={styles.tableScroll} tabIndex={0} role="region" aria-label={mostrarMotivo ? "Tabla de pendientes" : "Tabla de pedidos"}>
      <table className={styles.table}>
        <caption className="srOnly">Pedidos ordenados por fecha de entrega</caption>
        <thead><tr><th scope="col">Código</th><th scope="col">Cliente</th><th scope="col">Fecha de entrega</th>{mostrarMotivo && <th scope="col">Motivo</th>}<th scope="col">Acción</th></tr></thead>
        <tbody>{filas.map(({ pedido, pendiente }) => <tr key={`${pedido.id}-${pendiente.tipo}`}>
          <th scope="row" className={styles.orderCode}>{pedido.codigo}</th>
          <td className={styles.clientCell}>{pedido.cliente}<div className={styles.cellBadge}><EstadoPedidoBadge estado={pedido.estado} /></div></td>
          <td><Fecha pedido={pedido} hoy={hoy} /></td>
          {mostrarMotivo && <td className={styles.reasonCell}>{pendiente.motivo}</td>}
          <td><Accion pedido={pedido} pendiente={pendiente} /></td>
        </tr>)}</tbody>
      </table>
    </div>
    <ul className={styles.orderCards} aria-label={mostrarMotivo ? "Pendientes" : "Pedidos"}>{filas.map(({ pedido, pendiente }) => <li key={`${pedido.id}-${pendiente.tipo}`}>
      <article className={styles.orderCard}>
        <div className={styles.orderCardHeader}><span className={styles.orderCode}>{pedido.codigo}</span><EstadoPedidoBadge estado={pedido.estado} /></div>
        <h3>{pedido.cliente}</h3>
        {mostrarMotivo && <p className={styles.mobileReason}>{pendiente.motivo}</p>}
        <p className={styles.mobileDate}>Entrega: <Fecha pedido={pedido} hoy={hoy} /></p>
        <Accion pedido={pedido} pendiente={pendiente} />
      </article>
    </li>)}</ul>
  </>;
}
