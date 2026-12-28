"use client";

import { useState, type FormEvent } from "react";
import { actionEditarItemCostos, actionQuitarItemCostos } from "../actions/costos.actions";
import type { Costos, ItemCostos } from "../api/costos.api";
import { useAccionComercial } from "../hooks/useAccionComercial";
import { dineroANumero } from "../utils/dinero";
import styles from "./comercial.module.css";

export type ModoEditor = "editar" | "quitar";

interface EditorItemCostosProps {
  pedidoId: string;
  costos: Costos;
  item: ItemCostos;
  modo: ModoEditor;
  onCerrar: () => void;
}

export function EditorItemCostos({ pedidoId, costos, item, modo, onCerrar }: EditorItemCostosProps) {
  const { error, pendiente, ejecutar, mostrarError } = useAccionComercial();
  const esAjuste = item.origen === "AJUSTE";
  const [descripcion, setDescripcion] = useState(item.descripcion);
  const [cantidad, setCantidad] = useState(String(item.cantidad));
  const [precio, setPrecio] = useState(item.precioUnitario.replace("-", ""));
  const [motivo, setMotivo] = useState(item.motivo ?? "");

  function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (modo === "quitar") {
      if (!motivo.trim()) return mostrarError("Indica el motivo.");
      ejecutar(() => actionQuitarItemCostos(pedidoId, costos.id, item.id, { motivo: motivo.trim() }), onCerrar);
      return;
    }
    const importe = dineroANumero(precio);
    if (importe === null || importe < 0) return mostrarError("Indica un precio válido, con hasta dos decimales.");
    const unidades = Number(cantidad);
    if (esAjuste && (!Number.isInteger(unidades) || unidades < 1)) return mostrarError("La cantidad debe ser un entero desde 1.");
    const cambiaPrecio = item.precioCalculado === null || dineroANumero(item.precioCalculado) !== importe;
    if (cambiaPrecio && !motivo.trim()) return mostrarError("Indica el motivo del precio acordado.");
    ejecutar(
      () =>
        actionEditarItemCostos(pedidoId, costos.id, item.id, {
          precioUnitario: importe,
          ...(motivo.trim() ? { motivo: motivo.trim() } : {}),
          ...(esAjuste ? { descripcion: descripcion.trim(), cantidad: unidades } : {}),
        }),
      onCerrar,
    );
  }

  return (
    <form className={styles.form} onSubmit={guardar}>
      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
      {modo === "editar" && (
        <div className={styles.formGrid}>
          {esAjuste && (
            <>
              <div className={styles.field}>
                <label htmlFor={`item-descripcion-${item.id}`}>Descripción</label>
                <input
                  id={`item-descripcion-${item.id}`}
                  className={styles.input}
                  maxLength={200}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor={`item-cantidad-${item.id}`}>Cantidad</label>
                <input
                  id={`item-cantidad-${item.id}`}
                  className={styles.input}
                  inputMode="numeric"
                  value={cantidad}
                  onChange={(e) => setCantidad(e.target.value)}
                />
              </div>
            </>
          )}
          <div className={styles.field}>
            <label htmlFor={`item-precio-${item.id}`}>Precio unitario (S/)</label>
            <input
              id={`item-precio-${item.id}`}
              className={styles.input}
              inputMode="decimal"
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
            />
          </div>
        </div>
      )}
      <div className={styles.field}>
        <label htmlFor={`item-motivo-${item.id}`}>{modo === "quitar" ? "Motivo para quitar" : "Motivo del cambio"}</label>
        <input
          id={`item-motivo-${item.id}`}
          className={styles.input}
          maxLength={300}
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
        />
      </div>
      <div className={styles.actions}>
        <button type="submit" className={modo === "quitar" ? styles.dangerButton : styles.button} disabled={pendiente}>
          {pendiente ? "Guardando..." : modo === "quitar" ? "Quitar" : "Guardar"}
        </button>
        <button type="button" className={styles.buttonSecondary} disabled={pendiente} onClick={onCerrar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
