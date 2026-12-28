"use client";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, MessageSquareText, Repeat2, X } from "lucide-react";
import type { AtributoCatalogo, UbicacionPersonalizacionCatalogo } from "@/lib/catalogos/types";
import type { Esquema } from "@/types/api";
import {
  actionCrearExcepcion,
  actionCrearPersonalizacion,
  actionEliminarExcepcion,
  actionEliminarPersonalizacion,
} from "../actions/portal.actions";
import type { DisenoPortal } from "../api/portal.api";
import estilos from "./portalLista.module.css";

import { Select } from "@/components/ui/Select/Select";
type Prenda = Esquema<"PrendaPortalRespuesta">;

/** Lo que el formulario de la prenda necesita para no perder lo escrito y sin agregar. */
export interface PendientesPrenda {
  /** Devuelve un mensaje si hay algo a medias que impide guardar; null si todo está bien. */
  validar: () => string | null;
  /** Agrega lo que esté completo y devuelve un mensaje si algo falla. */
  guardar: () => Promise<string | null>;
}

interface PersonalizacionesPrendaProps {
  token: string;
  prenda: Prenda;
  ubicaciones: UbicacionPersonalizacionCatalogo[];
  atributos: AtributoCatalogo[];
  disenos: DisenoPortal[];
  alError: (mensaje: string) => void;
  registrarPendientes?: (pendientes: PendientesPrenda | null) => void;
}

