"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Pencil, Plus, RotateCcw, ShieldCheck } from "lucide-react";
import { formatDate } from "@/lib/format/date";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/resultado";
import { puede } from "@/lib/auth/permisos";
import type { RolUsuario } from "@/lib/auth/roles";
import type { ClienteDetalle, ContactoCliente, TipoCliente } from "@/lib/clientes/types";
import { EstadoPedidoBadge } from "@/components/ui/EstadoPedidoBadge/EstadoPedidoBadge";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";
import {
  actionActivarCliente,
  actionDesactivarCliente,
  actionVerificarRepresentacion,
} from "../actions/clientes.actions";
import { ModalContacto } from "./ModalContacto";
import { ModalEditarCliente } from "./ModalEditarCliente";
import styles from "./clientes.module.css";

interface ClienteDetalleViewProps {
  cliente: ClienteDetalle;
  rol: RolUsuario | null;
}

function getBadgeClass(tipo: TipoCliente): string {
  switch (tipo) {
    case "COLEGIO":
      return `${styles.badge} ${styles.badgeColegio}`;
    case "PROMOCION":
      return `${styles.badge} ${styles.badgePromocion}`;
    case "CLUB":
      return `${styles.badge} ${styles.badgeClub}`;
    case "EMPRESA":
      return `${styles.badge} ${styles.badgeEmpresa}`;
    case "PARTICULAR":
    default:
      return `${styles.badge} ${styles.badgeParticular}`;
  }
}

function getTipoLabel(tipo: TipoCliente): string {
  switch (tipo) {
    case "COLEGIO":
      return "Colegio";
    case "PROMOCION":
      return "Promoción";
    case "CLUB":
      return "Club";
    case "EMPRESA":
      return "Empresa";
    case "PARTICULAR":
      return "Particular";
    default:
      return tipo;
  }
}

