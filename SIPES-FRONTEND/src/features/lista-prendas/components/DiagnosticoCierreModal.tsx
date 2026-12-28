"use client";

import { useState, useTransition } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Lock, X } from "lucide-react";
import { actionCerrarBloque } from "@/lib/bloques/actions";
import type {
  AlertaCierreListaRespuesta,
  DiagnosticoCierreListaRespuesta,
} from "../api/lista-prendas.api";
import { useSesionExpirada } from "../hooks/useSesionExpirada";
import styles from "./lista-prendas.module.css";

interface DiagnosticoCierreModalProps {
  isOpen: boolean;
  onClose: () => void;
  pedidoId: string;
  diagnostico: DiagnosticoCierreListaRespuesta | null;
  onCerrado?: () => void;
  onIrAAlerta?: (alerta: AlertaCierreListaRespuesta) => void;
}

const DESCRIPCION_ALERTA: Record<string, string> = {
  SIN_GRUPOS: "El pedido todavía no tiene ningún grupo creado.",
  CANTIDAD_SIN_JUSTIFICAR:
    "La cantidad de prendas registradas no coincide con la cantidad contratada y no se ingresó justificación.",
  PARTICIPANTE_SIN_PRENDAS:
    "Hay al menos un participante registrado que no tiene ninguna prenda asignada.",
  GRUPO_SIN_CORTE: "Hay grupos sin corte: elige el corte del grupo (el valor anterior pudo desactivarse en el catálogo).",
  PRENDA_SIN_CORTE: "Selecciona un tipo de corte activo para esta prenda.",
  PRENDA_INCOMPLETA:
    "Hay prendas incompletas: para cerrar la lista, toda prenda debe tener nombre, número, talla y diseño.",
};

export function DiagnosticoCierreModal({
  isOpen,
  onClose,
  pedidoId,
  diagnostico,
  onCerrado,
  onIrAAlerta,
}: DiagnosticoCierreModalProps) {
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [incumplimientos, setIncumplimientos] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const redirigirSiSesionExpirada = useSesionExpirada();

  if (!isOpen) return null;

  const apto = Boolean(diagnostico?.aptoParaCierre);
  const alertas = diagnostico?.alertasBloqueantes ?? [];
  const avisos = diagnostico?.avisos ?? [];

  function handleCerrarLista() {
    setError(null);
    setIncumplimientos([]);
    startTransition(async () => {
      const res = await actionCerrarBloque(pedidoId, "LISTA", motivo.trim() || undefined);
      if (redirigirSiSesionExpirada(res)) return;

      if (res.ok) {
        onCerrado?.();
        onClose();
      } else {
        setError(res.error ?? "No se pudo cerrar la lista.");
        setIncumplimientos(res.incumplimientos ?? []);
      }
    });
  }

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <div>
            <h2 className={styles.modalTitle}>Diagnóstico y cierre de Lista</h2>
            <span className={styles.subtitle}>
              Comprueba que todos los grupos, participantes y prendas cumplan las reglas
            </span>
          </div>
          <button
            type="button"
            className={styles.btnIcon}
            onClick={onClose}
            aria-label="Cerrar modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className={styles.modalBody}>
          {error && (
            <div className={styles.errorText} role="alert">
              {error}
              {incumplimientos.length > 0 && (
                <ul className={styles.incumplimientos}>
                  {incumplimientos.map((texto) => <li key={texto}>{texto}</li>)}
                </ul>
              )}
            </div>
          )}

          {apto ? (
            <div
              className={styles.banner}
              style={{
                backgroundColor: "#ecfdf5",
                borderColor: "#a7f3d0",
                color: "#065f46",
              }}
            >
              <div className={styles.bannerContent}>
                <CheckCircle2 size={24} style={{ flexShrink: 0 }} />
                <div>
                  <strong>¡Lista apta para cierre!</strong>
                  <p style={{ margin: "0.25rem 0 0 0", fontSize: "0.8125rem" }}>
                    Todos los grupos, prendas y participantes están completos y validados.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div
              className={styles.banner}
              style={{
                backgroundColor: "#fff1f2",
                borderColor: "#fecdd3",
                color: "#9f1239",
              }}
            >
              <div className={styles.bannerContent}>
                <AlertCircle size={24} style={{ flexShrink: 0 }} />
                <div>
                  <strong>Lista no apta para cierre</strong>
                  <p style={{ margin: "0.25rem 0 0 0", fontSize: "0.8125rem" }}>
                    Existen {alertas.length} alertas bloqueantes que deben resolverse antes de congelar la lista.
                  </p>
                </div>
              </div>
            </div>
          )}

          {avisos.length > 0 && (
            <div className={styles.avisoList} role="status">
              {avisos.map((aviso) => (
                <div key={aviso.codigo} className={styles.avisoCard}>
                  <AlertTriangle size={18} className={styles.avisoIcono} aria-hidden="true" />
                  <span>{aviso.mensaje}</span>
                </div>
              ))}
            </div>
          )}

          {!apto && alertas.length > 0 && (
            <div className={styles.alertList}>
              <span className={styles.label}>Alertas que impiden el cierre:</span>
              {alertas.map((alerta, idx) => {
                const desc =
                  DESCRIPCION_ALERTA[alerta.codigo] ??
                  `Alerta: ${alerta.codigo}`;
                return (
                  <div key={idx} className={styles.alertCard}>
                    <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: "0.125rem" }} />
                    <div style={{ flex: 1 }}>
                      <strong>{alerta.codigo}:</strong> {desc}
                      {alerta.grupoId && onIrAAlerta && (
                        <div style={{ marginTop: "0.25rem" }}>
                          <button
                            type="button"
                            className={styles.alertLink}
                            onClick={() => {
                              onIrAAlerta(alerta);
                              onClose();
                            }}
                          >
                            {alerta.prendaId
                              ? "Ir a la prenda afectada"
                              : alerta.participanteId
                                ? "Ir al participante afectado"
                                : "Ir al grupo afectado"}{" "}
                            &rarr;
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {apto && (
            <div
              style={{
                borderTop: "1px solid #e2e8f0",
                paddingTop: "1rem",
                display: "flex",
                flexDirection: "column",
                gap: "0.75rem",
              }}
            >
              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="motivo-cierre">
                  Nota o motivo de cierre (opcional)
                </label>
                <input
                  id="motivo-cierre"
                  className={styles.input}
                  type="text"
                  placeholder="Ej. Lista confirmada por el coordinador del colegio"
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                />
              </div>

              <div
                className={styles.banner}
                style={{
                  backgroundColor: "#f8fafc",
                  borderColor: "#e2e8f0",
                  color: "#475569",
                  fontSize: "0.8125rem",
                }}
              >
                <span>
                  <strong>Importante:</strong> Al cerrar la lista se revoca automáticamente cualquier enlace público del cliente y se genera un snapshot inmutable para diseño y costos del pedido.
                </span>
              </div>
            </div>
          )}
        </div>

        <div className={styles.modalFooter}>
          <button
            type="button"
            className={styles.btnOutline}
            onClick={onClose}
            disabled={isPending}
          >
            {apto ? "Cancelar" : "Entendido"}
          </button>
          {apto && (
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={handleCerrarLista}
              disabled={isPending}
            >
              <Lock size={16} /> {isPending ? "Cerrando..." : "Cerrar lista de prendas"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
