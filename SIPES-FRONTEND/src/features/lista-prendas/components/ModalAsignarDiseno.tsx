"use client";

import { useMemo, useRef, useState } from "react";
import { CheckCircle2, Palette, X } from "lucide-react";
import { Select } from "@/components/ui/Select/Select";
import { actionActualizarPrenda } from "../actions/lista-prendas.actions";
import type { DisenoRespuesta, GrupoRespuesta, PrendaEnGrupoRespuesta } from "../api/lista-prendas.api";
import { useSesionExpirada } from "../hooks/useSesionExpirada";
import styles from "./lista-prendas.module.css";

type Modo = "SIN_DISENO" | "TODAS";

/** Prendas que se actualizan a la vez: rapido sin saturar al servidor. */
const SIMULTANEAS = 4;

interface ModalAsignarDisenoProps {
  onClose: () => void;
  pedidoId: string;
  grupo: GrupoRespuesta;
  disenos: DisenoRespuesta[];
  onAsignado?: () => void;
}

interface PrendaDelGrupo {
  prenda: PrendaEnGrupoRespuesta;
  persona: string;
}

interface Fallo {
  id: string;
  etiqueta: string;
  error: string;
}

const etiquetaDe = ({ prenda, persona }: PrendaDelGrupo) => `${persona}${prenda.numero ? ` (n.° ${prenda.numero})` : ""}`;

/**
 * Asigna un diseno a las prendas de un grupo de una vez. Usa el mismo endpoint que editar una prenda,
 * una llamada por prenda, asi que las reglas de compatibilidad las sigue validando el servidor.
 */
