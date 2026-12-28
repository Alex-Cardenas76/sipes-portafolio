"use client";

import { formatDate } from "@/lib/format/date";
import { useTableState } from "@/lib/useTableState";
import { Pagination } from "@/components/ui/table/Pagination";
import { SortableTh } from "@/components/ui/table/SortableTh";
import { Ban, KeyRound, Mail, Pencil, RotateCcw, Send } from "lucide-react";
import type { UsuarioItem } from "../types/usuario";
import { ROLES_CONFIG, type RolUsuario } from "@/lib/auth/roles";
import styles from "./usuarios.module.css";

interface UsuariosTableProps {
  usuarios: UsuarioItem[];
  mensajeVacio: string;
  onEdit: (usuario: UsuarioItem) => void;
  onCorreo: (usuario: UsuarioItem) => void;
  onChangePassword: (usuario: UsuarioItem) => void;
  onViewProfile?: (usuario: UsuarioItem) => void;
  onToggleEstado?: (usuario: UsuarioItem) => void;
}

const ROLE_BADGE_MAP: Record<RolUsuario, string> = {
  ADMINISTRADOR: styles.roleAdmin,
  RECEPCIONISTA: styles.roleVendedora,
  DISENO: styles.roleDiseno,
  OPERARIO_PRODUCCION: styles.roleProduccion,
  DESPACHO: styles.roleCoordinador,
};

const ROLE_LABELS: Record<RolUsuario, string> = {
  ADMINISTRADOR: ROLES_CONFIG.ADMINISTRADOR.label,
  RECEPCIONISTA: ROLES_CONFIG.RECEPCIONISTA.label,
  DISENO: ROLES_CONFIG.DISENO.label,
  OPERARIO_PRODUCCION: ROLES_CONFIG.OPERARIO_PRODUCCION.label,
  DESPACHO: ROLES_CONFIG.DESPACHO.label,
};

function iniciales(nombre: string) {
  const partes = nombre.trim().split(/s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase() || "?";
}

export function UsuariosTable({
  usuarios,
  mensajeVacio,
  onEdit,
  onCorreo,
  onChangePassword,
  onViewProfile,
  onToggleEstado,
}: UsuariosTableProps) {
  const table = useTableState<UsuarioItem>(usuarios);
  const offset = (table.page - 1) * table.pageSize;

  if (usuarios.length === 0) {
    return (
      <div className={styles.tableCard}>
        <div className={styles.emptyState}>
          {mensajeVacio}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.tableCard}>
      <div className={styles.tableScroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th style={{ width: "46px", textAlign: "center" }}>#</th>
              <SortableTh<UsuarioItem>
                label="Usuario"
                sortKey="nombre"
                activeKey={table.sortKey}
                dir={table.sortDir}
                onSort={table.toggleSort}
              />
              <SortableTh<UsuarioItem>
                label="Rol en el Sistema"
                sortKey="rol"
                activeKey={table.sortKey}
                dir={table.sortDir}
                onSort={table.toggleSort}
              />
              <th>Estado</th>
              <th>Fecha de Alta</th>
              <th style={{ textAlign: "right" }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {table.sortedRows.map((usr, index) => (
              <tr key={usr.id} className={usr.activo || usr.invitacionPendiente ? undefined : styles.filaInactiva}>
                <td
                  style={{
                    textAlign: "center",
                    color: "#94a3b8",
                    fontSize: "0.8rem",
                    fontWeight: 600,
                  }}
                >
                  {offset + index + 1}
                </td>
                <td>
                  <div className={styles.userFila}>
                    <span className={styles.avatar} aria-hidden="true">{iniciales(usr.nombre)}</span>
                    <div className={styles.userCell}>
                      <span
                        className={styles.userName}
                        onClick={() => onViewProfile?.(usr)}
                        style={{ cursor: onViewProfile ? "pointer" : "default" }}
                        title="Ver ficha técnica de perfil"
                      >
                        {usr.nombre}
                      </span>
                      <span className={styles.userEmail}>{usr.email}</span>
                    </div>
                  </div>
                </td>
                <td>
                  <span className={`${styles.roleBadge} ${ROLE_BADGE_MAP[usr.rol] ?? ""}`}>
                    {ROLE_LABELS[usr.rol] ?? usr.rol}
                  </span>
                </td>
                <td>
                  <span
                    className={`${styles.statusBadge} ${
                      usr.invitacionPendiente ? styles.statusPending : usr.activo ? styles.statusActive : styles.statusInactive
                    }`}
                  >
                    {usr.invitacionPendiente ? "Invitación pendiente" : usr.activo ? "Activo" : "Desactivado"}
                  </span>
                  {!usr.invitacionPendiente && usr.correoVerificado === false && usr.email.toLowerCase() !== "sistema@sublitex.com" && (
                    <span className={styles.estadoCorreo}>Correo por verificar</span>
                  )}
                </td>
                <td style={{ fontSize: "0.82rem", color: "#64748b" }} suppressHydrationWarning>
                  {formatDate(usr.creadoEn)}
                </td>
                <td>
                  <div className={styles.actionsCell}>
                    <button
                      type="button"
                      className={styles.actionButton}
                      onClick={() => onEdit(usr)}
                      title={`Editar usuario ${usr.nombre}`}
                      aria-label={`Editar usuario ${usr.nombre}`}
                      style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "5px 7px" }}
                    >
                      <Pencil size={13} />
                    </button>
                    {(usr.invitacionPendiente || (usr.activo && usr.email.toLowerCase() !== "sistema@sublitex.com")) && (
                      <button
                        type="button"
                        className={`${styles.secondaryActionButton} ${styles.botonIcono}`}
                        onClick={() => onCorreo(usr)}
                        title={usr.invitacionPendiente ? "Reenviar invitación" : "Verificar o cambiar correo"}
                        aria-label={usr.invitacionPendiente ? "Reenviar invitación a " + usr.nombre : "Verificar o cambiar correo de " + usr.nombre}
                      >
                        {usr.invitacionPendiente ? <Send size={14} aria-hidden="true" /> : <Mail size={14} aria-hidden="true" />}
                      </button>
                    )}
                    {!usr.invitacionPendiente && (
                    <button
                      type="button"
                      className={`${styles.secondaryActionButton} ${styles.botonIcono}`}
                      onClick={() => onChangePassword(usr)}
                      title={`Clave: cambiar contraseña de ${usr.nombre}`}
                      aria-label={`Cambiar contraseña de ${usr.nombre}`}
                    >
                      <KeyRound size={14} aria-hidden="true" />
                    </button>
                    )}
                    {onToggleEstado && !usr.invitacionPendiente && (
                      <button
                        type="button"
                        className={`${styles.secondaryActionButton} ${styles.botonIcono} ${usr.activo ? styles.botonDesactivar : styles.botonActivar}`}
                        onClick={() => onToggleEstado(usr)}
                        title={`${usr.activo ? "Desactivar" : "Reactivar"} a ${usr.nombre}`}
                        aria-label={`${usr.activo ? "Desactivar" : "Reactivar"} a ${usr.nombre}`}
                      >
                        {usr.activo ? <Ban size={14} aria-hidden="true" /> : <RotateCcw size={14} aria-hidden="true" />}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination
        page={table.page}
        totalPages={table.totalPages}
        totalRows={table.totalRows}
        firstRow={table.firstRow}
        lastRow={table.lastRow}
        onPage={table.setPage}
      />
    </div>
  );
}
