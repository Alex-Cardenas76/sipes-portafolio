"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Pencil, RotateCcw } from "lucide-react";
import { formatDate } from "@/lib/format/date";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/resultado";
import { puede } from "@/lib/auth/permisos";
import type { RolUsuario } from "@/lib/auth/roles";
import { useTableState } from "@/lib/useTableState";
import { Pagination } from "@/components/ui/table/Pagination";
import { SortableTh } from "@/components/ui/table/SortableTh";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";
import shared from "@/components/ui/table/tableShared.module.css";
import type { Cliente, ContactoCliente, TipoCliente } from "@/lib/clientes/types";
import {
  actionActivarCliente,
  actionDesactivarCliente,
} from "../actions/clientes.actions";
import { ModalEditarCliente } from "./ModalEditarCliente";
import styles from "./clientes.module.css";

interface ClientesTableProps {
  clientes: Cliente[];
  rol: RolUsuario | null;
  error?: string | null;
}

const TIPO_MAP: Record<TipoCliente, { badge: string; label: string }> = {
  COLEGIO: { badge: `${styles.badge} ${styles.badgeColegio}`, label: "Colegio" },
  PROMOCION: { badge: `${styles.badge} ${styles.badgePromocion}`, label: "Promoción" },
  CLUB: { badge: `${styles.badge} ${styles.badgeClub}`, label: "Club" },
  EMPRESA: { badge: `${styles.badge} ${styles.badgeEmpresa}`, label: "Empresa" },
  PARTICULAR: { badge: `${styles.badge} ${styles.badgeParticular}`, label: "Particular" },
};

function getContactoPrincipal(cliente: Cliente): ContactoCliente | undefined {
  return cliente.contactos.find((c) => c.esPrincipal) ?? cliente.contactos[0];
}

export function ClientesTable({ clientes, rol, error }: ClientesTableProps) {
  const table = useTableState<Cliente>(clientes);
  const router = useRouter();
  const offset = (table.page - 1) * table.pageSize;

  const [clienteAEditar, setClienteAEditar] = useState<Cliente | null>(null);
  const [clienteAAlternar, setClienteAAlternar] = useState<Cliente | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const puedeEditar = puede(rol, "cliente.escribir");
  const puedeAlternar = puede(rol, "cliente.activarDesactivar");

  function handleConfirmarAlternar() {
    if (!clienteAAlternar) return;
    const cliente = clienteAAlternar;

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

      setClienteAAlternar(null);
    });
  }

  return (
    <>
      {(error || errorAccion) && (
        <div className={shared.inlineWarning} role="alert">
          {errorAccion || error}
        </div>
      )}

      {clientes.length === 0 ? (
        <div className={styles.tableCard}>
          <div className={styles.emptyState}>
            No se encontraron clientes ni organizaciones registradas con los filtros
            seleccionados.
          </div>
        </div>
      ) : (
        <div className={styles.tableCard}>
          <div className={styles.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.colIndex}>#</th>
                  <SortableTh<Cliente> label="Organización / Cliente" sortKey="nombreFacturacion" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} />
                  <SortableTh<Cliente> label="Tipo" sortKey="tipo" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} width={140} />
                  <SortableTh<Cliente> label="Distrito / Provincia" sortKey="distrito" activeKey={table.sortKey} dir={table.sortDir} onSort={table.toggleSort} width={160} />
                  <th style={{ width: "140px" }}>Contacto Principal</th>
                  <th style={{ width: "130px" }}>Registrado</th>
                  <th style={{ width: "200px", textAlign: "right" }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {table.sortedRows.map((cliente, index) => {
                  const principal = getContactoPrincipal(cliente);
                  return (
                    <tr
                      key={cliente.id}
                      className={cliente.activo ? undefined : styles.rowInactivo}
                    >
                      <td className={styles.colIndex}>{offset + index + 1}</td>
                      <td>
                        <Link
                          href={`/clientes/${cliente.id}`}
                          className={styles.clientNameLink}
                          title="Ver ficha técnica e historial"
                        >
                          {cliente.nombreFacturacion}
                        </Link>
                        {!cliente.activo && (
                          <span className={styles.badgeInactivo}>Inactivo</span>
                        )}
                      </td>
                      <td>
                        <span className={TIPO_MAP[cliente.tipo]?.badge ?? styles.badge}>
                          {TIPO_MAP[cliente.tipo]?.label ?? cliente.tipo}
                        </span>
                      </td>
                      <td>{cliente.distrito || cliente.provincia || "—"}</td>
                      <td>{principal?.telefono || principal?.email || "—"}</td>
                      <td style={{ color: "#64748b", fontSize: "0.82rem" }} suppressHydrationWarning>
                        {formatDate(cliente.creadoEn)}
                      </td>
                      <td>
                        <div className={styles.actionsCell}>
                          <Link href={`/clientes/${cliente.id}`} className={styles.actionBtnView}>
                            Ver Ficha
                          </Link>
                          {puedeEditar && (
                            <button
                              type="button"
                              className={styles.actionBtnEdit}
                              onClick={() => setClienteAEditar(cliente)}
                              title={`Editar ${cliente.nombreFacturacion}`}
                              aria-label={`Editar ${cliente.nombreFacturacion}`}
                            >
                              <Pencil size={13} />
                            </button>
                          )}
                          {puedeAlternar && (
                            <button
                              type="button"
                              className={
                                cliente.activo
                                  ? styles.actionBtnDanger
                                  : styles.actionBtnActivate
                              }
                              onClick={() => {
                                setErrorAccion(null);
                                setClienteAAlternar(cliente);
                              }}
                              title={
                                cliente.activo
                                  ? `Desactivar ${cliente.nombreFacturacion}`
                                  : `Reactivar ${cliente.nombreFacturacion}`
                              }
                              aria-label={
                                cliente.activo
                                  ? `Desactivar ${cliente.nombreFacturacion}`
                                  : `Reactivar ${cliente.nombreFacturacion}`
                              }
                            >
                              {cliente.activo ? (
                                <Ban size={13} />
                              ) : (
                                <RotateCcw size={13} />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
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
      )}

      {clienteAEditar && (
        <ModalEditarCliente
          isOpen={Boolean(clienteAEditar)}
          onClose={() => setClienteAEditar(null)}
          cliente={clienteAEditar}
        />
      )}

      <ModalConfirmacion
        isOpen={Boolean(clienteAAlternar)}
        onClose={() => setClienteAAlternar(null)}
        onConfirm={handleConfirmarAlternar}
        title={clienteAAlternar?.activo ? "Desactivar Cliente" : "Reactivar Cliente"}
        description={
          clienteAAlternar
            ? clienteAAlternar.activo
              ? `¿Deseas desactivar a ${clienteAAlternar.nombreFacturacion}? Dejará de aparecer en el listado y no admitirá pedidos nuevos. Sus pedidos se conservan.`
              : `¿Deseas reactivar a ${clienteAAlternar.nombreFacturacion}? Volverá a aparecer en el listado y podrá recibir pedidos nuevos.`
            : ""
        }
        confirmText={clienteAAlternar?.activo ? "Desactivar" : "Reactivar"}
        variant={clienteAAlternar?.activo ? "danger" : "success"}
        isPending={isPending}
      />
    </>
  );
}
