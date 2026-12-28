"use client";

import { useState, useTransition } from "react";
import { useTableState } from "@/lib/useTableState";
import { Pagination } from "@/components/ui/table/Pagination";
import { SortableTh } from "@/components/ui/table/SortableTh";
import { formatDateNumeric } from "@/lib/format/date";
import type { TarifaCatalogo, TipoProductoCatalogo, TallaCatalogo, AtributoCatalogo } from "@/lib/catalogos/types";
import { ETIQUETA_TIPO_TARIFA } from "@/lib/catalogos/types";
import { actionCerrarTarifa } from "../actions/tarifas.actions";
import { ModalTarifaForm } from "./ModalTarifaForm";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";
import { Pencil, Trash2 } from "lucide-react";
import styles from "./catalogos.module.css";

interface TarifasViewProps {
  tarifas: TarifaCatalogo[];
  productos: TipoProductoCatalogo[];
  tallas: TallaCatalogo[];
  atributos: AtributoCatalogo[];
  puedeEditar?: boolean;
}

function getEstado(t: TarifaCatalogo) {
  if (!t.activo) return { label: "Inactiva", className: styles.tarifaEstadoInactiva };
  const hoy = new Date(), desde = new Date(t.vigenteDesde), hasta = t.vigenteHasta ? new Date(t.vigenteHasta) : null;
  if (hasta && hasta < hoy) return { label: "Vencida", className: styles.tarifaEstadoVencida };
  if (desde > hoy) return { label: "Futura", className: styles.tarifaEstadoFutura };
  return { label: "Vigente", className: styles.tarifaEstadoVigente };
}

export function TarifasView({ tarifas, productos, tallas, atributos, puedeEditar = true }: TarifasViewProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<TarifaCatalogo | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const table = useTableState<TarifaCatalogo>(tarifas);

  const abrirModal = (tarifa: TarifaCatalogo | null) => {
    setEditing(tarifa);
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const [tarifaAEliminar, setTarifaAEliminar] = useState<TarifaCatalogo | null>(null);

  const handleConfirmEliminar = () => {
    if (!tarifaAEliminar) return;
    const { id: tarifaId } = tarifaAEliminar;

    setErrorMsg(null);
    setDeletingId(tarifaId);
    startTransition(async () => {
      const res = await actionCerrarTarifa(tarifaId);
      setDeletingId(null);
      setTarifaAEliminar(null);
      if (!res.ok) {
        setErrorMsg(res.error || "No se pudo eliminar la tarifa.");
      }
    });
  };

  return (
    <section className={styles.tarifasSection}>
      <div className={styles.tarifasHeader}>
        <div>
          <h3 className={styles.standardsTitle}>Catálogo de Tarifas Comerciales</h3>
          <p className={styles.standardsDesc}>
            Costos de impresión y confección, precios de venta y recargos oficiales para cotización automática en proformas
          </p>
        </div>
        <div className={styles.tarifasHeaderActions}>
          {puedeEditar && <button type="button" className={styles.tarifaNuevaButton} onClick={() => abrirModal(null)}>
            + Nueva tarifa
          </button>}
        </div>
      </div>

      {errorMsg && (
        <div className={styles.tarifaErrorBanner} role="alert">
          {errorMsg}
        </div>
      )}

      <div className={styles.tableCard}>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <SortableTh<TarifaCatalogo> label="Tipo" sortKey="tipo" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                <SortableTh<TarifaCatalogo> label="Concepto" sortKey="concepto" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                <SortableTh<TarifaCatalogo> label="Valor (S/)" sortKey="valor" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} align="right" />
                <SortableTh<TarifaCatalogo> label="Vigencia desde" sortKey="vigenteDesde" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                <th>Vigencia hasta</th>
                <th>Estado</th>
                <th>Nota</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {tarifas.length === 0 ? (
                <tr>
                  <td colSpan={8} className={styles.tarifaEmptyCell}>
                    Todavía no hay tarifas registradas. Creá la primera para habilitar la
                    cotización automática.
                  </td>
                </tr>
              ) : (
                table.sortedRows.map((t) => {
                  const estado = getEstado(t);
                  return (
                    <tr key={t.id}>
                      <td>
                        <span className={styles.tarifaTipoChip}>
                          {ETIQUETA_TIPO_TARIFA[t.tipo]}
                        </span>
                      </td>
                      <td>
                        <span className={styles.tarifaConcepto}>{t.concepto}</span>
                      </td>
                      <td className={styles.tarifaValor}>
                        {t.valor}
                      </td>
                      <td suppressHydrationWarning>{formatDateNumeric(t.vigenteDesde)}</td>
                      <td suppressHydrationWarning>{formatDateNumeric(t.vigenteHasta)}</td>
                      <td>
                        <span className={estado.className}>{estado.label}</span>
                      </td>
                      <td className={styles.tarifaNota}>{t.nota || "—"}</td>
                      <td>
                        {puedeEditar && <div className={styles.tarifaActions}>
                          <button
                            type="button"
                            className={styles.tarifaEditButton}
                            onClick={() => abrirModal(t)}
                            title="Editar tarifa"
                            aria-label="Editar tarifa"
                            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "5px 7px" }}
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            className={styles.tarifaDeleteButton}
                            onClick={() => setTarifaAEliminar(t)}
                            disabled={deletingId === t.id}
                            title="Cerrar tarifa"
                            aria-label="Cerrar tarifa"
                            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "5px 7px" }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>}
                      </td>
                    </tr>
                  );
                })
              )}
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

      {puedeEditar && isModalOpen && (
        <ModalTarifaForm
          key={editing?.id ?? "nueva"} isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)} initial={editing}
          productos={productos} tallas={tallas} atributos={atributos}
        />
      )}

      {puedeEditar && <ModalConfirmacion
        isOpen={Boolean(tarifaAEliminar)} onClose={() => setTarifaAEliminar(null)}
        onConfirm={handleConfirmEliminar} title="Cerrar tarifa" confirmText="Cerrar tarifa"
        variant="danger" isPending={Boolean(deletingId)}
        description={tarifaAEliminar ? `¿Cerrar la tarifa ${tarifaAEliminar.concepto}? El historial se conservará.` : ""}
      />}
    </section>
  );
}
