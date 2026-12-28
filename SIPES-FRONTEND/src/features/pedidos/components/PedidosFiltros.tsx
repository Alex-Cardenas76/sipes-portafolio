"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { EstadoPedido } from "@/types/pedido";
import { CICLO_PEDIDO, ETIQUETA_ESTADO_PEDIDO } from "@/lib/pedidos/estados";
import styles from "./pedidos.module.css";

import { Select } from "@/components/ui/Select/Select";
const ESTADOS_DISPONIBLES: Array<{ label: string; value: EstadoPedido }> = [...CICLO_PEDIDO, "CANCELADO" as const].map(
  (value) => ({ label: ETIQUETA_ESTADO_PEDIDO[value], value }),
);

interface PedidosFiltrosProps {
  estadoActual?: string;
  deporteActual?: string;
  disenadorActual?: string;
  busquedaActual?: string;
  disenadores?: Array<{ id: string; nombre: string }>;
  deportes?: string[];
}

export function PedidosFiltros({ estadoActual, deporteActual, disenadorActual, busquedaActual, disenadores = [], deportes = [] }: PedidosFiltrosProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const handleEstadoChange = (nuevoEstado: string) => {
    const params = new URLSearchParams(searchParams.toString());

    if (nuevoEstado) {
      params.set("estado", nuevoEstado);
    } else {
      params.delete("estado");
    }

    const query = params.toString();
    router.push(`${pathname}${query ? `?${query}` : ""}`);
  };

  const actualizar = (nombre: string, valor: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (valor) params.set(nombre, valor);
    else params.delete(nombre);
    const query = params.toString();
    router.push(`${pathname}${query ? `?${query}` : ""}`);
  };

  return (
    <div className={styles.filtersBar}>
      <label className={styles.filterLabel} htmlFor="filtro-busqueda">
        <span>Buscar:</span>
        <input id="filtro-busqueda" className={styles.filterInput} value={busquedaActual ?? ""} onChange={(e) => actualizar("q", e.target.value)} placeholder="Código, proyecto o cliente" />
      </label>
      <label className={styles.filterLabel} htmlFor="filtro-estado">
        <span>Filtrar por estado:</span>
        <Select
          id="filtro-estado"
          className={styles.filterSelect}
          value={estadoActual ?? ""}
          onChange={handleEstadoChange}
        >
          <option value="">Todos los estados</option>
          {ESTADOS_DISPONIBLES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </Select>
      </label>
      <label className={styles.filterLabel} htmlFor="filtro-deporte">
        <span>Deporte:</span>
        <Select id="filtro-deporte" className={styles.filterSelect} value={deporteActual ?? ""} onChange={(valor) => actualizar("deporte", valor)}>
          <option value="">Todos</option>
          {deportes.map((deporte) => <option key={deporte} value={deporte}>{deporte}</option>)}
        </Select>
      </label>
      <label className={styles.filterLabel} htmlFor="filtro-disenador">
        <span>Diseñador:</span>
        <Select id="filtro-disenador" className={styles.filterSelect} value={disenadorActual ?? ""} onChange={(valor) => actualizar("disenadorId", valor)}>
          <option value="">Todos</option>
          {disenadores.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
        </Select>
      </label>
    </div>
  );
}
