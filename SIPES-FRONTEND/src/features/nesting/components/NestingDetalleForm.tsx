"use client";

import { useState } from "react";
import { puede } from "@/lib/auth/permisos";
import { Select } from "@/components/ui/Select/Select";
import type { Nesting, Preparacion } from "../api/nestings.api";
import { actionActualizarLargo, actionAgregarParte, actionBuscarPreparaciones, actionQuitarParte } from "../actions/nestings.actions";
import styles from "./nesting.module.css";

export function NestingDetalleForm({ nesting, rol }: { nesting: Nesting; rol: string | null | undefined }) {
  const [error, setError] = useState("");
  const [pedidoId, setPedidoId] = useState("");
  const [preparaciones, setPreparaciones] = useState<Preparacion[]>([]);
  const [fuente, setFuente] = useState("");
  const editar = puede(rol, "nesting.escribir");
  const detalles = preparaciones
    .filter((p) => p.estado === "APROBADA" && p.formato === "LEGADO")
    .flatMap((p) => p.detalles)
    .filter((d) => d.telaValorId === nesting.telaId);
  const partesAprobadas = preparaciones
    .filter((p) => p.estado === "APROBADA" && p.formato === "PARTES")
    .flatMap((p) => p.partes)
    .filter(
      (parte) =>
        parte.tipo === "TELA" &&
        parte.telaValorId === nesting.telaId &&
        !nesting.partes.some((asignada) => asignada.preparacionParteId === parte.id),
    );

  async function buscar() {
    if (!pedidoId.trim()) return;
    const r = await actionBuscarPreparaciones(pedidoId.trim());
    if (!r.ok) setError(r.error ?? "No se pudieron cargar las preparaciones.");
    else setPreparaciones(r.data ?? []);
  }

  async function actualizar(form: FormData) {
    const largo = Number(form.get("largoTotalCm"));
    if (largo < 1) {
      setError("El largo debe ser mayor a cero.");
      return;
    }
    const r = await actionActualizarLargo(nesting.id, largo);
    if (!r.ok) setError(r.error ?? "No se actualizó el largo.");
    else location.reload();
  }

  async function agregar(form: FormData) {
    const detalleId = String(form.get("detalleId") ?? "");
    const esParte = detalleId.startsWith("parte:");
    const fuenteId = detalleId.slice(esParte ? 6 : 8);
    const parte = partesAprobadas.find((item) => item.id === fuenteId);
    const numeroParteTexto = String(form.get("numeroParte") ?? "").trim();
    const anchoCm = Number(form.get("anchoCm"));
    const largoCm = Number(form.get("largoCm"));
    if (!pedidoId.trim() || !detalleId || (esParte && !parte) || (!esParte && (anchoCm < 1 || largoCm < 1))) {
      setError("Completa pedido, detalle, ancho y largo.");
      return;
    }
    if ((parte?.anchoCm ?? anchoCm) > nesting.anchoImpresionCm) {
      setError(`El ancho no puede superar ${nesting.anchoImpresionCm} cm.`);
      return;
    }
    const r = await actionAgregarParte(nesting.id, {
      pedidoId: pedidoId.trim(),
      ...(esParte ? { preparacionParteId: fuenteId } : { preparacionProduccionDetalleId: fuenteId, anchoCm, largoCm }),
      numeroParte: numeroParteTexto ? Number(numeroParteTexto) : undefined,
      esRib: esParte ? false : form.get("esRib") === "on",
    });
    if (!r.ok) setError(r.error ?? "No se pudo agregar la parte.");
    else location.reload();
  }

  async function quitar(parteId: string) {
    const r = await actionQuitarParte(nesting.id, parteId);
    if (!r.ok) setError(r.error ?? "No se pudo quitar la parte.");
    else location.reload();
  }

  return (
    <>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      {editar && (
        <section className={styles.panel}>
          <h2 className={styles.panelTitulo}>Largo total real</h2>
          <form action={actualizar} className={styles.filaBusqueda}>
            <div className={styles.campo}>
              <label htmlFor="nesting-largo-real">Largo total (cm)</label>
              <input id="nesting-largo-real" name="largoTotalCm" type="number" min="1" defaultValue={nesting.largoTotalCm} />
            </div>
            <button type="submit" className={styles.botonFiltrar}>
              Actualizar largo
            </button>
          </form>
        </section>
      )}

      {editar && (
        <section className={styles.panel}>
          <h2 className={styles.panelTitulo}>Agregar parte aprobada</h2>
          <p className={styles.panelAyuda}>
            Busca las preparaciones aprobadas de un pedido y elige la parte con la tela {nesting.telaEtiqueta}.
          </p>
          <div className={styles.filaBusqueda}>
            <div className={styles.campo}>
              <label htmlFor="nesting-pedido">ID del pedido</label>
              <input id="nesting-pedido" value={pedidoId} onChange={(e) => setPedidoId(e.target.value)} placeholder="ID del pedido" />
            </div>
            <button type="button" className={styles.botonLimpiar} onClick={buscar}>
              Buscar preparación
            </button>
          </div>
          <form action={agregar} className={styles.formGrid}>
            <div className={`${styles.campo} ${styles.campoAncho}`}>
              <label htmlFor="nesting-detalle">Parte aprobada</label>
              <Select
                id="nesting-detalle"
                name="detalleId"
                value={fuente}
                onChange={(valor) => setFuente(valor)}
                required
                className={styles.control}
              >
                <option value="">Parte aprobada con tela {nesting.telaEtiqueta}</option>
                {partesAprobadas.map((parte) => (
                  <option key={parte.id} value={"parte:" + parte.id}>
                    TIF parte {parte.numero} · {parte.anchoCm} × {parte.largoCm} cm
                  </option>
                ))}
                {detalles.map((d) => (
                  <option key={d.id} value={"detalle:" + d.id}>
                    Histórico: {d.disenoNombre} · {d.telaEtiqueta}
                  </option>
                ))}
              </Select>
            </div>
            <div className={styles.campo}>
              <label htmlFor="nesting-numero-parte">Número de parte (opcional)</label>
              <input id="nesting-numero-parte" name="numeroParte" type="number" min="1" />
            </div>
            {!fuente.startsWith("parte:") && (
              <>
                <div className={styles.campo}>
                  <label htmlFor="nesting-ancho-parte">Ancho (cm)</label>
                  <input id="nesting-ancho-parte" name="anchoCm" type="number" min="1" max={nesting.anchoImpresionCm} required />
                </div>
                <div className={styles.campo}>
                  <label htmlFor="nesting-largo-parte">Largo (cm)</label>
                  <input id="nesting-largo-parte" name="largoCm" type="number" min="1" required />
                </div>
                <label className={styles.casilla}>
                  <input name="esRib" type="checkbox" /> Es rib
                </label>
              </>
            )}
            <div className={`${styles.pie} ${styles.campoAncho}`}>
              <button type="submit" className={styles.botonFiltrar}>
                Agregar parte
              </button>
            </div>
          </form>
        </section>
      )}

      <section className={styles.panel}>
        <h2 className={styles.panelTitulo}>Partes ({nesting.partes.length})</h2>
        {nesting.partes.length === 0 ? (
          <p className={styles.vacio}>Todavía no hay partes en este nesting.</p>
        ) : (
          <ul className={styles.listaPartes}>
            {nesting.partes.map((p) => (
              <li className={styles.itemParte} key={p.id}>
                <span>
                  <strong>{p.pedidoCodigo}</strong> · {p.disenoNombre ?? "Hoja TIF"} · {p.anchoCm} × {p.largoCm} cm
                </span>
                {editar && (
                  <button type="button" className={styles.botonPeligro} onClick={() => quitar(p.id)}>
                    Quitar
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
