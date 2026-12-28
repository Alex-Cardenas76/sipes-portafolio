"use client";

import { useEffect, useState, useTransition } from "react";
import { AlertCircle, CheckCircle2, Edit2, Plus, Trash2, User, Users, X } from "lucide-react";
import { actionEliminarParticipante } from "../actions/lista-prendas.actions";
import type {
  GrupoRespuesta,
  ParticipanteEnGrupoRespuesta,
} from "../api/lista-prendas.api";
import { useSesionExpirada } from "../hooks/useSesionExpirada";
import styles from "./lista-prendas.module.css";

interface ParticipantesTableProps {
  pedidoId: string;
  grupos: GrupoRespuesta[];
  grupoSeleccionadoId?: string | null;
  bloqueCerrado: boolean;
  puedeEscribir: boolean;
  participanteEnfocadoId?: string | null;
  onEditarParticipante: (p: { id: string; nombrePersona: string; grupoId: string }) => void;
  onAgregarPrenda: (participante: ParticipanteEnGrupoRespuesta, grupo: GrupoRespuesta) => void;
  onRefrescar?: () => void;
}

export function ParticipantesTable({
  pedidoId,
  grupos,
  grupoSeleccionadoId,
  bloqueCerrado,
  puedeEscribir,
  participanteEnfocadoId,
  onEditarParticipante,
  onAgregarPrenda,
  onRefrescar,
}: ParticipantesTableProps) {
  const [participanteAEliminar, setParticipanteAEliminar] = useState<{ id: string; nombre: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const redirigirSiSesionExpirada = useSesionExpirada();
  const mostrarGrupo = !grupoSeleccionadoId;
  const mostrarAcciones = puedeEscribir && !bloqueCerrado;

  // Filtrar o aplanar participantes
  const gruposFiltrados = grupoSeleccionadoId
    ? grupos.filter((g) => g.id === grupoSeleccionadoId)
    : grupos;

  const filas: Array<{
    participante: ParticipanteEnGrupoRespuesta;
    grupo: GrupoRespuesta;
  }> = [];

  for (const g of gruposFiltrados) {
    for (const p of g.participantes ?? []) {
      filas.push({ participante: p, grupo: g });
    }
  }

  useEffect(() => {
    if (!participanteEnfocadoId) return;

    const elemento = document.getElementById(
      `participante-${participanteEnfocadoId}`,
    );
    elemento?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [participanteEnfocadoId, filas.length]);

  function confirmarEliminar() {
    if (!participanteAEliminar) return;
    startTransition(async () => {
      const res = await actionEliminarParticipante(pedidoId, participanteAEliminar.id);
      if (redirigirSiSesionExpirada(res)) return;

      if (res.ok) {
        setParticipanteAEliminar(null);
        onRefrescar?.();
      }
    });
  }

  if (filas.length === 0) {
    return (
      <div className={styles.emptyState}>
        <Users className={styles.emptyIcon} />
        <p>No se encontraron participantes en este grupo.</p>
        {puedeEscribir && !bloqueCerrado && (
          <span className={styles.hintText}>
            Usa el botón &quot;Nuevo participante&quot; o &quot;Carga masiva&quot; para registrar personas.
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={styles.tableContainer}>
      <table className={`${styles.table} ${styles.participantesTable}`}>
        <thead>
          <tr>
            <th scope="col" className={`${styles.th} ${styles.participanteNumero}`} aria-label="Número de fila">N.º</th>
            <th scope="col" className={styles.th}>Participante</th>
            {mostrarGrupo && <th scope="col" className={styles.th}>Grupo</th>}
            <th scope="col" className={styles.th}>Prendas</th>
            <th scope="col" className={styles.th}>Estado</th>
            {mostrarAcciones && <th scope="col" className={`${styles.th} ${styles.participanteColumnaAcciones}`}>Acciones</th>}
          </tr>
        </thead>
        <tbody>
          {filas.map(({ participante: p, grupo: g }, indice) => {
            const prendas = p.prendas ?? [];
            const tienePrendas = prendas.length > 0;
            const totalDetalles = prendas.reduce((suma, pr) => suma + pr.personalizaciones.length, 0);
            const totalCambios = prendas.reduce((suma, pr) => suma + pr.excepciones.length, 0);
            const tieneIncompletas = prendas.some(
              (pr) => !pr.tallaId || !pr.numero?.trim() || !pr.nombreEnPrenda?.trim() || !pr.disenoId,
            );

            return (
              <tr
                id={`participante-${p.id}`}
                key={p.id}
                className={`${styles.tr} ${!tienePrendas ? styles.trSinPrendas : tieneIncompletas ? styles.trIncomplete : ""}`}
                style={
                  participanteEnfocadoId === p.id
                    ? { outline: "3px solid #2563eb", outlineOffset: "-3px" }
                    : undefined
                }
              >
                <td className={`${styles.td} ${styles.participanteNumero}`}>{indice + 1}</td>
                <td className={styles.td}>
                  <div className={styles.participanteNombre}>
                    <User size={16} aria-hidden />
                    <strong>{p.nombrePersona}</strong>
                  </div>
                </td>
                {mostrarGrupo && (
                  <td className={styles.td}>
                    <span className={`${styles.badge} ${styles.badgeDefault} ${styles.participanteGrupo}`}>
                      {g.nombre}
                    </span>
                  </td>
                )}
                <td className={styles.td}>
                  <span style={{ fontWeight: 600 }}>{prendas.length}</span>{" "}
                  {prendas.length === 1 ? "prenda" : "prendas"}
                  {(totalDetalles > 0 || totalCambios > 0) && (
                    <span className={styles.resumenDetalles}>
                      {[
                        totalDetalles > 0 && `${totalDetalles} ${totalDetalles === 1 ? "detalle" : "detalles"}`,
                        totalCambios > 0 && `${totalCambios} ${totalCambios === 1 ? "cambio" : "cambios"}`,
                      ].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </td>
                <td className={styles.td}>
                  {!tienePrendas ? (
                    <span className={`${styles.badge} ${styles.badgeDanger}`}>
                      <AlertCircle size={14} /> Sin prendas asignadas
                    </span>
                  ) : tieneIncompletas ? (
                    <span className={`${styles.badge} ${styles.badgeWarning}`}>
                      <AlertCircle size={14} /> Faltan datos en prendas
                    </span>
                  ) : (
                    <span className={`${styles.badge} ${styles.badgeSuccess}`}>
                      <CheckCircle2 size={14} /> Datos completos
                    </span>
                  )}
                </td>
                {mostrarAcciones && (
                  <td className={styles.td}>
                    <div className={`${styles.actionsCell} ${styles.participanteAcciones}`}>
                      <button
                        type="button"
                        className={`${styles.btnOutline} ${styles.btnSm} ${styles.participanteAgregarPrenda}`}
                        onClick={() => onAgregarPrenda(p, g)}
                        aria-label={`Agregar prenda a ${p.nombrePersona}`}
                      >
                        <Plus size={14} aria-hidden /> Prenda
                      </button>
                      <button
                        type="button"
                        className={styles.btnIcon}
                        onClick={() =>
                          onEditarParticipante({
                            id: p.id,
                            nombrePersona: p.nombrePersona,
                            grupoId: g.id,
                          })
                        }
                        title="Editar nombre"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        type="button"
                        className={styles.btnIcon}
                        style={{ color: "#ef4444" }}
                        onClick={() =>
                          setParticipanteAEliminar({
                            id: p.id,
                            nombre: p.nombrePersona,
                          })
                        }
                        title="Eliminar participante y sus prendas"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Modal de confirmación de eliminación */}
      {participanteAEliminar && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Eliminar participante</h2>
              <button
                type="button"
                className={styles.btnIcon}
                onClick={() => setParticipanteAEliminar(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className={styles.modalBody}>
              <p style={{ margin: 0 }}>
                ¿Estás seguro de que deseas eliminar a{" "}
                <strong>{participanteAEliminar.nombre}</strong>?
              </p>
              <span className={styles.hintText}>
                También se eliminarán sus prendas y las excepciones y personalizaciones de cada una.
              </span>
            </div>
            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.btnOutline}
                onClick={() => setParticipanteAEliminar(null)}
                disabled={isPending}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={styles.btnDanger}
                onClick={confirmarEliminar}
                disabled={isPending}
              >
                {isPending ? "Eliminando..." : "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
