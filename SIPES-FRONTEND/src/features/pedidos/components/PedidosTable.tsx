"use client";

import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUp } from "lucide-react";
import { formatDate } from "@/lib/format/date";
import { useTableState, type SortKey } from "@/lib/useTableState";
import { Pagination } from "@/components/ui/table/Pagination";
import { SortableTh } from "@/components/ui/table/SortableTh";
import shared from "@/components/ui/table/tableShared.module.css";
import type { PedidoResumen } from "../types/pedido";
import { EstadoPedidoBadge } from "@/components/ui/EstadoPedidoBadge/EstadoPedidoBadge";
import styles from "./pedidos.module.css";

import { Select } from "@/components/ui/Select/Select";
interface PedidosTableProps {
  pedidos: PedidoResumen[];
  error?: string | null;
}

/** Mismas columnas ordenables que el encabezado; en móvil el encabezado está oculto. */
const OPCIONES_ORDEN: Array<{ key: SortKey<PedidoResumen>; label: string }> = [
  { key: "codigo", label: "Código" },
  { key: "nombreProyecto", label: "Proyecto" },
  { key: "cliente.nombreFacturacion", label: "Cliente" },
  { key: "estado", label: "Estado" },
  { key: "fechaPedido", label: "Fecha del pedido" },
  { key: "fechaCompromiso", label: "Compromiso" },
];

