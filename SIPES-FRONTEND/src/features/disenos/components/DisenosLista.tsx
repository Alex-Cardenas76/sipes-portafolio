"use client";

import { useState, type ReactNode } from "react";
import { z } from "zod";
import Link from "next/link";
import { CheckCircle2, Clock, LockOpen, Palette, Plus, TriangleAlert } from "lucide-react";
import type { Diseno } from "../api/disenos.api";
import type { TipoProductoCatalogo } from "@/lib/catalogos/types";
import { actionCrearDiseno } from "../actions/disenos.actions";
import { actionCerrarBloque, actionReabrirBloque } from "@/lib/bloques/actions";
import { puede } from "@/lib/auth/permisos";
import estilos from "./disenos.module.css";
import lista from "./disenosLista.module.css";
import { ModalDisenos } from "./ModalDisenos";

import { Select } from "@/components/ui/Select/Select";
const esquemaDisenoNuevo = z.object({ nombre: z.string().trim().min(1, "Escribe el nombre.").max(120), tipoJugador: z.enum(["JUGADOR", "ARQUERO"]), tipoProductoIds: z.array(z.string().trim().min(1)).min(1, "Elige al menos un producto.") });

const TEXTOS_PENDIENTE: Record<string, string> = {
  SIN_DISENOS_ACTIVOS: "El pedido no tiene diseños activos.",
  SIN_PRODUCTOS_COMPATIBLES: "El diseño no tiene tipos de producto compatibles.",
  SIN_VERSION_APROBADA: "El diseño no tiene una versión aprobada.",
  ULTIMA_VERSION_SIN_APROBAR: "Aprueba la versión más reciente del diseño antes de cerrar el bloque.",
  ATRIBUTO_OBLIGATORIO_PENDIENTE: "Falta un atributo obligatorio.",
  SIN_COLORES: "La versión aprobada no tiene colores.",
  COLOR_INCOMPLETO: "A un color le falta HEX o algún CMYK.",
};

interface DisenosListaProps {
  pedidoId: string;
  disenos: Diseno[];
  productos: TipoProductoCatalogo[];
  editable: boolean;
  miniaturas: Record<string, string>;
  diagnostico?: { aptoParaCierre: boolean; faltantes: { disenoId: string; motivo: string }[] };
  estadoBloque?: string;
  rol: string | null | undefined;
  pedidoEditable: boolean;
  /** Contenido extra de la columna lateral (la paleta de colores). */
  children?: ReactNode;
}

