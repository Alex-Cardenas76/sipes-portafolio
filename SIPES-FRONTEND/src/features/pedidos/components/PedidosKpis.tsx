'use client';
import { Package, Truck, CheckCircle2 } from "lucide-react";
import { StatCard } from "@/components/ui/StatCard/StatCard";
import type { PedidoResumen } from "../types/pedido";
import type { EstadoPedido } from "@/types/pedido";
import styles from "./pedidos.module.css";

const inProgress: EstadoPedido[] = ["BORRADOR", "EN_CONFIGURACION", "EN_RECOLECCION", "EN_REVISION", "EN_DISENO", "COLA_PRODUCCION", "EN_PRODUCCION"];
const closed: EstadoPedido[] = ["LISTO_PARA_ENTREGA", "ENTREGADO"];

export function PedidosKpis({ pedidos }: { pedidos: PedidoResumen[] }) {
  const total = pedidos.length;
  const enCurso = pedidos.filter((p) => inProgress.includes(p.estado)).length;
  const completados = pedidos.filter((p) => closed.includes(p.estado)).length;

  return (
    <div className={styles.kpiGrid} role="list">
      <StatCard label="Pedidos" value={total} icon={Package} accent="slate" />
      <StatCard label="En curso" value={enCurso} icon={Truck} accent="sky" />
      <StatCard label="Completados" value={completados} icon={CheckCircle2} accent="green" />
    </div>
  );
}