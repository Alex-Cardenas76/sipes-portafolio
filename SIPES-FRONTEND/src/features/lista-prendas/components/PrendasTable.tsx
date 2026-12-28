"use client";

import { useEffect, useState, useTransition } from "react";
import {
  Edit2,
  Layers,
  Palette,
  Shield,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { actionEliminarPrenda } from "../actions/lista-prendas.actions";
import type {
  DisenoRespuesta,
  GrupoRespuesta,
  PrendaEnGrupoRespuesta,
} from "../api/lista-prendas.api";
import { CODIGO_ATRIBUTO_CORTE } from "@/lib/catalogos/corteGrupo";
import type { AtributoCatalogo, TallaCatalogo, TipoProductoCatalogo } from "@/lib/catalogos/types";
import { valorDelDiseno } from "../utils/valorDiseno";
import { NumeroRapido, TallaRapida } from "./CeldasEdicionRapida";
import { useSesionExpirada } from "../hooks/useSesionExpirada";
import styles from "./lista-prendas.module.css";

/** Cuántos detalles se muestran en la celda antes de "+N más". */
const MAX_DETALLES = 2;

interface PrendasTableProps {
  pedidoId: string;
  grupos: GrupoRespuesta[];
  grupoSeleccionadoId?: string | null;
  disenos?: DisenoRespuesta[];
  tallasCatalogo?: TallaCatalogo[];
  tiposProducto?: TipoProductoCatalogo[];
  atributosCatalogo: AtributoCatalogo[];
  bloqueCerrado: boolean;
  puedeEscribir: boolean;
  prendaEnfocadaId?: string | null;
  onEditarPrenda: (prenda: PrendaEnGrupoRespuesta, grupo: GrupoRespuesta) => void;
  onGestionarExcepciones: (prenda: PrendaEnGrupoRespuesta, grupo: GrupoRespuesta) => void;
  onGestionarPersonalizaciones: (prenda: PrendaEnGrupoRespuesta, grupo: GrupoRespuesta) => void;
  onVerValoresEfectivos: (prenda: PrendaEnGrupoRespuesta) => void;
  onRefrescar?: () => void;
}

export function PrendasTable({
  pedidoId,
  grupos,
  grupoSeleccionadoId,
  disenos = [],
  tallasCatalogo = [],
  tiposProducto = [],
  atributosCatalogo,
  bloqueCerrado,
  puedeEscribir,
  prendaEnfocadaId,
  onEditarPrenda,
  onGestionarExcepciones,
  onGestionarPersonalizaciones,
  onVerValoresEfectivos,
  onRefrescar,
}: PrendasTableProps) {
  const [prendaAEliminar, setPrendaAEliminar] = useState<{ id: string; desc: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const redirigirSiSesionExpirada = useSesionExpirada();
  const editable = puedeEscribir && !bloqueCerrado;
  const productosPorId = new Map(tiposProducto.map((producto) => [producto.id, producto.nombre]));
  const valoresCorte = atributosCatalogo.find((atributo) => atributo.codigo === CODIGO_ATRIBUTO_CORTE)?.valores ?? [];
  const cortesPorId = new Map(valoresCorte.map((valor) => [valor.id, valor.etiqueta]));

  const gruposFiltrados = grupoSeleccionadoId
    ? grupos.filter((g) => g.id === grupoSeleccionadoId)
    : grupos;

  const filas: Array<{
    prenda: PrendaEnGrupoRespuesta;
    participanteNombre: string;
    grupo: GrupoRespuesta;
  }> = [];

  for (const g of gruposFiltrados) {
    for (const part of g.participantes ?? []) {
      for (const pr of part.prendas ?? []) {
        filas.push({
          prenda: pr,
          participanteNombre: part.nombrePersona,
          grupo: g,
        });
      }
    }
  }

  useEffect(() => {
    if (!prendaEnfocadaId) return;

    const elemento = document.getElementById(`prenda-${prendaEnfocadaId}`);
    elemento?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [prendaEnfocadaId, filas.length]);

  function confirmarEliminar() {
    if (!prendaAEliminar) return;
    startTransition(async () => {
      const res = await actionEliminarPrenda(pedidoId, prendaAEliminar.id);
      if (redirigirSiSesionExpirada(res)) return;

      if (res.ok) {
        setPrendaAEliminar(null);
        onRefrescar?.();
      }
    });
  }

  if (filas.length === 0) {
    return (
      <div className={styles.emptyState}>
        <Tag className={styles.emptyIcon} />
        <p>No se encontraron prendas registradas en este grupo.</p>
        {puedeEscribir && !bloqueCerrado && (
          <span className={styles.hintText}>
            Agrega participantes y prendas, o utiliza la Carga Masiva para importarlas de Excel.
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={styles.tableContainer}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th className={styles.th}>Nombre en prenda</th>
            <th className={styles.th} aria-label="Número de prenda">N.º</th>
            <th className={styles.th}>Participante</th>
            {!grupoSeleccionadoId && <th className={styles.th}>Grupo</th>}
            <th className={styles.th}>Diseño</th>
            <th className={styles.th}>Talla</th>
            <th className={styles.th}>Tipo</th>
            <th className={styles.th}>Excepciones</th>
            <th className={styles.th}>Personaliz.</th>
            <th className={styles.th} style={{ textAlign: "right" }}>
              Acciones
            </th>
          </tr>
        </thead>
        <tbody>
          {filas.map(({ prenda: pr, participanteNombre, grupo: g }) => {
            const incompleta = !pr.tallaCodigo || !pr.numero || !pr.disenoId;
            const producto = g.productosPermitidosIds?.length
              ? productosPorId.get(pr.tipoProductoId) ?? "Producto registrado"
              : null;
            const corte = g.corteValorId === null
              ? pr.corteValorId ? cortesPorId.get(pr.corteValorId) ?? "Corte registrado" : "Corte pendiente"
              : null;
            const detallePrenda = [producto, corte].filter(Boolean).join(" · ");

            return (
              <tr
                id={`prenda-${pr.id}`}
                key={pr.id}
                className={`${styles.tr} ${incompleta ? styles.trIncomplete : ""}`}
                style={
                  prendaEnfocadaId === pr.id
                    ? { outline: "3px solid #2563eb", outlineOffset: "-3px" }
                    : undefined
                }
              >
                <td className={styles.td}>
                  <strong>{pr.nombreEnPrenda || "—"}</strong>
                  {detallePrenda && <div className={styles.hintText}>{detallePrenda}</div>}
                  {pr.observaciones && (
                    <span
                      className={styles.hintText}
                      style={{ display: "block", maxWidth: "200px" }}
                      title={pr.observaciones}
                    >
                      Obs: {pr.observaciones}
                    </span>
                  )}
                </td>
                <td className={styles.td}>
                  {editable ? (
                    <NumeroRapido key={`${pr.id}-${pr.numero ?? ""}`} pedidoId={pedidoId} prenda={pr} onGuardado={onRefrescar} />
                  ) : (
                    <strong style={{ fontSize: "1rem" }}>{pr.numero || "—"}</strong>
                  )}
                  {pr.esArquero && (
                    <span
                      className={`${styles.badge} ${styles.badgeWarning}`}
                      style={{ display: "block", marginTop: "0.125rem" }}
                    >
                      <Shield size={10} /> Arquero
                    </span>
                  )}
                </td>
                <td className={styles.td}>{participanteNombre}</td>
                {!grupoSeleccionadoId && <td className={styles.td}>
                  <span className={`${styles.badge} ${styles.badgeDefault}`}>
                    {g.nombre}
                  </span>
                </td>}
                <td className={styles.td}>
                  {pr.disenoNombre ? (
                    <div>
                      <span>{pr.disenoNombre}</span>
                      {pr.disenoTipoJugador === "ARQUERO" && (
                        <span
                          className={`${styles.badge} ${styles.badgeWarning}`}
                          style={{ marginLeft: "0.25rem", fontSize: "0.7rem" }}
                        >
                          Arquero
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className={`${styles.badge} ${styles.badgeDanger}`}>
                      Sin diseño
                    </span>
                  )}
                </td>
                <td className={styles.td}>
                  {editable ? (
                    <TallaRapida
                      key={`${pr.id}-${pr.tallaId ?? ""}`}
                      pedidoId={pedidoId}
                      prenda={pr}
                      tallas={tallasCatalogo.filter((t) => t.activo && (!t.tipoProductoId || t.tipoProductoId === pr.tipoProductoId))}
                      onGuardado={onRefrescar}
                    />
                  ) : pr.tallaCodigo ? (
                    <span>
                      {pr.tallaCodigo}
                      {pr.tallaShortCodigo && ` / Short ${pr.tallaShortCodigo}`}
                    </span>
                  ) : (
                    <span className={`${styles.badge} ${styles.badgeDanger}`}>
                      Sin talla
                    </span>
                  )}
                </td>
                <td className={styles.td}>
                  {pr.tipoPrenda === "OBSEQUIO" ? (
                    <span className={`${styles.badge} ${styles.badgePurple}`}>
                      Regalo
                    </span>
                  ) : pr.tipoPrenda === "MUESTRA" ? (
                    <span className={`${styles.badge} ${styles.badgeWarning}`}>
                      Muestra
                    </span>
                  ) : (
                    <span className={`${styles.badge} ${styles.badgeDefault}`}>
                      Venta
                    </span>
                  )}
                </td>
                <td className={styles.td}>
                  <button
                    type="button"
                    className={`${styles.badge} ${
                      pr.excepciones.length > 0
                        ? styles.badgeWarning
                        : styles.badgeDefault
                    }`}
                    style={{ cursor: "pointer", border: "none" }}
                    onClick={() => onGestionarExcepciones(pr, g)}
                    title="Ver o editar excepciones técnicas"
                  >
                    <Palette size={12} /> {pr.excepciones.length}
                  </button>
                  {pr.excepciones.length > 0 && (
                    <ul className={styles.detalleLista}>
                      {pr.excepciones.slice(0, MAX_DETALLES).map((exc) => {
                        const delDiseno = valorDelDiseno(disenos.find((d) => d.id === pr.disenoId), exc.atributoId);
                        return (
                          <li
                            key={exc.id}
                            className={styles.detalleChip}
                            title={[`${exc.atributoNombre}: ${exc.valorEtiqueta}`, delDiseno && `Diseño: ${delDiseno}`, exc.motivo && `Motivo: ${exc.motivo}`].filter(Boolean).join(" · ")}
                          >
                            <strong>{exc.atributoNombre}:</strong>{" "}
                            {delDiseno && <span className={styles.detalleAntes}>{delDiseno}</span>}
                            {delDiseno && " → "}
                            {exc.valorEtiqueta}
                          </li>
                        );
                      })}
                      {pr.excepciones.length > MAX_DETALLES && (
                        <li>
                          <button type="button" className={styles.detalleMas} onClick={() => onGestionarExcepciones(pr, g)}>
                            +{pr.excepciones.length - MAX_DETALLES} más
                          </button>
                        </li>
                      )}
                    </ul>
                  )}
                </td>
                <td className={styles.td}>
                  <button
                    type="button"
                    className={`${styles.badge} ${
                      pr.personalizaciones.length > 0
                        ? styles.badgeBlue
                        : styles.badgeDefault
                    }`}
                    style={{ cursor: "pointer", border: "none" }}
                    onClick={() => onGestionarPersonalizaciones(pr, g)}
                    title="Ver o editar personalizaciones de texto"
                  >
                    <Tag size={12} /> {pr.personalizaciones.length}
                  </button>
                  {pr.personalizaciones.length > 0 && (
                    <ul className={styles.detalleLista}>
                      {pr.personalizaciones.slice(0, MAX_DETALLES).map((per) => (
                        <li key={per.id} className={styles.detalleChip} title={`${per.ubicacionNombre}: ${per.contenido}`}>
                          <strong>{per.ubicacionNombre}:</strong> {per.contenido}
                        </li>
                      ))}
                      {pr.personalizaciones.length > MAX_DETALLES && (
                        <li>
                          <button type="button" className={styles.detalleMas} onClick={() => onGestionarPersonalizaciones(pr, g)}>
                            +{pr.personalizaciones.length - MAX_DETALLES} más
                          </button>
                        </li>
                      )}
                    </ul>
                  )}
                </td>
                <td className={styles.td}>
                  <div className={styles.actionsCell}>
                    <button
                      type="button"
                      className={styles.btnIcon}
                      onClick={() => onVerValoresEfectivos(pr)}
                      title="Consultar valores efectivos (Diseño vs Excepciones)"
                    >
                      <Layers size={16} />
                    </button>
                    {puedeEscribir && !bloqueCerrado && (
                      <>
                        <button
                          type="button"
                          className={styles.btnIcon}
                          onClick={() => onEditarPrenda(pr, g)}
                          title="Editar prenda"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          type="button"
                          className={styles.btnIcon}
                          style={{ color: "#ef4444" }}
                          onClick={() =>
                            setPrendaAEliminar({
                              id: pr.id,
                              desc: `Prenda #${pr.numero || "S/N"} de ${participanteNombre}`,
                            })
                          }
                          title="Eliminar prenda"
                        >
                          <Trash2 size={16} />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Modal de confirmación de eliminación */}
      {prendaAEliminar && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Eliminar prenda</h2>
              <button
                type="button"
                className={styles.btnIcon}
                onClick={() => setPrendaAEliminar(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className={styles.modalBody}>
              <p style={{ margin: 0 }}>
                ¿Estás seguro de que deseas eliminar la {prendaAEliminar.desc}?
              </p>
              <span className={styles.hintText}>
                También se eliminarán las excepciones y personalizaciones de esta prenda.
              </span>
            </div>
            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.btnOutline}
                onClick={() => setPrendaAEliminar(null)}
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