export function ModalAsignarDiseno({ onClose, pedidoId, grupo, disenos, onAsignado }: ModalAsignarDisenoProps) {
  const [disenoId, setDisenoId] = useState("");
  const [modo, setModo] = useState<Modo>("SIN_DISENO");
  const [confirmaReemplazo, setConfirmaReemplazo] = useState(false);
  const [trabajando, setTrabajando] = useState(false);
  const [hechas, setHechas] = useState(0);
  const [total, setTotal] = useState(0);
  const [asignadas, setAsignadas] = useState(0);
  const [fallos, setFallos] = useState<Fallo[]>([]);
  const [terminado, setTerminado] = useState(false);
  const pendientesRef = useRef<PrendaDelGrupo[]>([]);
  const redirigirSiSesionExpirada = useSesionExpirada();

  const prendas = useMemo<PrendaDelGrupo[]>(
    () => (grupo.participantes ?? []).flatMap((p) => (p.prendas ?? []).map((prenda) => ({ prenda, persona: p.nombrePersona }))),
    [grupo],
  );

  const compatibles = useMemo(
    () => disenos.filter((d) => d.activo && d.productosCompatibles.some((producto) =>
      (grupo.productosPermitidosIds?.length ? grupo.productosPermitidosIds : [grupo.tipoProductoId]).includes(producto.tipoProductoId),
    )),
    [disenos, grupo.productosPermitidosIds, grupo.tipoProductoId],
  );

  const diseno = compatibles.find((d) => d.id === disenoId) ?? null;
  const esDeArquero = diseno?.tipoJugador === "ARQUERO";
  const delTipo = diseno ? prendas.filter(({ prenda }) => prenda.esArquero === esDeArquero &&
    diseno.productosCompatibles.some(({ tipoProductoId }) => tipoProductoId === prenda.tipoProductoId),
  ) : [];
  const omitidasPorTipo = diseno ? prendas.length - delTipo.length : 0;
  const sinDiseno = delTipo.filter(({ prenda }) => !prenda.disenoId);
  const distintas = delTipo.filter(({ prenda }) => prenda.disenoId !== diseno?.id);
  const aAsignar = modo === "SIN_DISENO" ? sinDiseno : distintas;
  const aReemplazar = aAsignar.filter(({ prenda }) => prenda.disenoId).length;
  const puedeAsignar = Boolean(diseno) && aAsignar.length > 0 && (aReemplazar === 0 || confirmaReemplazo);

  async function ejecutar(lista: PrendaDelGrupo[]) {
    if (!diseno) return;
    setTrabajando(true);
    setTerminado(false);
    setHechas(0);
    setTotal(lista.length);
    const falladas: Fallo[] = [];
    const pendientes: PrendaDelGrupo[] = [];
    let correctas = 0;
    let siguiente = 0;
    let cortar = false;

    async function trabajador() {
      while (!cortar && siguiente < lista.length) {
        const item = lista[siguiente++];
        const resultado = await actionActualizarPrenda(pedidoId, item.prenda.id, { disenoId: diseno!.id });
        if (redirigirSiSesionExpirada(resultado)) {
          cortar = true;
          return;
        }
        if (resultado.ok) correctas++;
        else {
          falladas.push({ id: item.prenda.id, etiqueta: etiquetaDe(item), error: resultado.error ?? "No se pudo asignar." });
          pendientes.push(item);
        }
        setHechas((n) => n + 1);
      }
    }

    await Promise.all(Array.from({ length: Math.min(SIMULTANEAS, lista.length) }, trabajador));
    if (cortar) return;
    pendientesRef.current = pendientes;
    setAsignadas((n) => n + correctas);
    setFallos(falladas);
    setTrabajando(false);
    setTerminado(true);
    if (correctas > 0) onAsignado?.();
  }

  const progreso = total > 0 ? Math.round((hechas / total) * 100) : 0;

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <div>
            <h2 className={styles.modalTitle}>Asignar diseño al grupo</h2>
            <span className={styles.subtitle}>
              Grupo «{grupo.nombre}» · {prendas.length} prendas
            </span>
          </div>
          <button type="button" className={styles.btnIcon} onClick={onClose} disabled={trabajando} aria-label="Cerrar modal">
            <X size={18} />
          </button>
        </div>

        <div className={styles.modalBody}>
          {terminado ? (
            <div className={styles.resultadoAsignacion}>
              <p className={styles.resultadoTitulo}>
                <CheckCircle2 size={18} aria-hidden="true" />
                {fallos.length === 0
                  ? `Listo: ${asignadas} ${asignadas === 1 ? "prenda actualizada" : "prendas actualizadas"}.`
                  : `${asignadas} ${asignadas === 1 ? "prenda actualizada" : "prendas actualizadas"} y ${fallos.length} con error.`}
              </p>
              {fallos.length > 0 && (
                <ul className={styles.listaFallos}>
                  {fallos.map((f) => (
                    <li key={f.id}>
                      <strong>{f.etiqueta}:</strong> {f.error}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <>
              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="asignar-diseno">
                  Diseño
                </label>
                <Select
                  id="asignar-diseno"
                  className={styles.select}
                  value={disenoId}
                  onChange={(valor) => {
                    setDisenoId(valor);
                    setConfirmaReemplazo(false);
                  }}
                  disabled={trabajando}
                >
                  <option value="">Selecciona un diseño</option>
                  {compatibles.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre} ({d.tipoJugador === "ARQUERO" ? "Arquero" : "Jugador"})
                    </option>
                  ))}
                </Select>
                <span className={styles.hintText}>
                  {compatibles.length === 0
                    ? "No hay diseños activos compatibles con el producto de este grupo. Crea o activa uno en Diseños."
                    : "Solo se ofrecen diseños activos y compatibles con el producto del grupo."}
                </span>
              </div>

              {diseno && (
                <>
                  <fieldset className={styles.opcionesAplicar} disabled={trabajando}>
                    <legend className={styles.label}>Aplicar a</legend>
                    <label className={styles.opcionAplicar}>
                      <input type="radio" name="modo-asignar" checked={modo === "SIN_DISENO"} onChange={() => setModo("SIN_DISENO")} />
                      <span>Solo las prendas sin diseño</span>
                      <span className={styles.conteoOpcion}>{sinDiseno.length}</span>
                    </label>
                    <label className={styles.opcionAplicar}>
                      <input type="radio" name="modo-asignar" checked={modo === "TODAS"} onChange={() => setModo("TODAS")} />
                      <span>Todas las prendas del grupo</span>
                      <span className={styles.conteoOpcion}>{distintas.length}</span>
                    </label>
                  </fieldset>

                  {omitidasPorTipo > 0 && (
                    <p className={styles.hintText}>
                      {omitidasPorTipo} {omitidasPorTipo === 1 ? "prenda incompatible" : "prendas incompatibles"} por producto o condición de arquero.
                    </p>
                  )}

                  {aReemplazar > 0 && (
                    <label className={styles.checkboxRow}>
                      <input type="checkbox" checked={confirmaReemplazo} onChange={(e) => setConfirmaReemplazo(e.target.checked)} />
                      <span>
                        Entiendo que se reemplazará el diseño de {aReemplazar} {aReemplazar === 1 ? "prenda" : "prendas"}.
                      </span>
                    </label>
                  )}

                  <p className={styles.resumenAsignacion}>
                    {aAsignar.length === 0
                      ? "No hay prendas para actualizar con esta opción."
                      : `Se actualizarán ${aAsignar.length} ${aAsignar.length === 1 ? "prenda" : "prendas"}. Las excepciones de cada prenda se conservan.`}
                  </p>
                </>
              )}

              {trabajando && (
                <div className={styles.progresoAsignacion} role="status">
                  <div className={styles.barraProgreso}>
                    <div className={styles.barraProgresoRelleno} style={{ width: `${progreso}%` }} />
                  </div>
                  <span className={styles.hintText}>
                    Asignando {hechas} de {total}...
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        <div className={styles.modalFooter}>
          {terminado ? (
            <>
              {fallos.length > 0 && (
                <button type="button" className={styles.btnOutline} onClick={() => void ejecutar(pendientesRef.current)}>
                  Reintentar las fallidas
                </button>
              )}
              <button type="button" className={styles.btnPrimary} onClick={onClose}>
                Cerrar
              </button>
            </>
          ) : (
            <>
              <button type="button" className={styles.btnOutline} onClick={onClose} disabled={trabajando}>
                Cancelar
              </button>
              <button
                type="button"
                className={styles.btnPrimary}
                disabled={!puedeAsignar || trabajando}
                onClick={() => void ejecutar(aAsignar)}
              >
                <Palette size={16} /> {trabajando ? "Asignando..." : "Asignar diseño"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
