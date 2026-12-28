"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/resultado";
import { useIsClient } from "@/lib/useIsClient";
import type { ContactoCliente, TipoDocumentoCliente } from "@/lib/clientes/types";
import {
  actionActualizarContacto,
  actionCrearContacto,
} from "../actions/clientes.actions";
import type { CreateContactoInput } from "../types/cliente";
import { TIPOS_DOCUMENTO, validarContactoApi } from "../utils/validacion";
import styles from "./clientes.module.css";
import { X } from "lucide-react";

import { Select } from "@/components/ui/Select/Select";
interface ModalContactoProps {
  isOpen: boolean;
  onClose: () => void;
  clienteId: string;
  contacto?: ContactoCliente | null;
}

interface ContactoValues {
  nombreCompleto: string;
  cargo: string;
  email: string;
  telefono: string;
  tipoDocumento: TipoDocumentoCliente | "";
  numeroDocumento: string;
  esPrincipal: boolean;
  esRepresentanteLegal: boolean;
  recibeComprobante: boolean;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <span className={styles.fieldError}>{message}</span>;
}

function valoresIniciales(contacto?: ContactoCliente | null): ContactoValues {
  return {
    nombreCompleto: contacto?.nombreCompleto ?? "",
    cargo: contacto?.cargo ?? "",
    email: contacto?.email ?? "",
    telefono: contacto?.telefono ?? "",
    tipoDocumento: contacto?.tipoDocumento ?? "",
    numeroDocumento: contacto?.numeroDocumento ?? "",
    esPrincipal: contacto?.esPrincipal ?? false,
    esRepresentanteLegal: contacto?.esRepresentanteLegal ?? false,
    recibeComprobante: contacto?.recibeComprobante ?? false,
  };
}

function aPayload(values: ContactoValues): CreateContactoInput {
  const numeroDocumento = values.numeroDocumento.trim();

  return {
    nombreCompleto: values.nombreCompleto.trim(),
    cargo: values.cargo.trim() || undefined,
    email: values.email.trim() || undefined,
    telefono: values.telefono.trim() || undefined,
    tipoDocumento: numeroDocumento ? values.tipoDocumento || undefined : undefined,
    numeroDocumento: numeroDocumento || undefined,
    esPrincipal: values.esPrincipal,
    esRepresentanteLegal: values.esRepresentanteLegal,
    recibeComprobante: values.recibeComprobante,
  };
}

export function ModalContacto({
  isOpen,
  onClose,
  clienteId,
  contacto,
}: ModalContactoProps) {
  const isClient = useIsClient();
  const router = useRouter();
  const [values, setValues] = useState<ContactoValues>(() =>
    valoresIniciales(contacto),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!isOpen || !isClient) return null;

  const editando = Boolean(contacto);
  const esPrincipalBloqueado = Boolean(contacto?.esPrincipal);

  function setField<K extends keyof ContactoValues>(
    clave: K,
    valor: ContactoValues[K],
  ) {
    setValues((prev) => ({ ...prev, [clave]: valor }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const payload = aPayload(values);
    const errores = validarContactoApi(payload);
    if (Object.keys(errores).length > 0) {
      setFieldErrors(errores);
      setError("Revisa los campos marcados.");
      return;
    }

    setFieldErrors({});
    setError(null);
    startTransition(async () => {
      const res =
        contacto && editando
          ? await actionActualizarContacto(clienteId, contacto.id, payload)
          : await actionCrearContacto(clienteId, payload);

      if (!res.ok) {
        if (res.sesionExpirada) {
          router.push(RUTA_SESION_EXPIRADA);
          return;
        }
        setFieldErrors(res.fieldErrors ?? {});
        setError(res.error ?? "No se pudo guardar el contacto.");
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
        aria-labelledby="modal-contacto-title"
      >
        <div className={styles.modalHeader}>
          <h2 id="modal-contacto-title" className={styles.modalTitle}>
            {editando ? "Editar Contacto" : "Nuevo Contacto"}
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

            <div className={styles.formGrid2}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel} htmlFor="contacto-nombre">
                  Nombre Completo *
                </label>
                <input
                  id="contacto-nombre"
                  className={styles.formInput}
                  type="text"
                  value={values.nombreCompleto}
                  onChange={(e) => setField("nombreCompleto", e.target.value)}
                  required
                />
                <FieldError message={fieldErrors.nombreCompleto} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel} htmlFor="contacto-cargo">
                  Cargo
                </label>
                <input
                  id="contacto-cargo"
                  className={styles.formInput}
                  type="text"
                  value={values.cargo}
                  onChange={(e) => setField("cargo", e.target.value)}
                />
              </div>
            </div>

            <div className={styles.formGrid2}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel} htmlFor="contacto-telefono">
                  Teléfono
                </label>
                <input
                  id="contacto-telefono"
                  className={styles.formInput}
                  type="tel"
                  value={values.telefono}
                  onChange={(e) => setField("telefono", e.target.value)}
                />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel} htmlFor="contacto-email">
                  Email
                </label>
                <input
                  id="contacto-email"
                  className={styles.formInput}
                  type="email"
                  value={values.email}
                  onChange={(e) => setField("email", e.target.value)}
                />
                <FieldError message={fieldErrors.email} />
              </div>
            </div>

            <div className={styles.formGrid2}>
              <div className={styles.formGroup}>
                <label
                  className={styles.formLabel}
                  htmlFor="contacto-tipo-documento"
                >
                  Tipo de Documento
                </label>
                <Select
                  id="contacto-tipo-documento"
                  className={styles.formSelect}
                  value={values.tipoDocumento}
                  onChange={(valor) => {
                    setField(
                      "tipoDocumento",
                      valor as TipoDocumentoCliente | "",
                    );
                    setField("numeroDocumento", "");
                  }}
                >
                  <option value="">Sin documento</option>
                  {TIPOS_DOCUMENTO.map((tipo) => (
                    <option key={tipo.value} value={tipo.value}>
                      {tipo.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className={styles.formGroup}>
                <label
                  className={styles.formLabel}
                  htmlFor="contacto-numero-documento"
                >
                  Número de Documento
                </label>
                <input
                  id="contacto-numero-documento"
                  className={styles.formInput}
                  type="text"
                  inputMode="numeric"
                  maxLength={values.tipoDocumento === "RUC" ? 11 : 8}
                  placeholder={values.tipoDocumento ? "Número" : "Elige el tipo"}
                  value={values.numeroDocumento}
                  disabled={!values.tipoDocumento}
                  onChange={(e) =>
                    setField("numeroDocumento", e.target.value.replace(/\D/g, ""))
                  }
                />
                <FieldError message={fieldErrors.numeroDocumento} />
              </div>
            </div>

            <div className={styles.contactoFlags}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={values.esPrincipal}
                  disabled={esPrincipalBloqueado}
                  onChange={(e) => setField("esPrincipal", e.target.checked)}
                />
                Contacto principal
              </label>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={values.esRepresentanteLegal}
                  onChange={(e) =>
                    setField("esRepresentanteLegal", e.target.checked)
                  }
                />
                Representante legal
              </label>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={values.recibeComprobante}
                  onChange={(e) =>
                    setField("recibeComprobante", e.target.checked)
                  }
                />
                Recibe comprobante
              </label>
            </div>

            <p className={styles.contactoHint}>
              {esPrincipalBloqueado
                ? "Este es el contacto principal. Para cambiarlo, designa otro contacto como principal."
                : "Marcar este contacto como principal reemplaza al principal actual."}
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
              {isPending
                ? "Guardando..."
                : editando
                  ? "Guardar Contacto"
                  : "Agregar Contacto"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
