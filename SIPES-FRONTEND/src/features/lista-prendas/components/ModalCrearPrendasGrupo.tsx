"use client";

import { useMemo, useRef, useState } from "react";
import { CheckCircle2, Shirt, X } from "lucide-react";
import { Select } from "@/components/ui/Select/Select";
import type { TipoProductoCatalogo } from "@/lib/catalogos/types";
import { actionCrearPrenda } from "../actions/lista-prendas.actions";
import type { DisenoRespuesta, GrupoRespuesta, ParticipanteEnGrupoRespuesta } from "../api/lista-prendas.api";
import { useSesionExpirada } from "../hooks/useSesionExpirada";
import styles from "./lista-prendas.module.css";
import extra from "./prendasGrupo.module.css";

const SIMULTANEAS = 4;

interface ModalCrearPrendasGrupoProps {
  onClose: () => void;
  pedidoId: string;
  grupo: GrupoRespuesta;
  disenos: DisenoRespuesta[];
  tiposProducto: TipoProductoCatalogo[];
  onCreado?: () => void;
}

interface Fallo {
  id: string;
  nombre: string;
  error: string;
}

export function ModalCrearPrendasGrupo({ onClose, pedidoId, grupo, disenos, tiposProducto, onCreado }: ModalCrearPrendasGrupoProps) {
  const mixto = Boolean(grupo.productosPermitidosIds?.length);
  const [productoId, setProductoId] = useState(mixto ? "" : grupo.tipoProductoId);
  const [disenoId, setDisenoId] = useState("");
  const [usarNombre, setUsarNombre] = useState(true);
  const [trabajando, setTrabajando] = useState(false);
  const [hechas, setHechas] = useState(0);
  const [total, setTotal] = useState(0);
  const [creadas, setCreadas] = useState(0);
  const [fallos, setFallos] = useState<Fallo[]>([]);
  const [terminado, setTerminado] = useState(false);
  const pendientesRef = useRef<ParticipanteEnGrupoRespuesta[]>([]);
  const redirigirSiSesionExpirada = useSesionExpirada();

  const sinPrendas = useMemo(() => (grupo.participantes ?? []).filter((p) => (p.prendas ?? []).length === 0), [grupo]);
  const compatibles = useMemo(
    () =>
      disenos.filter(
        (d) =>
          d.activo &&
          d.tipoJugador !== "ARQUERO" &&
          d.productosCompatibles.some((producto) => producto.tipoProductoId === productoId),
      ),
    [disenos, productoId],
  );

  async function ejecutar(lista: ParticipanteEnGrupoRespuesta[]) {
    if (!productoId) return;
    setTrabajando(true);
    setTerminado(false);
    setHechas(0);
    setTotal(lista.length);
    const falladas: Fallo[] = [];
    const pendientes: ParticipanteEnGrupoRespuesta[] = [];
    let correctas = 0;
    let siguiente = 0;
    let cortar = false;

    async function trabajador() {
      while (!cortar && siguiente < lista.length) {
        const participante = lista[siguiente++];
        const resultado = await actionCrearPrenda(pedidoId, {
          participanteId: participante.id,
          grupoId: grupo.id,
          ...(mixto ? { tipoProductoId: productoId } : {}),
          tipoPrenda: "VENTA",
          esArquero: false,
          ...(disenoId ? { disenoId } : {}),
          ...(usarNombre ? { nombreEnPrenda: participante.nombrePersona.toUpperCase() } : {}),
        });
        if (redirigirSiSesionExpirada(resultado)) {
          cortar = true;
          return;
        }
        if (resultado.ok) correctas++;
        else {
          falladas.push({
            id: participante.id,
            nombre: participante.nombrePersona,
            error: resultado.error ?? "No se pudo crear la prenda.",
          });
          pendientes.push(participante);
        }
        setHechas((n) => n + 1);
      }
    }

    await Promise.all(Array.from({ length: Math.min(SIMULTANEAS, lista.length) }, trabajador));
    if (cortar) return;
    pendientesRef.current = pendientes;
    setCreadas((n) => n + correctas);
    setFallos(falladas);
    setTrabajando(false);
    setTerminado(true);
    if (correctas > 0) onCreado?.();
  }

  const progreso = total > 0 ? Math.round((hechas / total) * 100) : 0;

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <div>
            <h2 className={styles.modalTitle}>Crear prendas para todos</h2>
            <span className={styles.subtitle}>
              Grupo «{grupo.nombre}» · {sinPrendas.length}{" "}
              {sinPrendas.length === 1 ? "participante sin prenda" : "participantes sin prenda"}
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
                  ? `Listo: ${creadas} ${creadas === 1 ? "prenda creada" : "prendas creadas"}.`
                  : `${creadas} ${creadas === 1 ? "prenda creada" : "prendas creadas"} y ${fallos.length} con error.`}
              </p>
              <p className={styles.hintText}>
                Completa la talla y el número de cada una en la vista Prendas, escribiendo directo en la tabla.
              </p>
              {fallos.length > 0 && (
                <ul className={styles.listaFallos}>
                  {fallos.map((f) => (
                    <li key={f.id}>
                      <strong>{f.nombre}:</strong> {f.error}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <>
              <div className={styles.formGroup}>
                {mixto && <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="crear-prendas-producto">Producto de este lote</label>
                  <Select id="crear-prendas-producto" value={productoId} disabled={trabajando} onChange={(valor) => { setProductoId(valor); setDisenoId(""); }}>
                    <option value="">Elige un producto</option>
                    {tiposProducto.filter((producto) => producto.activo && grupo.productosPermitidosIds?.includes(producto.id)).map((producto) => (
                      <option key={producto.id} value={producto.id}>{producto.nombre}</option>
                    ))}
                  </Select>
                  <small className={styles.hintText}>Si necesitas un producto distinto por persona, usa la carga masiva.</small>
                </div>}
                <label className={styles.label} htmlFor="crear-prendas-diseno">
                  Diseño (opcional)
                </label>
                <Select
                  id="crear-prendas-diseno"
                  className={styles.select}
                  value={disenoId}
                  onChange={(valor) => setDisenoId(valor)}
                  disabled={trabajando}
                >
                  <option value="">Sin diseño por ahora</option>
                  {compatibles.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre}
                    </option>
                  ))}
                </Select>
                <span className={styles.hintText}>
                  Solo se ofrecen diseños de jugador, activos y compatibles con el producto del grupo.
                </span>
              </div>

              <label className={extra.casillaFila}>
                <input type="checkbox" checked={usarNombre} onChange={(e) => setUsarNombre(e.target.checked)} disabled={trabajando} />
                <span>Usar el nombre del participante como nombre en la prenda</span>
              </label>

              <p className={styles.resumenAsignacion}>
                Se crearán {sinPrendas.length} {sinPrendas.length === 1 ? "prenda de venta" : "prendas de venta"} sin talla ni número. La
                talla y el número cambian de una persona a otra, así que los completas después.
              </p>

              {trabajando && (
                <div className={styles.progresoAsignacion} role="status">
                  <div className={styles.barraProgreso}>
                    <div className={styles.barraProgresoRelleno} style={{ width: `${progreso}%` }} />
                  </div>
                  <span className={styles.hintText}>
                    Creando {hechas} de {total}...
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
                disabled={!productoId || sinPrendas.length === 0 || trabajando}
                onClick={() => void ejecutar(sinPrendas)}
              >
                <Shirt size={16} /> {trabajando ? "Creando..." : "Crear prendas"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