export function DisenosLista({ pedidoId, disenos, productos, editable, miniaturas, diagnostico, estadoBloque, rol, pedidoEditable, children }: DisenosListaProps) {
  const [error, setError] = useState("");
  const [modalAbierto, setModalAbierto] = useState(false);

  async function crear(form: FormData) {
    const validacion = esquemaDisenoNuevo.safeParse({ nombre: String(form.get("nombre") ?? ""), tipoJugador: String(form.get("tipoJugador") ?? "JUGADOR"), tipoProductoIds: form.getAll("tipoProductoIds").map(String) });
    if (!validacion.success) { setError(validacion.error.issues[0]?.message ?? "Revisa los datos del diseño."); return; }
    const res = await actionCrearDiseno(pedidoId, validacion.data);
    if (!res.ok) setError(res.error ?? "No se pudo crear el diseño."); else window.location.reload();
  }

  const pendientes = diagnostico?.faltantes ?? [];
  const cerrado = estadoBloque === "CERRADO";

  return (
    <div className={lista.contenedor}>
      <div className={lista.principal}>
        <header className={lista.barra}>
          <div>
            <h1>Diseños del pedido <span className={lista.contador}>{disenos.length}</span></h1>
            <p className={lista.subtitulo}>Versiones, configuración y colores aprobados.</p>
          </div>
          {editable && (
            <button type="button" onClick={() => setModalAbierto(true)} className={lista.botonPrimario}>
              <Plus size={16} aria-hidden="true" /> Nuevo diseño
            </button>
          )}
        </header>

        {!editable && <p className={lista.aviso}>Diseño está cerrado o el pedido es de solo lectura.</p>}
        {error && !modalAbierto && <p role="alert" className={lista.error}>{error}</p>}

        {disenos.length === 0 ? (
          <p className={lista.vacio}>No hay diseños registrados.</p>
        ) : (
          <div className={lista.rejilla}>
            {disenos.map((d) => {
              const v = [...d.versiones].sort((a, b) => b.numero - a.numero)[0];
              const aprobado = Boolean(d.versionAprobadaId);
              const imagen = v ? miniaturas[v.id] : undefined;
              return (
                <Link className={`${lista.tarjeta} ${aprobado ? lista.tarjetaAprobada : ""}`} href={`/pedidos/${pedidoId}/disenos/${d.id}`} key={d.id}>
                  <span className={lista.miniatura}>
                    {imagen ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={imagen} alt={`Miniatura de ${d.nombre}, versión ${v?.numero}`} />
                    ) : (
                      <Palette size={28} aria-hidden="true" />
                    )}
                  </span>
                  <span className={lista.tarjetaTexto}>
                    <h3>{d.nombre}</h3>
                    <p className={lista.meta}>{d.tipoJugador === "JUGADOR" ? "Jugador" : "Arquero"} · {d.activo ? "Activo" : "Inactivo"}</p>
                    <span className={lista.insignias}>
                      <span className={lista.insignia}>Versión {v?.numero ?? "—"} · {v?.estado ?? "Sin versión"}</span>
                      <span className={`${lista.insignia} ${aprobado ? lista.insigniaOk : lista.insigniaAviso}`}>
                        {aprobado ? <CheckCircle2 size={12} aria-hidden="true" /> : <Clock size={12} aria-hidden="true" />}
                        {aprobado ? "Aprobado" : "Sin aprobación"}
                      </span>
                    </span>
                    {d.productosCompatibles.length > 0 ? (
                      <ul className={lista.productos}>
                        {d.productosCompatibles.map((p) => <li key={p.tipoProductoId}>{p.nombre}</li>)}
                      </ul>
                    ) : (
                      <p className={lista.meta}>Sin productos compatibles</p>
                    )}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <aside className={lista.lateral} aria-label="Cierre y paleta">
        <section className={lista.caja}>
          <h2 className={lista.cajaTitulo}>
            Diagnóstico y cierre
            <span className={`${lista.insignia} ${cerrado ? lista.insigniaOk : ""}`}>{cerrado ? "Cerrado" : "Abierto"}</span>
          </h2>

          <p className={lista.cajaAyuda}>Revisa los pendientes antes de cerrar el bloque de Diseño.</p>

          {cerrado ? (
            <p className={`${lista.estado} ${lista.estadoOk}`}><CheckCircle2 size={16} aria-hidden="true" /> El bloque de Diseño está cerrado.</p>
          ) : pendientes.length === 0 ? (
            <p className={`${lista.estado} ${lista.estadoOk}`}><CheckCircle2 size={16} aria-hidden="true" /> No hay pendientes de cierre.</p>
          ) : (
            <>
              <p className={`${lista.estado} ${lista.estadoPendiente}`}>
                <TriangleAlert size={16} aria-hidden="true" /> {pendientes.length} {pendientes.length === 1 ? "pendiente" : "pendientes"} antes de cerrar
              </p>
              <ul className={lista.pendientes}>
                {pendientes.map((faltante, indice) => {
                  const texto = TEXTOS_PENDIENTE[faltante.motivo] ?? faltante.motivo;
                  return (
                    <li key={`${faltante.disenoId}-${indice}`}>
                      {faltante.disenoId ? <Link href={`/pedidos/${pedidoId}/disenos/${faltante.disenoId}`}>{texto}</Link> : texto}
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          <div className={lista.acciones}>
            {pedidoEditable && cerrado && puede(rol, "bloque.reabrir") && (
              <button
                type="button"
                className={lista.botonSecundario}
                onClick={async () => {
                  const motivo = prompt("Motivo de reapertura. Al reabrir el diseño la confirmación vigente deja de estar vigente y, si el pedido está En diseño, vuelve a En recolección.");
                  if (!motivo) return;
                  const r = await actionReabrirBloque(pedidoId, "DISENO", motivo);
                  if (!r.ok) setError(r.error ?? "No se pudo reabrir."); else location.reload();
                }}
              >
                <LockOpen size={15} aria-hidden="true" /> Reabrir diseño
              </button>
            )}
            {pedidoEditable && !cerrado && puede(rol, "bloque.cerrar") && (
              <button
                type="button"
                disabled={!diagnostico?.aptoParaCierre}
                className={lista.botonPrimario}
                onClick={async () => {
                  const r = await actionCerrarBloque(pedidoId, "DISENO");
                  if (!r.ok) setError(r.error ?? "No se pudo cerrar."); else location.reload();
                }}
              >
                Cerrar diseño
              </button>
            )}
          </div>
        </section>

        {children}
      </aside>

      {modalAbierto && (
        <ModalDisenos titulo="Nuevo diseño" cerrar={() => setModalAbierto(false)}>
          <form action={crear} className={estilos.dialogForm}>
            <div className={estilos.dialogFila}>
              <label className={estilos.field}>Nombre<input autoFocus className={estilos.input} name="nombre" required /></label>
              <label className={estilos.field}>Tipo<Select className={estilos.select} name="tipoJugador"><option value="JUGADOR">Jugador</option><option value="ARQUERO">Arquero</option></Select></label>
            </div>
            <fieldset className={estilos.formGrid}>
              <legend className={estilos.sectionTitle}>Productos compatibles</legend>
              <div className={estilos.checkGrid}>
                {productos.filter((p) => p.activo).map((p) => (
                  <label className={estilos.checkOption} key={p.id}><input type="checkbox" name="tipoProductoIds" value={p.id} /> {p.nombre}</label>
                ))}
              </div>
            </fieldset>
            <div className={estilos.dialogActions}>
              <button type="button" onClick={() => setModalAbierto(false)} className={estilos.secondaryButton}>Cancelar</button>
              <button className={estilos.primaryButton}>Crear diseño</button>
            </div>
            {error && <p role="alert" className={estilos.error}>{error}</p>}
          </form>
        </ModalDisenos>
      )}
    </div>
  );
}