export function ClienteDetalleView({ cliente, rol }: ClienteDetalleViewProps) {
  const router = useRouter();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [contactoModalAbierto, setContactoModalAbierto] = useState(false);
  const [contactoAEditar, setContactoAEditar] = useState<ContactoCliente | null>(null);
  const [contactoAVerificar, setContactoAVerificar] = useState<ContactoCliente | null>(null);
  const [confirmarAlternar, setConfirmarAlternar] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const puedeEditar = puede(rol, "cliente.escribir");
  const puedeAlternar = puede(rol, "cliente.activarDesactivar");
  const puedeVerificar = puede(rol, "cliente.verificarRepresentacion");

  const totalPedidos = cliente.pedidos.length;
  const pedidosEnCurso = cliente.pedidos.filter(
    (pedido) => pedido.estado !== "ENTREGADO" && pedido.estado !== "CANCELADO",
  ).length;
  const pedidosCompletados = cliente.pedidos.filter(
    (pedido) => pedido.estado === "ENTREGADO",
  ).length;

  function abrirNuevoContacto() {
    setErrorAccion(null);
    setContactoAEditar(null);
    setContactoModalAbierto(true);
  }

  function abrirEditarContacto(contacto: ContactoCliente) {
    setErrorAccion(null);
    setContactoAEditar(contacto);
    setContactoModalAbierto(true);
  }

  function cerrarModalContacto() {
    setContactoModalAbierto(false);
    setContactoAEditar(null);
  }

  function handleConfirmarAlternar() {
    setErrorAccion(null);
    startTransition(async () => {
      const res = cliente.activo
        ? await actionDesactivarCliente(cliente.id)
        : await actionActivarCliente(cliente.id);

      if (!res.ok) {
        if (res.sesionExpirada) {
          router.push(RUTA_SESION_EXPIRADA);
          return;
        }
        setErrorAccion(res.error || "No se pudo actualizar el cliente.");
        return;
      }

      setConfirmarAlternar(false);
    });
  }

  function handleConfirmarVerificacion() {
    if (!contactoAVerificar) return;
    const contacto = contactoAVerificar;

    setErrorAccion(null);
    startTransition(async () => {
      const res = await actionVerificarRepresentacion(cliente.id, contacto.id);

      if (!res.ok) {
        if (res.sesionExpirada) {
          router.push(RUTA_SESION_EXPIRADA);
          return;
        }
        setErrorAccion(res.error || "No se pudo verificar la representación.");
        return;
      }

      setContactoAVerificar(null);
    });
  }

  return (
    <div>
      <Link href="/clientes" className="backLink">
        ← Volver al directorio de clientes
      </Link>

      {errorAccion && (
        <div className={styles.errorBanner} role="alert">
          {errorAccion}
        </div>
      )}

      <header className="pageHeader">
        <div>
          <h1 style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            {cliente.nombreFacturacion}
            <span className={getBadgeClass(cliente.tipo)} style={{ fontSize: "0.72rem" }}>
              {getTipoLabel(cliente.tipo)}
            </span>
            {!cliente.activo && (
              <span className={styles.badgeInactivo}>Inactivo</span>
            )}
          </h1>
          <p>Ficha técnica e historial consolidado de pedidos</p>
        </div>

        <div className={styles.headerActions}>
          {puedeEditar && (
            <button
              type="button"
              className="primaryButton"
              onClick={() => setIsEditModalOpen(true)}
            >
              Editar Datos
            </button>
          )}
          {puedeAlternar && (
            <button
              type="button"
              className={styles.btnAlternar}
              onClick={() => setConfirmarAlternar(true)}
            >
              {cliente.activo ? <Ban size={14} /> : <RotateCcw size={14} />}
              {cliente.activo ? "Desactivar" : "Reactivar"}
            </button>
          )}
        </div>
      </header>

      <div className={styles.detailKpiGrid}>
        <div className={styles.detailKpiCard}>
          <span className={styles.detailKpiLabel}>Total de Pedidos</span>
          <span className={styles.detailKpiValue}>{totalPedidos}</span>
        </div>
        <div className={styles.detailKpiCard}>
          <span className={styles.detailKpiLabel}>En Proceso</span>
          <span className={styles.detailKpiValue} style={{ color: "var(--sky-dark)" }}>
            {pedidosEnCurso}
          </span>
        </div>
        <div className={styles.detailKpiCard}>
          <span className={styles.detailKpiLabel}>Entregados / Cerrados</span>
          <span className={styles.detailKpiValue} style={{ color: "#16a34a" }}>
            {pedidosCompletados}
          </span>
        </div>
      </div>

      <div className={styles.fichaCuerpo}>
        <div className={styles.fichaPrincipal}>
        <div className={styles.tableCard}>
          <div style={{ padding: "10px 14px", borderBottom: "1px solid var(--border-soft)" }}>
            <h2 className={styles.detailInfoTitle} style={{ margin: 0, border: "none", padding: 0 }}>
              Historial de Pedidos de la Organización ({totalPedidos})
            </h2>
          </div>

          {totalPedidos === 0 ? (
            <div className={styles.emptyState}>
              Esta organización aún no tiene órdenes de pedido registradas en SIPES.
            </div>
          ) : (
            <div className={styles.tableScroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th className={styles.colIndex}>#</th>
                    <th style={{ minWidth: "160px" }}>Código de Pedido</th>
                    <th style={{ width: "160px" }}>Estado Actual</th>
                    <th style={{ width: "150px" }}>Fecha de Registro</th>
                    <th style={{ width: "170px" }}>Fecha de Entrega</th>
                    <th style={{ width: "130px", textAlign: "right" }}>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {cliente.pedidos.map((pedido, index) => (
                    <tr key={pedido.id}>
                      <td className={styles.colIndex}>{index + 1}</td>
                      <td>
                        <Link
                          href={`/pedidos/${pedido.codigo || pedido.id}`}
                          className={styles.pedidoCodeLink}
                        >
                          {pedido.codigo || pedido.id.slice(0, 10)}
                        </Link>
                      </td>
                      <td>
                        <EstadoPedidoBadge estado={pedido.estado} size="md" />
                      </td>
                      <td suppressHydrationWarning>{formatDate(pedido.fechaPedido)}</td>
                      <td suppressHydrationWarning>{formatDate(pedido.fechaCompromiso)}</td>
                      <td style={{ textAlign: "right" }}>
                        <Link
                          href={`/pedidos/${pedido.codigo || pedido.id}`}
                          className={styles.actionBtnView}
                        >
                          Ver Ficha →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        </div>
        <aside className={styles.fichaLateral} aria-label="Datos del cliente y contactos">
        <div className={styles.detailInfoCard}>
          <h2 className={styles.detailInfoTitle}>Documento y Facturación</h2>
          <div className={styles.detailInfoGrid}>
            <div className={styles.detailInfoItem}>
              <span className={styles.detailInfoLabel}>{cliente.tipoDocumento}</span>
              <span className={styles.detailInfoVal}>{cliente.numeroDocumento ?? "No registrado"}</span>
            </div>
            {cliente.nombreComercial && (
              <div className={styles.detailInfoItem}>
                <span className={styles.detailInfoLabel}>Nombre Comercial</span>
                <span className={styles.detailInfoVal}>{cliente.nombreComercial}</span>
              </div>
            )}
            <div className={styles.detailInfoItem}>
              <span className={styles.detailInfoLabel}>Fecha de Alta en Sistema</span>
              <span className={styles.detailInfoVal} suppressHydrationWarning>
                {formatDate(cliente.creadoEn)}
              </span>
            </div>
            <div className={styles.detailInfoItem}>
              <span className={styles.detailInfoLabel}>Estado</span>
              <span className={styles.detailInfoVal}>
                {cliente.activo ? "Activo" : "Inactivo"}
              </span>
            </div>
          </div>
        </div>

        <div className={styles.detailInfoCard}>
          <h2 className={styles.detailInfoTitle}>Dirección</h2>
          <div className={styles.detailInfoGrid}>
            <div className={styles.detailInfoItem}>
              <span className={styles.detailInfoLabel}>Dirección</span>
              <span className={styles.detailInfoVal}>{cliente.direccion || "No especificada"}</span>
            </div>
            <div className={styles.detailInfoItem}>
              <span className={styles.detailInfoLabel}>Distrito</span>
              <span className={styles.detailInfoVal}>{cliente.distrito || "No especificado"}</span>
            </div>
            <div className={styles.detailInfoItem}>
              <span className={styles.detailInfoLabel}>Provincia</span>
              <span className={styles.detailInfoVal}>{cliente.provincia || "No especificada"}</span>
            </div>
            <div className={styles.detailInfoItem}>
              <span className={styles.detailInfoLabel}>Departamento</span>
              <span className={styles.detailInfoVal}>{cliente.departamento || "No especificado"}</span>
            </div>
          </div>
          {cliente.observaciones && (
            <p className={styles.detailObservaciones}>{cliente.observaciones}</p>
          )}
        </div>

        <div className={styles.detailInfoCard}>
          <div className={styles.contactosHeader}>
            <h2 className={styles.detailInfoTitle} style={{ margin: 0, border: "none", padding: 0 }}>
              Contactos {cliente.contactos.length === 0 ? "(sin contactos registrados)" : ""}
            </h2>
            {puedeEditar && (
              <button
                type="button"
                className={styles.btnAddContacto}
                onClick={abrirNuevoContacto}
              >
                <Plus size={14} /> Agregar contacto
              </button>
            )}
          </div>

          <div className={styles.detailContactosList}>
            {cliente.contactos.map((contacto) => (
              <div key={contacto.id} className={styles.detailContactoItem}>
                <div className={styles.detailContactoNombre}>
                  {contacto.nombreCompleto}
                  {contacto.esPrincipal && (
                    <span className={styles.principalTag}>Principal</span>
                  )}
                  {contacto.esRepresentanteLegal && (
                    <span className={styles.representanteTag}>Representante legal</span>
                  )}
                  {contacto.esRepresentanteLegal &&
                    (contacto.representacionVerificada ? (
                      <span className={styles.verificadoTag}>Verificado</span>
                    ) : (
                      <span className={styles.pendienteTag}>Sin verificar</span>
                    ))}
                </div>
                {contacto.cargo && (
                  <span className={styles.detailContactoMeta}>{contacto.cargo}</span>
                )}
                <span className={styles.detailContactoMeta}>
                  {[contacto.telefono, contacto.email].filter(Boolean).join(" · ") ||
                    "Sin datos de contacto"}
                </span>
                {contacto.tipoDocumento && contacto.numeroDocumento && (
                  <span className={styles.detailContactoMeta}>
                    {contacto.tipoDocumento} {contacto.numeroDocumento}
                  </span>
                )}
                {contacto.representacionVerificadaEn && (
                  <span className={styles.detailContactoMeta} suppressHydrationWarning>
                    Representación verificada el {formatDate(contacto.representacionVerificadaEn)}
                  </span>
                )}
                <div className={styles.contactoAcciones}>
                  {puedeEditar && (
                    <button
                      type="button"
                      className={styles.actionBtnEdit}
                      onClick={() => abrirEditarContacto(contacto)}
                    >
                      <Pencil size={13} /> Editar
                    </button>
                  )}
                  {puedeVerificar &&
                    contacto.esRepresentanteLegal &&
                    !contacto.representacionVerificada && (
                      <button
                        type="button"
                        className={styles.actionBtnActivate}
                        onClick={() => setContactoAVerificar(contacto)}
                      >
                        <ShieldCheck size={13} /> Verificar representación
                      </button>
                    )}
                </div>
              </div>
            ))}
          </div>
        </div>
        </aside>
      </div>

      {isEditModalOpen && (
        <ModalEditarCliente
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          cliente={cliente}
        />
      )}

      {contactoModalAbierto && (
        <ModalContacto
          isOpen={contactoModalAbierto}
          onClose={cerrarModalContacto}
          clienteId={cliente.id}
          contacto={contactoAEditar}
        />
      )}

      <ModalConfirmacion
        isOpen={confirmarAlternar}
        onClose={() => setConfirmarAlternar(false)}
        onConfirm={handleConfirmarAlternar}
        title={cliente.activo ? "Desactivar Cliente" : "Reactivar Cliente"}
        description={
          cliente.activo
            ? `¿Deseas desactivar a ${cliente.nombreFacturacion}? Dejará de aparecer en el listado y no admitirá pedidos nuevos. Sus pedidos se conservan.`
            : `¿Deseas reactivar a ${cliente.nombreFacturacion}? Volverá a aparecer en el listado y podrá recibir pedidos nuevos.`
        }
        confirmText={cliente.activo ? "Desactivar" : "Reactivar"}
        variant={cliente.activo ? "danger" : "success"}
        isPending={isPending}
      />

      <ModalConfirmacion
        isOpen={Boolean(contactoAVerificar)}
        onClose={() => setContactoAVerificar(null)}
        onConfirm={handleConfirmarVerificacion}
        title="Verificar representación legal"
        description={
          contactoAVerificar
            ? `Confirmas que ${contactoAVerificar.nombreCompleto} es representante legal de ${cliente.nombreFacturacion}. La verificación queda registrada a tu nombre.`
            : ""
        }
        confirmText="Verificar"
        variant="success"
        isPending={isPending}
      />
    </div>
  );
}
