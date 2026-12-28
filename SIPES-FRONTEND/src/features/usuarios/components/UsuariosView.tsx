"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { UserCheck, UserX } from "lucide-react";
import type { UsuarioItem } from "../types/usuario";
import { ROLES_DISPONIBLES } from "@/lib/auth/roles";
import { actionToggleEstadoUsuario } from "../actions/usuarios.actions";
import { UsuariosTable } from "./UsuariosTable";
import { ModalCorreoUsuario } from "./ModalCorreoUsuario";
import { ModalNuevoUsuario } from "./ModalNuevoUsuario";
import { ModalEditarUsuario } from "./ModalEditarUsuario";
import { ModalCambiarPassword } from "./ModalCambiarPassword";
import { ModalDetalleUsuario } from "./ModalDetalleUsuario";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";
import shared from "@/components/ui/table/tableShared.module.css";
import styles from "./usuarios.module.css";

import { Select } from "@/components/ui/Select/Select";
interface UsuariosViewProps {
  usuarios: UsuarioItem[];
  error?: string | null;
  rolInicial?: string;
}

export function UsuariosView({ usuarios, error, rolInicial = "TODOS" }: UsuariosViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [search, setSearch] = useState("");
  const [rolFiltro, setRolFiltro] = useState<string>(rolInicial);
  const [verDesactivados, setVerDesactivados] = useState(false);
  const [correoUsuario, setCorreoUsuario] = useState<UsuarioItem | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; enviado: boolean } | null>(null);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UsuarioItem | null>(null);
  const [passwordUser, setPasswordUser] = useState<UsuarioItem | null>(null);
  const [viewingUser, setViewingUser] = useState<UsuarioItem | null>(null);
  const [cambioEstado, setCambioEstado] = useState<UsuarioItem | null>(null);
  const [errorEstado, setErrorEstado] = useState<string | null>(null);
  const [isChangingEstado, startEstadoTransition] = useTransition();

  function handleConfirmarCambioEstado() {
    if (!cambioEstado) return;
    setErrorEstado(null);
    startEstadoTransition(async () => {
      const res = await actionToggleEstadoUsuario(cambioEstado.id, !cambioEstado.activo);
      if (!res.ok) {
        setErrorEstado(res.error || "No se pudo cambiar el estado del usuario.");
      } else {
        setAviso({
          enviado: true,
          texto: cambioEstado.activo
            ? `${cambioEstado.nombre} se movió a Desactivados.`
            : `${cambioEstado.nombre} se reactivó y aparece en Activos y pendientes.`,
        });
        setCambioEstado(null);
      }
    });
  }

  const desactivados = usuarios.filter((usr) => !usr.activo && !usr.invitacionPendiente);
  const vigentes = usuarios.filter((usr) => usr.activo || usr.invitacionPendiente);
  const usuariosSeccion = verDesactivados ? desactivados : vigentes;
  const consulta = search.trim().toLowerCase();
  const filteredUsuarios = usuariosSeccion.filter((usr) =>
    usr.nombre.toLowerCase().includes(consulta) || usr.email.toLowerCase().includes(consulta),
  );
  const mensajeVacio = consulta || rolFiltro !== "TODOS"
    ? "No se encontraron usuarios con estos filtros."
    : verDesactivados ? "No hay usuarios desactivados." : "No hay usuarios activos ni invitaciones pendientes.";

  function cambiarRol(rol: string) {
    setRolFiltro(rol);
    const params = new URLSearchParams(searchParams.toString());
    if (rol === "TODOS") params.delete("rol");
    else params.set("rol", rol);
    router.push(`${pathname}${params.toString() ? `?${params}` : ""}`);
  }

  return (
    <div className={styles.container}>
      <div className={styles.vistasEstado} role="group" aria-label="Estado de las cuentas">
        <button type="button" aria-pressed={!verDesactivados} onClick={() => setVerDesactivados(false)}>
          <UserCheck size={16} aria-hidden="true" />
          Activos y pendientes
          <span>{vigentes.length}</span>
        </button>
        <button type="button" aria-pressed={verDesactivados} onClick={() => setVerDesactivados(true)}>
          <UserX size={16} aria-hidden="true" />
          Desactivados
          <span>{desactivados.length}</span>
        </button>
      </div>
      <div className={styles.filtersBar}>
        <div className={styles.searchGroup}>
          <input
            type="search"
            className={styles.searchInput}
            placeholder="Buscar por nombre o correo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <Select
            className={styles.roleSelect}
            value={rolFiltro}
            onChange={(valor) => cambiarRol(valor)}
          >
            <option value="TODOS">Todos los roles</option>
            {ROLES_DISPONIBLES.map((r) => <option key={r.rol} value={r.rol}>{r.label}</option>)}
          </Select>
        </div>

        <button
          type="button"
          className={styles.primaryButton}
          onClick={() => setIsNewModalOpen(true)}
        >
          <span>+</span>
          <span>Invitar usuario</span>
        </button>
      </div>

      {error && (
        <div className={shared.inlineWarning} role="alert">
          {error}
        </div>
      )}

      {aviso && (
        <div className={aviso.enviado ? styles.avisoExito : shared.inlineWarning} role={aviso.enviado ? "status" : "alert"}>
          {aviso.texto}
        </div>
      )}

      <UsuariosTable
        key={String(verDesactivados)}
        usuarios={filteredUsuarios}
        mensajeVacio={mensajeVacio}
        onEdit={(usr) => setEditingUser(usr)}
        onCorreo={(usr) => { setAviso(null); setCorreoUsuario(usr); }}
        onChangePassword={(usr) => setPasswordUser(usr)}
        onViewProfile={(usr) => setViewingUser(usr)}
        onToggleEstado={(usr) => {
          setErrorEstado(null);
          setCambioEstado(usr);
        }}
      />

      <ModalNuevoUsuario
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        onInvitado={(usuario) => setAviso({
          enviado: usuario.correoEnviado,
          texto: usuario.correoEnviado
            ? "Invitación enviada a " + usuario.email + "."
            : "La cuenta quedó pendiente, pero el correo no se pudo enviar. Usa Reenviar invitación.",
        })}
      />

      {correoUsuario && (
        <ModalCorreoUsuario
          key={correoUsuario.id}
          usuario={correoUsuario}
          onClose={() => setCorreoUsuario(null)}
          onEnviado={(texto) => {
            setAviso({ enviado: true, texto });
            setCorreoUsuario(null);
          }}
        />
      )}

      {editingUser !== null && (
        <ModalEditarUsuario
          key={editingUser.id}
          isOpen={true}
          usuario={editingUser}
          onClose={() => setEditingUser(null)}
        />
      )}

      <ModalCambiarPassword
        isOpen={passwordUser !== null}
        usuario={passwordUser}
        onClose={() => setPasswordUser(null)}
      />

      <ModalDetalleUsuario
        isOpen={viewingUser !== null}
        usuario={viewingUser}
        onClose={() => setViewingUser(null)}
        onEdit={(usr) => {
          setViewingUser(null);
          setEditingUser(usr);
        }}
      />

      <ModalConfirmacion
        isOpen={cambioEstado !== null}
        onClose={() => setCambioEstado(null)}
        onConfirm={handleConfirmarCambioEstado}
        title={cambioEstado?.activo ? "Desactivar usuario" : "Reactivar usuario"}
        description={
          <>
            {cambioEstado?.activo
              ? `${cambioEstado.nombre} dejará de poder iniciar sesión. Su historial se conserva.`
              : `${cambioEstado?.nombre} volverá a poder iniciar sesión.`}
            {errorEstado && <p role="alert">{errorEstado}</p>}
          </>
        }
        confirmText={cambioEstado?.activo ? "Desactivar" : "Reactivar"}
        variant={cambioEstado?.activo ? "danger" : "success"}
        isPending={isChangingEstado}
      />
    </div>
  );
}