export function PedidosTable({ pedidos, error }: PedidosTableProps) {
  const table = useTableState<PedidoResumen>(pedidos);
  const offset = (table.page - 1) * table.pageSize;

  return (
    <>
      {error && (
        <div className={shared.inlineWarning} role="alert">
          {error}
        </div>
      )}

      {pedidos.length === 0 ? (
        <section className={styles.emptyState}>
          <div className={styles.emptyIcon}>SP</div>
          <h2>Aún no hay pedidos</h2>
          <p>Cuando se registre el primero en el backend aparecerá aquí.</p>
        </section>
      ) : (
        <div className={styles.tablaContenedor}>
        <div className={styles.tableCard}>
          <div className={styles.ordenMovil}>
            <label htmlFor="orden-pedidos">Ordenar por</label>
            <div className={styles.ordenControles}>
              <Select
                id="orden-pedidos"
                className={styles.filterSelect}
                value={table.sortKey ?? ""}
                onChange={(valor) => table.setSort((valor || undefined) as SortKey<PedidoResumen> | undefined, table.sortDir)}
              >
                <option value="">Sin orden</option>
                {OPCIONES_ORDEN.map((opcion) => (
                  <option key={opcion.key} value={opcion.key}>{opcion.label}</option>
                ))}
              </Select>
              <button
                type="button"
                className={styles.ordenSentido}
                disabled={!table.sortKey}
                onClick={() => table.setSort(table.sortKey, table.sortDir === "asc" ? "desc" : "asc")}
                aria-label={table.sortDir === "asc" ? "Orden ascendente. Cambiar a descendente" : "Orden descendente. Cambiar a ascendente"}
                title={table.sortDir === "asc" ? "Ascendente" : "Descendente"}
              >
                {table.sortDir === "asc" ? <ArrowUp size={16} aria-hidden="true" /> : <ArrowDown size={16} aria-hidden="true" />}
              </button>
            </div>
          </div>
          <div className={styles.tableScroll}>
            <table className={styles.table}>
              <colgroup>
                <col className={styles.colIndex} />
                <col className={styles.wCodigo} />
                <col />
                <col className={styles.wCliente} />
                <col className={`${styles.colDeporte} ${styles.wDeporte}`} />
                <col className={`${styles.colDisenador} ${styles.wDisenador}`} />
                <col className={`${styles.colTerciaria} ${styles.wResponsable}`} />
                <col className={styles.wEstado} />
                <col className={styles.wFecha} />
                <col className={styles.wFecha} />
                <col className={styles.wAccion} />
              </colgroup>
              <thead>
                <tr>
                  <th className={styles.colIndex}>#</th>
                  <SortableTh<PedidoResumen>
                    label="Código"
                    sortKey="codigo"
                    activeKey={table.sortKey}
                    dir={table.sortDir}
                    onSort={table.toggleSort}
                  />
                  <SortableTh<PedidoResumen>
                    label="Proyecto"
                    sortKey="nombreProyecto"
                    activeKey={table.sortKey}
                    dir={table.sortDir}
                    onSort={table.toggleSort}
                  />
                  <SortableTh<PedidoResumen>
                    label="Cliente"
                    sortKey="cliente.nombreFacturacion"
                    activeKey={table.sortKey}
                    dir={table.sortDir}
                    onSort={table.toggleSort}
                  />
                  <th className={styles.colDeporte}>Deporte</th>
                  <th className={styles.colDisenador}>Diseñador</th>
                  <th className={styles.colTerciaria}>Responsable</th>
                  <SortableTh<PedidoResumen>
                    label="Estado"
                    sortKey="estado"
                    activeKey={table.sortKey}
                    dir={table.sortDir}
                    onSort={table.toggleSort}
                  />
                  <SortableTh<PedidoResumen>
                    label="Fecha pedido"
                    sortKey="fechaPedido"
                    activeKey={table.sortKey}
                    dir={table.sortDir}
                    onSort={table.toggleSort}
                  />
                  <SortableTh<PedidoResumen>
                    label="Compromiso"
                    sortKey="fechaCompromiso"
                    activeKey={table.sortKey}
                    dir={table.sortDir}
                    onSort={table.toggleSort}
                  />
                  <th>
                    <span className="srOnly">Acción</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {table.sortedRows.map((pedido, index) => (
                  <tr key={pedido.id}>
                    <td className={styles.colIndex}>{offset + index + 1}</td>
                    <td className={`${styles.code} ${styles.cCodigo}`} data-label="Código">{pedido.codigo}</td>
                    <td className={`${styles.cProyecto} ${styles.colProyecto}`} data-label="Proyecto">
                      <span className={styles.proyectoNombre}>{pedido.nombreProyecto ?? <span className={styles.vacio}>Sin proyecto</span>}</span>
                      {(pedido.deporte || pedido.disenador?.nombre) && (
                        <span className={styles.metaLinea}>
                          {pedido.deporte && <span className={styles.metaDep}><span className={styles.metaEtiqueta}>Deporte:</span> {pedido.deporte}</span>}
                          {pedido.disenador?.nombre && <span className={styles.metaDis}><span className={styles.metaEtiqueta}>Diseño:</span> {pedido.disenador.nombre}</span>}
                        </span>
                      )}
                      <span className={styles.metaResp}>Resp.: {pedido.responsableInterno.nombre}</span>
                    </td>
                    <td className={`${styles.cCliente} ${styles.colCliente}`} data-label="Cliente">{pedido.cliente.nombreFacturacion}</td>
                    <td className={`${styles.colDeporte} ${styles.cDeporte}`} data-label="Deporte">{pedido.deporte ?? <span className={styles.vacio}>—</span>}</td>
                    <td className={`${styles.colDisenador} ${styles.cDisenador}`} data-label="Diseñador">{pedido.disenador?.nombre ?? <span className={styles.vacio}>—</span>}</td>
                    <td className={`${styles.cResponsable} ${styles.colTerciaria}`} data-label="Responsable">
                      <span title={pedido.responsableInterno.email}>{pedido.responsableInterno.nombre}</span>
                    </td>
                    <td className={`${styles.cEstado} ${styles.nowrap}`} data-label="Estado">
                      <EstadoPedidoBadge estado={pedido.estado} />
                    </td>
                    <td className={`${styles.cFecha} ${styles.nowrap}`} data-label="Fecha del pedido">
                      <div suppressHydrationWarning>{formatDate(pedido.fechaPedido)}</div>
                    </td>
                    <td className={`${styles.cCompromiso} ${styles.nowrap}`} data-label="Compromiso">
                      <div suppressHydrationWarning>{formatDate(pedido.fechaCompromiso)}</div>
                    </td>
                    <td className={`${styles.actionCell} ${styles.cAccion}`}>
                      <Link className={styles.linkButton} href={`/pedidos/${pedido.id}`} aria-label={`Abrir pedido ${pedido.codigo}`} title="Abrir pedido">
                        <ArrowRight size={18} aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={table.page}
            totalPages={table.totalPages}
            totalRows={table.totalRows}
            firstRow={table.firstRow}
            lastRow={table.lastRow}
            onPage={table.setPage}
          />
        </div>
        </div>
      )}
    </>
  );
}