export function PersonalizacionesPrenda({ token, prenda, ubicaciones, atributos, disenos, alError, registrarPendientes }: PersonalizacionesPrendaProps) {
  const router = useRouter();
  const [pendiente, iniciarTransicion] = useTransition();
  const [atributoId, setAtributoId] = useState("");
  const [formDetalle, setFormDetalle] = useState(0);
  const [formCambio, setFormCambio] = useState(0);
  const refDetalle = useRef<HTMLFormElement>(null);
  const refCambio = useRef<HTMLFormElement>(null);
  const [borradorDetalle, setBorradorDetalle] = useState(false);
  const [borradorCambio, setBorradorCambio] = useState(false);

  function leerDetalle() {
    if (!refDetalle.current) return null;
    const form = new FormData(refDetalle.current);
    return { ubicacionId: String(form.get("ubicacionId") ?? ""), contenido: String(form.get("contenido") ?? "").trim() };
  }
  function leerCambio() {
    if (!refCambio.current) return null;
    const form = new FormData(refCambio.current);
    return { valorAtributoId: String(form.get("valorAtributoId") ?? ""), motivo: String(form.get("motivo") ?? "").trim() };
  }

  // El formulario padre consulta esto al guardar la prenda, para no perder lo escrito sin agregar.
  useEffect(() => {
    registrarPendientes?.({
      validar: () => {
        const detalle = leerDetalle();
        if (detalle?.contenido && !detalle.ubicacionId) return "Elige la ubicación del detalle adicional que escribiste (o borra el texto).";
        const cambio = leerCambio();
        if (cambio && (cambio.valorAtributoId || cambio.motivo) && !(atributoId && cambio.valorAtributoId)) return "Elige el atributo y el valor del cambio especial que empezaste (o borra el motivo).";
        return null;
      },
      guardar: async () => {
        const detalle = leerDetalle();
        if (detalle?.ubicacionId && detalle.contenido) {
          const resultado = await actionCrearPersonalizacion(token, { prendaId: prenda.id, ubicacionId: detalle.ubicacionId, contenido: detalle.contenido });
          if (!resultado.ok) return resultado.error ?? "no se pudo agregar el detalle adicional.";
          setFormDetalle((n) => n + 1);
          setBorradorDetalle(false);
        }
        const cambio = leerCambio();
        if (cambio && atributoId && cambio.valorAtributoId) {
          const resultado = await actionCrearExcepcion(token, { prendaId: prenda.id, atributoId, valorAtributoId: cambio.valorAtributoId, ...(cambio.motivo ? { motivo: cambio.motivo } : {}) });
          if (!resultado.ok) return resultado.error ?? "no se pudo agregar el cambio especial.";
          setAtributoId("");
          setFormCambio((n) => n + 1);
          setBorradorCambio(false);
        }
        return null;
      },
    });
  });
  useEffect(() => () => registrarPendientes?.(null), [registrarPendientes]);
  const diseno = disenos.find((item) => item.id === prenda.disenoId);

  const ubicacionesLibres = ubicaciones
    .filter((ubicacion) => ubicacion.tiposProductoIds.includes(prenda.tipoProductoId))
    .filter((ubicacion) => !prenda.personalizaciones.some((personalizacion) => personalizacion.ubicacionId === ubicacion.id));
  const atributosLibres = atributos.filter((atributo) => !prenda.excepciones.some((excepcion) => excepcion.atributoId === atributo.id));
  const valorDelDiseno = diseno?.configuracion.find((item) => item.atributoId === atributoId)?.valorAtributoId;
  const valores = atributos.find((atributo) => atributo.id === atributoId)?.valores.filter((valor) => valor.activo && valor.id !== valorDelDiseno) ?? [];

  function ejecutar(accion: () => Promise<{ ok: boolean; error?: string }>, mensajeError: string, alExito?: () => void) {
    iniciarTransicion(async () => {
      const resultado = await accion();
      if (!resultado.ok) alError(resultado.error ?? mensajeError);
      else {
        alExito?.();
        router.refresh();
      }
    });
  }

  function agregarPersonalizacion(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const form = new FormData(evento.currentTarget);
    const ubicacionId = String(form.get("ubicacionId") ?? "");
    const contenido = String(form.get("contenido") ?? "").trim();
    if (!ubicacionId || !contenido) {
      alError("Elige la ubicación y escribe el contenido.");
      return;
    }
    ejecutar(() => actionCrearPersonalizacion(token, { prendaId: prenda.id, ubicacionId, contenido }), "No se pudo agregar la personalización.", () => {
      setFormDetalle((n) => n + 1);
      setBorradorDetalle(false);
    });
  }

  function agregarExcepcion(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const form = new FormData(evento.currentTarget);
    const valorAtributoId = String(form.get("valorAtributoId") ?? "");
    const motivo = String(form.get("motivo") ?? "").trim();
    if (!atributoId || !valorAtributoId) {
      alError("Elige el atributo y el valor.");
      return;
    }
    ejecutar(
      () => actionCrearExcepcion(token, { prendaId: prenda.id, atributoId, valorAtributoId, ...(motivo ? { motivo } : {}) }),
      "No se pudo agregar la excepción.",
      () => {
        setAtributoId("");
        setFormCambio((n) => n + 1);
        setBorradorCambio(false);
      },
    );
  }

  return (
    <div className={estilos.extras}>
      <section className={estilos.bloque}>
        <h3 className={estilos.bloqueTitulo}><MessageSquareText size={17} aria-hidden="true" /> Detalles adicionales</h3>
        <p className={estilos.ayudaBloque}>Agrega el texto que quieras colocar en una ubicación de la prenda.</p>
        {prenda.personalizaciones.length === 0 ? (
          <p className={estilos.vacioBloque}>Sin detalles adicionales.</p>
        ) : (
          <ul className={estilos.chips}>
            {prenda.personalizaciones.map((personalizacion) => (
              <li key={personalizacion.id} className={estilos.chip}>
                <span>
                  <strong>{personalizacion.ubicacionNombre ?? personalizacion.ubicacionCodigo ?? personalizacion.ubicacionId}:</strong> {personalizacion.contenido}
                </span>
                <button type="button" disabled={pendiente} aria-label="Quitar detalle" onClick={() => ejecutar(() => actionEliminarPersonalizacion(token, personalizacion.id), "No se pudo quitar el detalle.")}>
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {ubicacionesLibres.length > 0 && (
          <form
            key={formDetalle}
            ref={refDetalle}
            onSubmit={agregarPersonalizacion}
            onInput={() => { const d = leerDetalle(); setBorradorDetalle(Boolean(d?.contenido)); }}
            className={estilos.filaAgregar}
          >
            <Select name="ubicacionId" defaultValue="" aria-label="Ubicación">
              <option value="">Ubicación</option>
              {ubicacionesLibres.map((ubicacion) => (
                <option key={ubicacion.id} value={ubicacion.id}>{ubicacion.etiqueta}</option>
              ))}
            </Select>
            <input name="contenido" type="text" placeholder="Contenido" aria-label="Contenido" autoComplete="off" />
            <button type="submit" disabled={pendiente} className={estilos.botonSecundario}>+ Agregar detalle</button>
          </form>
        )}
        {borradorDetalle && (
          <p className={estilos.faltan}><AlertCircle size={15} aria-hidden="true" /> Escribiste un detalle que aún no se agregó. Elige la ubicación y presiona <strong>+ Agregar detalle</strong> (o <strong>Guardar cambios</strong>).</p>
        )}
      </section>

      <section className={estilos.bloque}>
        <h3 className={estilos.bloqueTitulo}><Repeat2 size={17} aria-hidden="true" /> Cambios especiales</h3>
        <p className={estilos.ayudaBloque}>Solicita un cambio de tela, cuello u otra característica.</p>
        {!prenda.disenoId ? (
          <p className={estilos.vacioBloque}>Esta prenda todavía no tiene diseño. Elige el diseño en los datos de la prenda y guárdala; después podrás pedir cambios de tela, cuello u otros.</p>
        ) : (
          <>
            <p className={estilos.ayudaBloque}>Diseño de esta prenda: <strong>{diseno?.nombre ?? prenda.disenoNombre}</strong></p>
            {prenda.excepciones.length === 0 ? (
              <p className={estilos.vacioBloque}>Sin cambios especiales.</p>
            ) : (
              <ul className={estilos.chips}>
                {prenda.excepciones.map((excepcion) => {
                  return (
                  <li key={excepcion.id} className={estilos.chip}>
                    <span>
                      <strong>{excepcion.atributoNombre ?? excepcion.atributoCodigo ?? excepcion.atributoId}:</strong>{" "}
                      {excepcion.valorEtiqueta ?? excepcion.valorCodigo ?? excepcion.valorAtributoId}
                      {excepcion.motivo ? ` (${excepcion.motivo})` : ""}
                    </span>
                    <button type="button" disabled={pendiente} aria-label="Quitar cambio" onClick={() => ejecutar(() => actionEliminarExcepcion(token, excepcion.id), "No se pudo quitar el cambio.")}>
                      <X size={14} />
                    </button>
                  </li>
                  );
                })}
              </ul>
            )}
            {atributosLibres.length > 0 && (
              <form
                key={formCambio}
                ref={refCambio}
                onSubmit={agregarExcepcion}
                onInput={() => { const c = leerCambio(); setBorradorCambio(Boolean(c?.valorAtributoId || c?.motivo)); }}
                className={estilos.filaAgregar}
              >
                <Select value={atributoId} onChange={(valor) => setAtributoId(valor)} aria-label="Atributo">
                  <option value="">Atributo</option>
                  {atributosLibres.map((atributo) => (
                    <option key={atributo.id} value={atributo.id}>{atributo.nombre}</option>
                  ))}
                </Select>
                <Select name="valorAtributoId" defaultValue="" aria-label="Valor">
                  <option value="">Valor</option>
                  {valores.map((valor) => (
                    <option key={valor.id} value={valor.id}>{valor.etiqueta}</option>
                  ))}
                </Select>
                <input name="motivo" type="text" placeholder="Motivo (opcional)" aria-label="Motivo" autoComplete="off" />
                <button type="submit" disabled={pendiente} className={estilos.botonSecundario}>+ Solicitar cambio</button>
              </form>
            )}
            {borradorCambio && (
              <p className={estilos.faltan}><AlertCircle size={15} aria-hidden="true" /> Empezaste un cambio que aún no se solicitó. Elige el atributo y el valor y presiona <strong>+ Solicitar cambio</strong> (o <strong>Guardar cambios</strong>).</p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
