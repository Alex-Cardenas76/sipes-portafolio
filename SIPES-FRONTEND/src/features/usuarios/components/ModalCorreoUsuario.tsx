"use client";

import { useId, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useIsClient } from "@/lib/useIsClient";
import { actionReenviarInvitacion, actionSolicitarCambioCorreo } from "../actions/usuarios.actions";
import type { UsuarioItem } from "../types/usuario";
import styles from "./usuarios.module.css";

interface ModalCorreoUsuarioProps {
  usuario: UsuarioItem;
  onClose: () => void;
  onEnviado: (texto: string) => void;
}

export function ModalCorreoUsuario({ usuario, onClose, onEnviado }: ModalCorreoUsuarioProps) {
  const id = useId();
  const isClient = useIsClient();
  const [email, setEmail] = useState(usuario.correoVerificado === false ? usuario.email : "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const esReenvio = usuario.invitacionPendiente;
  const destino = esReenvio ? usuario.email : email.trim().toLowerCase();
  const mismoCorreo = destino === usuario.email.toLowerCase();

  if (!isClient) return null;

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isPending) return;
    setError(null);
    startTransition(async () => {
      const resultado = esReenvio
        ? await actionReenviarInvitacion(usuario.id)
        : await actionSolicitarCambioCorreo(usuario.id, destino);
      if (!resultado.ok) {
        setError(resultado.error || "No se pudo completar la solicitud.");
      } else if (!resultado.data?.correoEnviado) {
        setError("No se pudo enviar el correo. Puedes volver a intentarlo.");
      } else {
        const accion = esReenvio ? "Invitación reenviada a " : "Enlace de verificación enviado a ";
        onEnviado(accion + destino + ".");
      }
    });
  }

  return createPortal(
    <div className={styles.modalBackdrop}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className={styles.modalCard}
        onKeyDown={(e) => {
          if (e.key === "Escape" && !isPending) onClose();
        }}
      >
        <header className={styles.modalHeader}>
          <div>
            <h3 id={id} className={styles.modalTitle}>{esReenvio ? "Reenviar invitación" : "Verificar o cambiar correo"}</h3>
            <p className={styles.modalSubtitle}>{usuario.nombre} · {usuario.email}</p>
          </div>
          <button type="button" className={styles.modalCloseButton} onClick={onClose} disabled={isPending} aria-label="Cerrar">
            <X size={16} aria-hidden="true" />
          </button>
        </header>
        {error && <div className={styles.modalErrorBanner} role="alert">{error}</div>}
        <form onSubmit={enviar} className={styles.form}>
          {esReenvio ? (
            <p className={styles.modalSubtitle}>Se enviará un nuevo enlace y el anterior dejará de funcionar.</p>
          ) : (
            <div className={styles.formGroup}>
              <label htmlFor={id + "-email"} className={styles.label}>Correo a verificar</label>
              <input
                id={id + "-email"}
                type="email"
                className={styles.input}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={254}
                required
                disabled={isPending}
              />
              <p className={styles.modalSubtitle}>
                {mismoCorreo && usuario.correoVerificado
                  ? "Esta dirección ya está verificada."
                  : mismoCorreo
                  ? "El enlace permitirá verificar la dirección actual."
                  : "La cuenta conservará su correo actual hasta que se verifique el nuevo."}
              </p>
            </div>
          )}
          <footer className={styles.modalFooter}>
            <button type="button" className={styles.secondaryButton} onClick={onClose} disabled={isPending}>Cancelar</button>
            <button
              type="submit"
              className={styles.submitButton}
              disabled={isPending || (!esReenvio && mismoCorreo && usuario.correoVerificado === true)}
            >
              {isPending ? "Enviando..." : esReenvio ? "Reenviar invitación" : "Enviar enlace"}
            </button>
          </footer>
        </form>
      </section>
    </div>,
    document.body,
  );
}
