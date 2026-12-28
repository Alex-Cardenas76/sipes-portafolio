"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Pencil, Plus, Unlink } from "lucide-react";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";
import {
  actionActualizarColorVersion,
  actionCrearColor,
  actionQuitarColor,
  actionVincularColor,
} from "../actions/disenos.actions";
import type { ColorPedido, VersionDiseno } from "../api/disenos.api";
import {
  CAMPOS_CMYK,
  ETIQUETAS_CMYK,
  ROLES_COLOR,
  datosVinculo,
  hexDesdeCmyk,
  hexValido,
  leerCmyk,
  textoDelFormulario,
} from "../utils/colores";
import d from "./disenoDetalle.module.css";
import { ModalDisenos } from "./ModalDisenos";

import { Select } from "@/components/ui/Select/Select";
type ColorVersion = VersionDiseno["colores"][number];

interface ColoresVersionProps {
  pedidoId: string;
  version: VersionDiseno;
  coloresPedido: ColorPedido[];
  editable: boolean;
}

function CamposCmyk({ valores }: { valores?: Partial<Record<(typeof CAMPOS_CMYK)[number], number | null>> }) {
  return (
    <div className={d.cmyk}>
      {CAMPOS_CMYK.map((campo, indice) => (
        <label key={campo} className={d.campo}>
          {ETIQUETAS_CMYK[indice]}
          <input name={campo} defaultValue={valores?.[campo] ?? ""} type="number" min="0" max="100" step="any" required />
        </label>
      ))}
    </div>
  );
}

function SelectorRol() {
  return (
    <label className={d.campo}>
      Rol del color
      <Select name="rol">
        {ROLES_COLOR.map((rol) => (
          <option key={rol}>{rol}</option>
        ))}
      </Select>
    </label>
  );
}

