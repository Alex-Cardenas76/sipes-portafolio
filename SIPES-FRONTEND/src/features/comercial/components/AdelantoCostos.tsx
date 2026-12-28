"use client";

import { useState, type FormEvent } from "react";
import { actionDefinirAdelantoCostos } from "../actions/costos.actions";
import type { Costos } from "../api/costos.api";
import { useAccionComercial } from "../hooks/useAccionComercial";
import styles from "./comercial.module.css";

interface AdelantoCostosProps {
  pedidoId: string;
  costos: Costos;
}

export function AdelantoCostos({ pedidoId, costos }: AdelantoCostosProps) {
  const { error, pendiente, ejecutar, mostrarError } = useAccionComercial();
  const [porcentaje, setPorcentaje] = useState(String(Number(costos.porcentajeAdelanto)));

  function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const valor = Number(porcentaje.replace(",", "."));
    if (!Number.isFinite(valor) || valor < 50 || valor > 100) {
      mostrarError("El adelanto debe estar entre 50 y 100 %.");
      return;
    }
    ejecutar(() => actionDefinirAdelantoCostos(pedidoId, costos.id, { porcentajeAdelanto: valor }));
  }

  return (
    <form className={styles.adelantoCostos} onSubmit={guardar}>
      <div className={styles.field}>
        <label htmlFor="costos-adelanto">Porcentaje de adelanto</label>
        <input
          id="costos-adelanto"
          className={styles.input}
          inputMode="decimal"
          value={porcentaje}
          onChange={(evento) => setPorcentaje(evento.target.value)}
        />
      </div>
      <button type="submit" className={styles.buttonSecondary} disabled={pendiente}>
        {pendiente ? "Guardando..." : "Guardar adelanto"}
      </button>
      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
    </form>
  );
}
