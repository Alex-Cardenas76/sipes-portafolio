"use client";

import { useState } from "react";
import { actionCalcularCostos, actionConfirmarCostos } from "../actions/costos.actions";
import type { Costos } from "../api/costos.api";
import { useAccionComercial } from "../hooks/useAccionComercial";
import { costosEditables, ETIQUETA_ESTADO_COSTOS } from "../utils/costos";
import { AdelantoCostos } from "./AdelantoCostos";
import { CostosHistorial } from "./CostosHistorial";
import { CostosItemsTabla } from "./CostosItemsTabla";
import { FormularioAjusteCostos } from "./FormularioAjusteCostos";
import styles from "./comercial.module.css";

interface CostosPedidoProps {
  pedidoId: string;
  vigente: Costos | null;
  historial: Costos[];
  bloqueado: boolean;
}

export function CostosPedido({ pedidoId, vigente, historial, bloqueado }: CostosPedidoProps) {
  const { error, pendiente, ejecutar } = useAccionComercial();
  const [advertenciasRevisadas, setAdvertenciasRevisadas] = useState(false);
  const editable = costosEditables(vigente, bloqueado);
  const hayAdvertencias = (vigente?.advertencias.length ?? 0) > 0;
  const puedeConfirmar = editable && vigente !== null && !vigente.requiereRevision && (!hayAdvertencias || advertenciasRevisadas);

  function calcular() {
    ejecutar(() => actionCalcularCostos(pedidoId, { porcentajeAdelanto: 50 }));
  }

  function confirmar() {
    if (!vigente) return;
    ejecutar(() =>
      actionConfirmarCostos(pedidoId, vigente.id, hayAdvertencias ? { advertenciasRevisadas: true } : {}),
    );
  }

  return (
    <section className={`${styles.section} ${styles.panelSeccion}`}>
      <div className={styles.cabeceraSeccion}>
        <h2 className={styles.sectionTitle}>
          Costos del pedido
          {vigente && <span className={styles.badge}>{ETIQUETA_ESTADO_COSTOS[vigente.estado]}</span>}
          {vigente && <span className={styles.badge}>V{vigente.version}</span>}
        </h2>
      </div>
      <p className={styles.hint}>
        Es la base de precios de la proforma y de la confirmación. Revisa los importes, agrega ajustes si hace falta y confirma los costos antes de generar los documentos.
      </p>

      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}

      {!vigente ? (
        <>
          <p className={styles.empty}>Todavía no hay costos. Se calculan solos al cerrar Lista y Diseño.</p>
          {!bloqueado && (
            <div className={styles.actions}>
              <button type="button" className={styles.button} disabled={pendiente} onClick={calcular}>
                {pendiente ? "Calculando..." : "Calcular costos"}
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          {vigente.aviso && vigente.estado === "BORRADOR" && (
            <div className={styles.warning} role="status">
              {vigente.aviso}
            </div>
          )}

          {hayAdvertencias && (
            <div className={styles.warning} role="status">
              <strong>Advertencias del cálculo</strong>
              <ul>
                {vigente.advertencias.map((advertencia) => (
                  <li key={advertencia}>{advertencia}</li>
                ))}
              </ul>
              {editable && (
                <label className={styles.opcionFirma}>
                  <input type="checkbox" checked={advertenciasRevisadas} onChange={(e) => setAdvertenciasRevisadas(e.target.checked)} />
                  Revisé las advertencias
                </label>
              )}
            </div>
          )}

          <div className={styles.resumenCostos}>
            <div className={styles.card}>
              <span className={styles.label}>Total</span>
              <span className={styles.value}>S/ {vigente.subtotal}</span>
            </div>
            <div className={styles.card}>
              <span className={styles.label}>Adelanto</span>
              <span className={styles.value}>
                {vigente.porcentajeAdelanto}% · S/ {vigente.montoAdelantoRequerido}
              </span>
            </div>
            <div className={styles.card}>
              <span className={styles.label}>Calculado por</span>
              <span className={styles.value}>{vigente.creadoPorNombre ?? "Sistema"}</span>
            </div>
            {vigente.confirmadoEn && (
              <div className={styles.card}>
                <span className={styles.label}>Confirmado por</span>
                <span className={styles.value}>{vigente.confirmadoPorNombre ?? "—"}</span>
              </div>
            )}
          </div>

          {editable && <AdelantoCostos key={`${vigente.id}-${vigente.porcentajeAdelanto}`} pedidoId={pedidoId} costos={vigente} />}

          <CostosItemsTabla key={vigente.id} pedidoId={pedidoId} costos={vigente} editable={editable} />

          {editable && <FormularioAjusteCostos pedidoId={pedidoId} costos={vigente} />}

          {editable && (
            <div className={styles.actions}>
              <button type="button" className={styles.button} disabled={pendiente || !puedeConfirmar} onClick={confirmar}>
                {pendiente ? "Confirmando..." : "Confirmar costos"}
              </button>
              {vigente.requiereRevision && <p className={styles.hint}>Resuelve los ajustes pendientes de revisar para confirmar.</p>}
            </div>
          )}

          {vigente.estado === "CONFIRMADO" && (
            <div className={styles.success}>
              Costos confirmados{vigente.confirmadoEn ? ` el ${new Date(vigente.confirmadoEn).toLocaleString("es-PE")}` : ""}. Ya puedes generar la confirmación del pedido.
            </div>
          )}
        </>
      )}

      <CostosHistorial historial={historial} />
    </section>
  );
}