export function ColoresVersion({ pedidoId, version, coloresPedido, editable }: ColoresVersionProps) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [modalAbierto, setModalAbierto] = useState(false);
  const [modo, setModo] = useState<"existente" | "nuevo">("existente");
  const [enEdicion, setEnEdicion] = useState<ColorVersion | null>(null);
  const [porQuitar, setPorQuitar] = useState<ColorVersion | null>(null);
  const [quitando, iniciarQuitar] = useTransition();

  function actualizarSiExito(resultado: { ok: boolean; error?: string }, mensajeError: string) {
    if (!resultado.ok) setError(resultado.error ?? mensajeError);
    else {
      setError("");
      setModalAbierto(false);
      setEnEdicion(null);
      router.refresh();
    }
  }

  async function crearYAsignar(form: FormData) {
    setError("");
    const nombre = textoDelFormulario(form, "nombre");
    if (!nombre) {
      setError("Escribe el nombre del color.");
      return;
    }
    const cmyk = leerCmyk(form);
    if (!cmyk) {
      setError("Completa los cuatro valores CMYK entre 0 y 100.");
      return;
    }

    let codigoHex = textoDelFormulario(form, "codigoHex").toUpperCase();
    if (!codigoHex) {
      codigoHex = hexDesdeCmyk(cmyk);
      if (!confirm(`HEX aproximado: ${codigoHex}. Confirma que deseas usarlo.`)) return;
    } else if (!hexValido(codigoHex)) {
      setError("El HEX debe tener el formato #RRGGBB.");
      return;
    }

    const color = await actionCrearColor(pedidoId, {
      nombre,
      codigoHex,
      referenciaFisica: textoDelFormulario(form, "referenciaFisica") || undefined,
      cmykC: cmyk[0],
      cmykM: cmyk[1],
      cmykY: cmyk[2],
      cmykK: cmyk[3],
    });
    if (!color.ok || !color.data) {
      setError(color.error ?? "No se creó el color del pedido.");
      return;
    }

    const vinculo = await actionVincularColor(pedidoId, version.id, datosVinculo(color.data.id, form, version.colores.length));
    actualizarSiExito(vinculo, "El color se creó, pero no se asignó a la versión.");
  }

  async function vincularExistente(form: FormData) {
    const colorPedidoId = textoDelFormulario(form, "colorPedidoId");
    if (!colorPedidoId) {
      setError("Elige un color del pedido.");
      return;
    }
    const vinculo = await actionVincularColor(pedidoId, version.id, datosVinculo(colorPedidoId, form, version.colores.length));
    actualizarSiExito(vinculo, "No se asignó el color.");
  }

  function confirmarQuitar() {
    if (!porQuitar || !editable || quitando) return;
    setError("");
    iniciarQuitar(async () => {
      const resultado = await actionQuitarColor(pedidoId, porQuitar.id);
      if (resultado.ok) setPorQuitar(null);
      actualizarSiExito(resultado, "No se quitó el color de la versión.");
    });
  }

  function leerEdicion(form: FormData) {
    const nombre = textoDelFormulario(form, "nombre");
    const codigoHex = textoDelFormulario(form, "codigoHex").toUpperCase();
    const cmyk = leerCmyk(form);
    if (!nombre || !hexValido(codigoHex) || !cmyk) return null;
    return { nombre, codigoHex, referenciaFisica: textoDelFormulario(form, "referenciaFisica") || undefined, cmyk };
  }

  async function editarCongelado(color: ColorVersion, form: FormData) {
    const datos = leerEdicion(form);
    if (!datos) {
      setError("Completa nombre, HEX y los cuatro valores CMYK correctamente.");
      return;
    }
    const resultado = await actionActualizarColorVersion(pedidoId, color.id, {
      nombreCongelado: datos.nombre,
      codigoHexCongelado: datos.codigoHex,
      referenciaFisicaCongelada: datos.referenciaFisica,
      cmykCCongelado: datos.cmyk[0],
      cmykMCongelado: datos.cmyk[1],
      cmykYCongelado: datos.cmyk[2],
      cmykKCongelado: datos.cmyk[3],
    });
    actualizarSiExito(resultado, "No se actualizó el color congelado.");
  }

  function cerrarModales() {
    setModalAbierto(false);
    setEnEdicion(null);
    setError("");
  }

  return (
    <section className={d.detalleVersion}>
      <div className={d.cajaCabecera}>
        <div>
          <h3 className={d.cajaTitulo}>Paleta de la versión <span className={d.insignia}>{version.colores.length}</span></h3>
          <p className={d.ayuda}>Colores congelados que se aplican a este mockup.</p>
        </div>
        {editable && (
          <button type="button" className={`${d.boton} ${d.primario} ${d.chico}`} onClick={() => { setError(""); setModalAbierto(true); }}>
            <Plus size={15} aria-hidden="true" /> Asignar color
          </button>
        )}
      </div>

      {version.colores.length === 0 ? (
        <p className={d.vacio}>Esta versión todavía no tiene colores.</p>
      ) : (
        <ul className={d.colores}>
          {version.colores.map((color) => {
            const incompleto = !color.codigoHex || [color.cmykC, color.cmykM, color.cmykY, color.cmykK].some((valor) => valor === null);
            return (
              <li key={color.id} className={d.color}>
                <span className={d.muestra} style={{ backgroundColor: color.codigoHex ?? "transparent" }} aria-hidden="true" />
                <span className={d.colorTexto}>
                  <strong>{color.nombre}</strong>
                  <small>
                    {color.rol}{color.rolDetalle ? ` (${color.rolDetalle})` : ""} · <span className={d.hex}>{color.codigoHex ?? "Sin HEX"}</span>
                  </small>
                </span>
                {incompleto && <span className={`${d.insignia} ${d.insigniaAviso}`}>Incompleto</span>}
                {editable && (
                  <span className={d.colorAcciones}>
                    <button type="button" className={`${d.boton} ${d.secundario} ${d.chico}`} onClick={() => { setError(""); setEnEdicion(color); }} aria-label={`Editar ${color.nombre}`} title="Editar valores congelados">
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className={`${d.boton} ${d.peligro} ${d.chico}`}
                      onClick={() => { setError(""); setPorQuitar(color); }}
                      aria-label={`Quitar ${color.nombre} de esta versión`}
                    >
                      <Unlink size={14} aria-hidden="true" /> Quitar de la versión
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {error && !modalAbierto && !enEdicion && !porQuitar && <p role="alert" className={d.error}>{error}</p>}

      <ModalConfirmacion
        isOpen={editable && porQuitar !== null}
        onClose={() => { setPorQuitar(null); setError(""); }}
        onConfirm={confirmarQuitar}
        title="Quitar color de la versión"
        description={
          <>
            <p>«{porQuitar?.nombre}» se quitará de la versión V{version.numero}. Podrás volver a asignarlo desde los colores guardados del pedido.</p>
            {error && <p role="alert" className={d.error}>{error}</p>}
          </>
        }
        confirmText="Quitar color"
        variant="danger"
        isPending={quitando}
      />

      {editable && enEdicion && (
        <ModalDisenos titulo={`Editar color · ${enEdicion.nombre}`} cerrar={cerrarModales}>
          <form action={editarCongelado.bind(null, enEdicion)} className={d.formularioModal}>
            <div className={d.rejilla2}>
              <label className={d.campo}>Nombre<input name="nombre" defaultValue={enEdicion.nombre} required /></label>
              <label className={d.campo}>HEX<input name="codigoHex" defaultValue={enEdicion.codigoHex ?? ""} required /></label>
            </div>
            <label className={d.campo}>Referencia física<input name="referenciaFisica" defaultValue={enEdicion.referenciaFisica ?? ""} /></label>
            <CamposCmyk valores={enEdicion} />
            {error && <p role="alert" className={d.error}>{error}</p>}
            <div className={d.pieModal}>
              <button type="button" className={`${d.boton} ${d.secundario}`} onClick={cerrarModales}>Cancelar</button>
              <button className={`${d.boton} ${d.primario}`}>Guardar congelado</button>
            </div>
          </form>
        </ModalDisenos>
      )}

      {editable && modalAbierto && (
        <ModalDisenos titulo="Asignar color" cerrar={cerrarModales}>
          <div className={d.formularioModal}>
            <div className={d.pestanasModal} role="group" aria-label="Origen del color">
              <button type="button" aria-pressed={modo === "existente"} onClick={() => setModo("existente")}>Color existente</button>
              <button type="button" aria-pressed={modo === "nuevo"} onClick={() => setModo("nuevo")}>Color nuevo</button>
            </div>

            {modo === "existente" && (
              <form action={vincularExistente} className={d.formularioModal}>
                <h5 className={d.tituloModal}>Usar color existente del pedido</h5>
                <label className={d.campo}>
                  Color del pedido
                  <Select name="colorPedidoId" required>
                    <option value="">Elige un color</option>
                    {coloresPedido.map((color) => (
                      <option key={color.id} value={color.id}>{color.nombre} · {color.codigoHex ?? "Sin HEX"}</option>
                    ))}
                  </Select>
                </label>
                <div className={d.rejilla2}>
                  <SelectorRol />
                  <label className={d.campo}>Detalle del rol<input name="rolDetalle" placeholder="Opcional" /></label>
                </div>
                {error && <p role="alert" className={d.error}>{error}</p>}
                <div className={d.pieModal}>
                  <button type="button" className={`${d.boton} ${d.secundario}`} onClick={cerrarModales}>Cancelar</button>
                  <button className={`${d.boton} ${d.primario}`}>Asignar color</button>
                </div>
              </form>
            )}

            {modo === "nuevo" && (
              <form action={crearYAsignar} className={d.formularioModal}>
                <h5 className={d.tituloModal}>Crear color del pedido y asignarlo</h5>
                <div className={d.rejilla2}>
                  <label className={d.campo}>Nombre<input name="nombre" required /></label>
                  <label className={d.campo}>HEX (opcional)<input name="codigoHex" placeholder="HEX #RRGGBB (opcional)" /></label>
                </div>
                <label className={d.campo}>Referencia física<input name="referenciaFisica" /></label>
                <CamposCmyk />
                <div className={d.rejilla2}>
                  <SelectorRol />
                  <label className={d.campo}>Detalle del rol<input name="rolDetalle" placeholder="Opcional" /></label>
                </div>
                {error && <p role="alert" className={d.error}>{error}</p>}
                <div className={d.pieModal}>
                  <button type="button" className={`${d.boton} ${d.secundario}`} onClick={cerrarModales}>Cancelar</button>
                  <button className={`${d.boton} ${d.primario}`}>Agregar a la versión</button>
                </div>
              </form>
            )}
          </div>
        </ModalDisenos>
      )}
    </section>
  );
}
