"use client";

import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useIsClient } from "@/lib/useIsClient";
import { actionInvitarUsuario } from "../actions/usuarios.actions";
import { ROLES_DISPONIBLES, ROLES_CONFIG, type RolUsuario } from "@/lib/auth/roles";
import type { UsuarioInvitado } from "../types/usuario";
import styles from "./usuarios.module.css";
import { X } from "lucide-react";

import { Select } from "@/components/ui/Select/Select";
interface ModalNuevoUsuarioProps {
  isOpen: boolean;
  onClose: () => void;
  onInvitado: (usuario: UsuarioInvitado) => void;
}

export function ModalNuevoUsuario({ isOpen, onClose, onInvitado }: ModalNuevoUsuarioProps) {
  const isClient = useIsClient();
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [rol, setRol] = useState<RolUsuario>("RECEPCIONISTA");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!isOpen || !isClient) return null;

  const rolActual = ROLES_CONFIG[rol];

  function handleReset() {
    if (isPending) return;
    limpiarYCerrar();
  }

  function limpiarYCerrar() {
    setNombre("");
    setEmail("");
    setRol("RECEPCIONISTA");
    setError(null);
    onClose();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;
    if (!nombre.trim()) {
      setError("El nombre es obligatorio.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("Ingresa un correo electrónico válido.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await actionInvitarUsuario({
        nombre: nombre.trim(),
        email: email.trim().toLowerCase(),
        rol,
      });

      if (!res.ok || !res.data) {
        setError(res.error || "No se pudo crear la invitación.");
        return;
      }

      onInvitado(res.data);
      limpiarYCerrar();
    });
  }

  return createPortal(
    <div className={styles.modalBackdrop}>
      <div className={styles.modalCard} role="dialog" aria-modal="true" aria-labelledby="invitar-usuario-titulo">
        <header className={styles.modalHeader}>
          <div>
            <h3 id="invitar-usuario-titulo" className={styles.modalTitle}>Invitar usuario</h3>
            <p className={styles.modalSubtitle}>
              La persona recibirá un enlace para crear su contraseña.
            </p>
          </div>
          <button
            type="button"
            className={styles.modalCloseButton}
            onClick={handleReset}
            disabled={isPending}
            aria-label="Cerrar"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        {error && (
          <div className={styles.modalErrorBanner} role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.formGroup}>
            <label htmlFor="usr-nombre" className={styles.label}>
              Nombre Completo *
            </label>
            <input
              id="usr-nombre"
              type="text"
              required
              className={styles.input}
              placeholder="Ej: Laura Méndez"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="usr-email" className={styles.label}>
              Correo Electrónico (Login) *
            </label>
            <input
              id="usr-email"
              type="email"
              required
              className={styles.input}
              placeholder="usuario@sublitex.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="usr-rol" className={styles.label}>
              Rol Operativo en el Sistema *
            </label>
            <Select
              id="usr-rol"
              className={styles.select}
              value={rol}
              onChange={(valor) => setRol(valor as RolUsuario)}
              disabled={isPending}
            >
              {ROLES_DISPONIBLES.map((r) => (
                <option key={r.rol} value={r.rol}>
                  {r.label}
                </option>
              ))}
            </Select>

            {rolActual && (
              <div className={styles.permisosBox}>
                <p className={styles.permisosTitulo}>Alcance y Permisos del Perfil:</p>
                <p className={styles.permisosDesc}>{rolActual.descripcion}</p>
                <div className={styles.permisosChips}>
                  {rolActual.permisos.map((p) => (
                    <span key={p} className={styles.permisoChip}>
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <footer className={styles.modalFooter}>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={handleReset}
              disabled={isPending}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={styles.submitButton}
              disabled={isPending}
            >
              {isPending ? "Enviando..." : "Enviar invitación"}
            </button>
          </footer>
        </form>
      </div>
    </div>,
    document.body
  );
}
