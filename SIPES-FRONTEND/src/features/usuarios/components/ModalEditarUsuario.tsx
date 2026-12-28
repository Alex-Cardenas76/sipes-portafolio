"use client";

import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useIsClient } from "@/lib/useIsClient";
import { actionActualizarUsuario } from "../actions/usuarios.actions";
import type { UsuarioItem } from "../types/usuario";
import { ROLES_DISPONIBLES, ROLES_CONFIG, type RolUsuario } from "@/lib/auth/roles";
import styles from "./usuarios.module.css";
import { X } from "lucide-react";

import { Select } from "@/components/ui/Select/Select";
interface ModalEditarUsuarioProps {
  isOpen: boolean;
  onClose: () => void;
  usuario: UsuarioItem | null;
}

export function ModalEditarUsuario({
  isOpen,
  onClose,
  usuario,
}: ModalEditarUsuarioProps) {
  const isClient = useIsClient();
  const [nombre, setNombre] = useState(usuario?.nombre ?? "");
  const [rol, setRol] = useState<RolUsuario>(usuario?.rol ?? "RECEPCIONISTA");
  const [activo, setActivo] = useState(usuario?.activo ?? true);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!isOpen || !usuario || !isClient) return null;

  const rolActual = ROLES_CONFIG[rol];

  function handleClose() {
    setError(null);
    onClose();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!usuario) return;
    if (!nombre.trim()) return setError("El nombre es obligatorio.");
    setError(null);
    startTransition(async () => {
      const res = await actionActualizarUsuario(usuario.id, {
        nombre: nombre.trim(),
        rol,
        ...(usuario.invitacionPendiente ? {} : { activo }),
      });

      if (!res.ok) return setError(res.error || "No se pudo actualizar el usuario.");

      handleClose();
    });
  }

  return createPortal(
    <div className={styles.modalBackdrop}>
      <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
        <header className={styles.modalHeader}>
          <div>
            <h3 className={styles.modalTitle}>Editar Usuario</h3>
            <p className={styles.modalSubtitle}>{usuario.email}</p>
          </div>
          <button type="button" className={styles.modalCloseButton} onClick={handleClose} aria-label="Cerrar"><X size={16} aria-hidden="true" /></button>
        </header>

        {error && <div className={styles.modalErrorBanner} role="alert">{error}</div>}

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.formGroup}>
            <label htmlFor="edit-usr-nombre" className={styles.label}>Nombre Completo *</label>
            <input
              id="edit-usr-nombre"
              type="text"
              required
              className={styles.input}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="edit-usr-rol" className={styles.label}>Rol Operativo en el Sistema *</label>
            <Select
              id="edit-usr-rol"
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

          {usuario.invitacionPendiente ? (
            <p className={styles.estadoCorreo}>La cuenta se activará cuando la persona acepte la invitación.</p>
          ) : (
            <label className={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={activo}
                onChange={(e) => setActivo(e.target.checked)}
                disabled={isPending}
              />
              <span>Cuenta activa (habilitada para acceder al sistema)</span>
            </label>
          )}

          <footer className={styles.modalFooter}>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={handleClose}
              disabled={isPending}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={styles.submitButton}
              disabled={isPending}
            >
              {isPending ? "Guardando..." : "Guardar Cambios"}
            </button>
          </footer>
        </form>
      </div>
    </div>,
    document.body
  );
}
