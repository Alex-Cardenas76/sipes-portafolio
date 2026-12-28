"use client";

import { Fragment, useState } from "react";
import { actionMantenerItemCostos } from "../actions/costos.actions";
import type { Costos, ItemCostos } from "../api/costos.api";
import { useAccionComercial } from "../hooks/useAccionComercial";
import { ETIQUETA_TIPO_COSTO, tienePrecioAcordado } from "../utils/costos";
import { EditorItemCostos, type ModoEditor } from "./EditorItemCostos";
import styles from "./comercial.module.css";

interface CostosItemsTablaProps {
  pedidoId: string;
  costos: Costos;
  editable: boolean;
}

interface EdicionActiva {
  itemId: string;
  modo: ModoEditor;
}

export function CostosItemsTabla({ pedidoId, costos, editable }: CostosItemsTablaProps) {
  const { error, pendiente, ejecutar } = useAccionComercial();
  const [edicion, setEdicion] = useState<EdicionActiva | null>(null);

  function puedeQuitar(item: ItemCostos) {
    return item.origen === "AJUSTE" || tienePrecioAcordado(item);
  }

  return (
    <>
      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
      <div className={styles.tableWrap}>
        <table className={`${styles.table} ${styles.tablaApilable}`}>
          <thead>
            <tr>
              <th>Concepto</th>
              <th>Cantidad</th>
              <th>Precio calculado</th>
              <th>Precio cobrado</th>
              <th>Subtotal</th>
              <th>Último cambio</th>
              {editable && <th />}
            </tr>
          </thead>
          <tbody>
            {costos.items.map((item) => (
              <Fragment key={item.id}>
                <tr className={item.pendienteRevision ? styles.filaPendiente : undefined}>
                  <td data-label="Concepto">
                    <strong>{item.descripcion}</strong>
                    <div className={styles.etiquetasItem}>
                      <span className={styles.itemBadge}>{ETIQUETA_TIPO_COSTO[item.tipo]}</span>
                      {item.origen === "AJUSTE" && <span className={styles.badge}>Ajuste de Recepción</span>}
                      {item.pendienteRevision && <span className={styles.badgeAlerta}>Pendiente de revisar</span>}
                    </div>
                  </td>
                  <td data-label="Cantidad">{item.cantidad}</td>
                  <td data-label="Precio calculado">{item.precioCalculado === null ? "—" : `S/ ${item.precioCalculado}`}</td>
                  <td data-label="Precio cobrado">
                    S/ {item.precioUnitario}
                    {item.precioAnterior && <div className={styles.hint}>Antes: S/ {item.precioAnterior}</div>}
                  </td>
                  <td data-label="Subtotal">
                    <strong>S/ {item.subtotal}</strong>
                  </td>
                  <td data-label="Último cambio">
                    {item.modificadoPorNombre ? (
                      <>
                        {item.modificadoPorNombre}
                        {item.motivo && <div className={styles.hint}>{item.motivo}</div>}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  {editable && (
                    <td>
                      <div className={styles.actions}>
                        {item.pendienteRevision && (
                          <button
                            type="button"
                            className={styles.buttonSecondary}
                            disabled={pendiente}
                            onClick={() => ejecutar(() => actionMantenerItemCostos(pedidoId, costos.id, item.id))}
                          >
                            Mantener
                          </button>
                        )}
                        <button
                          type="button"
                          className={styles.buttonSecondary}
                          disabled={pendiente}
                          onClick={() => setEdicion({ itemId: item.id, modo: "editar" })}
                        >
                          Editar
                        </button>
                        {puedeQuitar(item) && (
                          <button
                            type="button"
                            className={styles.dangerButton}
                            disabled={pendiente}
                            onClick={() => setEdicion({ itemId: item.id, modo: "quitar" })}
                          >
                            {item.origen === "AJUSTE" ? "Quitar" : "Quitar precio acordado"}
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
                {edicion?.itemId === item.id && (
                  <tr>
                    <td colSpan={7}>
                      <EditorItemCostos
                        pedidoId={pedidoId}
                        costos={costos}
                        item={item}
                        modo={edicion.modo}
                        onCerrar={() => setEdicion(null)}
                      />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
