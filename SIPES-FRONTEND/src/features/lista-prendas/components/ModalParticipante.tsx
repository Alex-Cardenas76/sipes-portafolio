"use client";

import { useState, useTransition } from "react";
import { X } from "lucide-react";
import { actionActualizarParticipante } from "../actions/lista-prendas.actions";
import { useSesionExpirada } from "../hooks/useSesionExpirada";
import styles from "./lista-prendas.module.css";

interface ModalParticipanteProps {
  isOpen: boolean;
  onClose: () => void;
  pedidoId: string;
  participanteAEditar: { id: string; nombrePersona: string };
  onGuardado?: () => void;
}

function ModalParticipanteForm({
  onClose,
  pedidoId,
  participanteAEditar,
  onGuardado,
}: Omit<ModalParticipanteProps, "isOpen">) {
  const [nombrePersona, setNombrePersona] = useState(
    participanteAEditar.nombrePersona,
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const redirigirSiSesionExpirada = useSesionExpirada();

  const tieneCambios = nombrePersona !== participanteAEditar.nombrePersona;

  function solicitarCierre() {
    if (isPending) return;
    if (!tieneCambios || window.confirm("¿Descartar los cambios sin guardar?")) onClose();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const nombre = nombrePersona.trim();
    if (!nombre) {
      setError("El nombre de la persona es obligatorio.");
      return;
    }

    startTransition(async () => {
      const resultado = await actionActualizarParticipante(pedidoId, participanteAEditar.id, { nombrePersona: nombre });
      if (redirigirSiSesionExpirada(resultado)) return;
      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo actualizar el participante.");
        return;
      }
      onGuardado?.();
      onClose();
    });
  }

  return (
    <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
      <div className={styles.modalHeader}>
        <h2 className={styles.modalTitle}>
          Editar participante
        </h2>
        <button
          type="button"
          className={styles.btnIcon}
          onClick={solicitarCierre}
          aria-label="Cerrar modal"
        >
          <X size={18} />
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <div className={styles.modalBody}>
          {error && <div className={styles.errorText}>{error}</div>}

          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="nombre-persona">
              Nombre de la persona *
            </label>
            <input
              id="nombre-persona"
              className={styles.input}
              type="text"
              placeholder="Ej. Carlos Mendoza"
              value={nombrePersona}
              onChange={(e) => setNombrePersona(e.target.value)}
              required
              autoFocus
            />
            <span className={styles.hintText}>
              Nombre de la persona en el registro; es independiente del nombre impreso en la prenda.
            </span>
          </div>
        </div>

        <div className={styles.modalFooter}>
          <button
            type="button"
            className={styles.btnOutline}
            onClick={solicitarCierre}
            disabled={isPending}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className={styles.btnPrimary}
            disabled={isPending}
          >
            {isPending ? "Guardando..." : "Guardar cambios"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function ModalParticipante(props: ModalParticipanteProps) {
  if (!props.isOpen) return null;

  return (
    <div className={styles.modalOverlay}>
      <ModalParticipanteForm
        key={props.participanteAEditar.id}
        onClose={props.onClose}
        pedidoId={props.pedidoId}
        participanteAEditar={props.participanteAEditar}
        onGuardado={props.onGuardado}
      />
    </div>
  );
}
