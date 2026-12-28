"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, Unlock, X } from "lucide-react";
import { actionReabrirBloque } from "@/lib/bloques/actions";
import { useSesionExpirada } from "../hooks/useSesionExpirada";
import styles from "./lista-prendas.module.css";

interface ModalReabrirListaProps {
  isOpen: boolean;
  onClose: () => void;
  pedidoId: string;
  onReabierto?: () => void;
}

export function ModalReabrirLista({
  isOpen,
  onClose,
  pedidoId,
  onReabierto,
}: ModalReabrirListaProps) {
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const redirigirSiSesionExpirada = useSesionExpirada();

  if (!isOpen) return null;

  function handleReabrir(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const motivoLimpio = motivo.trim();
    if (!motivoLimpio || motivoLimpio.length < 5) {
      setError("El motivo de reapertura es obligatorio y debe tener al menos 5 caracteres.");
      return;
    }

    startTransition(async () => {
      const res = await actionReabrirBloque(pedidoId, "LISTA", motivoLimpio);
      if (redirigirSiSesionExpirada(res)) return;

      if (res.ok) {
        onReabierto?.();
        onClose();
      } else {
        setError(res.error ?? "No se pudo reabrir la lista.");
      }
    });
  }

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <div>
            <h2 className={styles.modalTitle}>Reabrir lista de prendas</h2>
            <span className={styles.subtitle}>
              Habilita nuevamente la edición de participantes y prendas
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

        <form onSubmit={handleReabrir}>
          <div className={styles.modalBody}>
            {error && <div className={styles.errorText}>{error}</div>}

            <div className={styles.alertCard}>
              <AlertTriangle size={20} style={{ flexShrink: 0 }} />
              <div>
                <strong>Advertencia importante sobre la reapertura:</strong>
                <p style={{ margin: "0.25rem 0 0 0", fontSize: "0.8125rem" }}>
                  Al reabrir la lista de prendas la confirmación vigente deja de estar vigente. Después de cerrar de nuevo Lista y Diseño habrá que revisar los costos, generar otra confirmación y registrar una nueva aceptación; lo ya pagado se conserva y cuenta. Si el pedido está En diseño, vuelve a En recolección y la preparación se invalida, aunque sus partes se conservan para que Diseño las verifique.
                </p>
              </div>
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="motivo-reapertura">
                Motivo escrito de la reapertura *
              </label>
              <textarea
                id="motivo-reapertura"
                className={styles.textarea}
                rows={3}
                placeholder="Explica detalladamente por qué se necesita modificar la lista (ej. El cliente solicitó agregar 2 prendas de arquero)"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                required
                autoFocus
              />
              <span className={styles.hintText}>
                Este motivo queda auditado en el historial de versiones del pedido.
              </span>
            </div>
          </div>

          <div className={styles.modalFooter}>
            <button
              type="button"
              className={styles.btnOutline}
              onClick={onClose}
              disabled={isPending}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={styles.btnDanger}
              disabled={isPending || motivo.trim().length < 5}
            >
              <Unlock size={16} /> {isPending ? "Reabriendo..." : "Confirmar reapertura"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
