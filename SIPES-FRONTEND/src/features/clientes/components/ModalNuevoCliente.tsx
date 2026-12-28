"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/resultado";
import { useIsClient } from "@/lib/useIsClient";
import { actionCrearCliente } from "../actions/clientes.actions";
import { useClienteForm } from "../hooks/useClienteForm";
import { ClienteFormFields } from "./ClienteFormFields";
import styles from "./clientes.module.css";

interface ModalNuevoClienteProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function ModalNuevoCliente({
  isOpen,
  onClose,
  onSuccess,
}: ModalNuevoClienteProps) {
  const isClient = useIsClient();
  const router = useRouter();
  const form = useClienteForm();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!isOpen || !isClient) return null;

  function handleReset() {
    form.reset();
    setError(null);
    onClose();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const errores = form.validate();
    if (errores) {
      form.setFieldErrors(errores);
      setError("Revisa los campos marcados.");
      return;
    }

    form.setFieldErrors({});
    setError(null);
    startTransition(async () => {
      const res = await actionCrearCliente(form.buildCreatePayload());

      if (!res.ok) {
        if (res.sesionExpirada) {
          router.push(RUTA_SESION_EXPIRADA);
          return;
        }
        form.setFieldErrors(res.fieldErrors ?? {});
        setError(res.error ?? "No se pudo registrar el cliente.");
        return;
      }

      handleReset();
      onSuccess?.();
    });
  }

  return createPortal(
    <div className={styles.modalBackdrop}>
      <div
        className={styles.modalDialog}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-nuevo-title"
      >
        <div className={styles.modalHeader}>
          <h2 id="modal-nuevo-title" className={styles.modalTitle}>
            Nuevo Cliente
          </h2>
          <button
            type="button"
            className={styles.modalCloseBtn}
            onClick={handleReset}
            aria-label="Cerrar modal"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M2 2L14 14M14 2L2 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className={styles.modalBody}>
            {error && <div className={styles.errorBanner}>{error}</div>}

            <ClienteFormFields form={form} idPrefix="nc" />
          </div>

          <div className={styles.modalFooter}>
            <button
              type="button"
              className={styles.btnCancel}
              onClick={handleReset}
              disabled={isPending}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={styles.btnSubmit}
              disabled={isPending}
            >
              {isPending ? "Registrando..." : "Crear Cliente"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
