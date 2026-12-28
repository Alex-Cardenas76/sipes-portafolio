"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";
import { actionActualizarColor, actionEliminarColorPedido } from "../actions/disenos.actions";
import type { ColorPedido, VersionDiseno } from "../api/disenos.api";
import { CAMPOS_CMYK, ETIQUETAS_CMYK, hexValido, leerCmyk, textoDelFormulario } from "../utils/colores";
import estilos from "./disenos.module.css";
import lista from "./disenosLista.module.css";
import { ModalDisenos } from "./ModalDisenos";

interface PaletaPedidoProps {
  pedidoId: string;
  enUso: VersionDiseno["colores"];
  colores: ColorPedido[];
  editable: boolean;
}

export function PaletaPedido({ pedidoId, enUso, colores, editable }: PaletaPedidoProps) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [enEdicion, setEnEdicion] = useState<ColorPedido | null>(null);
  const [aEliminar, setAEliminar] = useState<ColorPedido | null>(null);
  const [eliminando, iniciarEliminacion] = useTransition();
  const muestras = new Map(enUso.map((color) => [
    JSON.stringify([color.colorPedidoId, color.nombre, color.codigoHex]),
    color,
  ]));

  async function guardar(color: ColorPedido, form: FormData) {
    const nombre = textoDelFormulario(form, "nombre");
    const codigoHex = textoDelFormulario(form, "codigoHex").toUpperCase();
    const cmyk = leerCmyk(form);
    if (!nombre || !hexValido(codigoHex) || !cmyk) { setError("Completa nombre, HEX y los cuatro valores CMYK correctamente."); return; }
    const resultado = await actionActualizarColor(pedidoId, color.id, { nombre, codigoHex, referenciaFisica: textoDelFormulario(form, "referenciaFisica") || undefined, cmykC: cmyk[0], cmykM: cmyk[1], cmykY: cmyk[2], cmykK: cmyk[3] });
    if (!resultado.ok) setError(resultado.error ?? "No se actualizó el color del pedido.");
    else {
      setError("");
      setEnEdicion(null);
      router.refresh();
    }
  }

  function eliminar() {
    if (!aEliminar || eliminando) return;
    setError("");
    iniciarEliminacion(async () => {
      const resultado = await actionEliminarColorPedido(pedidoId, aEliminar.id);
      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo eliminar el color del pedido.");
        return;
      }
      setAEliminar(null);
      router.refresh();
    });
  }

  return (
    <section className={lista.caja}>
      <h2 className={lista.cajaTitulo}>
        Colores en uso
        <span className={lista.contador}>{muestras.size}</span>
      </h2>
      <p className={lista.cajaAyuda}>Paleta de las versiones vigentes de los diseños activos.</p>
      {muestras.size === 0 ? (
        <p className={lista.vacioPaleta}>Todavía no hay colores asignados a las versiones vigentes.</p>
      ) : (
        <ul className={lista.colores}>
          {Array.from(muestras, ([clave, color]) => (
            <li className={lista.color} key={clave}>
              <span className={lista.muestra} style={{ backgroundColor: color.codigoHex ?? "transparent" }} aria-hidden="true" />
              <span className={lista.colorNombre} title={color.nombre}>{color.nombre}</span>
              <span className={lista.colorHex}>{color.codigoHex ?? "Sin HEX"}</span>
            </li>
          ))}
        </ul>
      )}

      {editable && colores.length > 0 && (
        <details className={lista.gestionPaleta}>
          <summary>Administrar colores guardados</summary>
          <ul className={lista.colores}>
            {colores.map((color) => (
              <li className={lista.color} key={color.id}>
                <span className={lista.muestra} style={{ backgroundColor: color.codigoHex ?? "transparent" }} aria-hidden="true" />
                <span className={lista.colorNombre} title={color.nombre}>{color.nombre}</span>
                <span className={lista.colorHex}>{color.codigoHex ?? "Sin HEX"}</span>
                <button type="button" className={lista.colorEditar} onClick={() => { setError(""); setEnEdicion(color); }} aria-label={`Editar color del pedido: ${color.nombre}`} title="Editar color del pedido">
                  <Pencil size={14} />
                </button>
                <button type="button" className={`${lista.colorEditar} ${lista.colorEliminar}`} onClick={() => { setError(""); setAEliminar(color); }} aria-label={`Eliminar de la paleta del pedido: ${color.nombre}`} title="Eliminar de la paleta del pedido">
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {enEdicion && (
        <ModalDisenos titulo={`Editar color del pedido · ${enEdicion.nombre}`} cerrar={() => setEnEdicion(null)}>
          <form action={guardar.bind(null, enEdicion)} className={estilos.dialogForm}>
            <div className={estilos.splitGrid}>
              <label className={estilos.field}>Nombre<input name="nombre" defaultValue={enEdicion.nombre} required className={estilos.input} /></label>
              <label className={estilos.field}>HEX<input name="codigoHex" defaultValue={enEdicion.codigoHex ?? ""} required className={estilos.input} /></label>
              <label className={estilos.field}>Referencia física<input name="referenciaFisica" defaultValue={enEdicion.referenciaFisica ?? ""} className={estilos.input} /></label>
              {CAMPOS_CMYK.map((campo, indice) => (
                <label className={estilos.field} key={campo}>{ETIQUETAS_CMYK[indice]}<input name={campo} defaultValue={enEdicion[campo] ?? ""} type="number" min="0" max="100" step="any" required className={estilos.input} /></label>
              ))}
            </div>
            <div className={estilos.dialogActions}>
              <button type="button" onClick={() => setEnEdicion(null)} className={estilos.secondaryButton}>Cancelar</button>
              <button className={estilos.primaryButton}>Guardar color</button>
            </div>
            {error && <p role="alert" className={estilos.error}>{error}</p>}
          </form>
        </ModalDisenos>
      )}
      <ModalConfirmacion
        isOpen={Boolean(aEliminar)}
        onClose={() => { setAEliminar(null); setError(""); }}
        onConfirm={eliminar}
        title="Eliminar de la paleta del pedido"
        description={
          <>
            <p>Se eliminará «{aEliminar?.nombre}» de la paleta del pedido si ninguna versión lo usa.</p>
            {error && <p role="alert" className={lista.error}>{error}</p>}
          </>
        }
        confirmText="Eliminar color"
        variant="danger"
        isPending={eliminando}
      />
    </section>
  );
}
