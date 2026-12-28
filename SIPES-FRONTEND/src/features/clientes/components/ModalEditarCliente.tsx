"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/resultado";
import { useIsClient } from "@/lib/useIsClient";
import type { Cliente } from "@/lib/clientes/types";
import { actionActualizarCliente } from "../actions/clientes.actions";
import { useClienteForm } from "../hooks/useClienteForm";
import { ClienteFormFields } from "./ClienteFormFields";
import styles from "./clientes.module.css";
import { X } from "lucide-react";

interface ModalEditarClienteProps {
  isOpen: boolean;
  onClose: () => void;
  cliente: Cliente | null;
}

export function ModalEditarCliente({
  isOpen,
  onClose,
  cliente,
}: ModalEditarClienteProps) {
  const isClient = useIsClient();
  const router = useRouter();
  const form = useClienteForm(cliente, false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [clienteSincronizado, setClienteSincronizado] = useState<string | null>(
    cliente?.id ?? null,
  );

  if (cliente && cliente.id !== clienteSincronizado) {
    setClienteSincronizado(cliente.id);
    form.reset(cliente);
    setError(null);
  }

  if (!isOpen || !isClient || !cliente) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!cliente) return;

    const errores = form.validate();
    if (errores) {
      form.setFieldErrors(errores);
      setError("Revisa los campos marcados.");
      return;
    }

    const clienteId = cliente.id;
    form.setFieldErrors({});
    setError(null);
    startTransition(async () => {
      const res = await actionActualizarCliente(clienteId, form.buildUpdatePayload());

      if (!res.ok) {
        if (res.sesionExpirada) {
          router.push(RUTA_SESION_EXPIRADA);
          return;
        }
        form.setFieldErrors(res.fieldErrors ?? {});
        setError(res.error || "No se pudo actualizar el cliente.");
        return;
      }

      onClose();
    });
  }

  return createPortal(
    <div className={styles.modalBackdrop}>
      <div
        className={styles.modalDialog}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-edit-title"
      >
        <div className={styles.modalHeader}>
          <h2 id="modal-edit-title" className={styles.modalTitle}>
            Editar Cliente / Organización
          </h2>
          <button
            type="button"
            className={styles.modalCloseBtn}
            onClick={onClose}
            aria-label="Cerrar modal"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.modalForm}>
          <div className={styles.modalBody}>
            {error && (
              <div className={styles.errorBanner} role="alert">
                {error}
              </div>
            )}

            <ClienteFormFields form={form} idPrefix="edit" />
            <p className={styles.contactoHint}>
              Los contactos se administran desde la ficha del cliente.
            </p>
          </div>

          <div className={styles.modalFooter}>
            <button
              type="button"
              className={styles.btnCancel}
              onClick={onClose}
              disabled={isPending}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={styles.btnSubmit}
              disabled={isPending}
            >
              {isPending ? "Guardando..." : "Guardar Cambios"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
