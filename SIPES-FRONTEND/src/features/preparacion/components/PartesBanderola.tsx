"use client";

import { SelectorImagen } from "@/components/ui/SelectorImagen";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Flag } from "lucide-react";
import { actionGuardarParte, actionVerificarParte } from "../actions/preparacion.actions";
import type { Preparacion } from "../api/preparacion.api";
import estilos from "./preparacion-partes.module.css";

const LIMITE_VISTA_BYTES = 3 * 1024 * 1024;
const TIPOS_VISTA = /^image\/(png|jpeg|webp)$/;
const ANCHO_BANDEROLA_CM = 180;
const ALTO_BANDEROLA_CM = 100;

type Banderola = Preparacion["banderolas"][number];

const ETIQUETA_ESTADO: Record<Banderola["estado"], string> = {
  EN_ESPERA_DE_REFERENCIA: "En espera de referencia",
  REFERENCIA_LISTA: "Referencia lista",
  PARTE_REGISTRADA: "Parte registrada",
};

interface PartesBanderolaProps {
  pedidoId: string;
  preparacion: Preparacion;
  puedeEditar: boolean;
}

function FilaBanderola({ pedidoId, preparacion, banderola, puedeEditar }: PartesBanderolaProps & { banderola: Banderola }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciarTransicion] = useTransition();
  const parte = preparacion.partes.find((item) => item.id === banderola.parteId) ?? null;
  const esperando = banderola.estado === "EN_ESPERA_DE_REFERENCIA";

  function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError(null);
    const formulario = evento.currentTarget;
    const archivo = new FormData(formulario).get("preview");
    if (!(archivo instanceof File) || !archivo.size) {
      setError("Adjunta la vista previa de la banderola.");
      return;
    }
    if (archivo.size > LIMITE_VISTA_BYTES || !TIPOS_VISTA.test(archivo.type)) {
      setError("La imagen debe ser PNG, JPG o WEBP de hasta 3 MB.");
      return;
    }
    const datos = new FormData();
    datos.set("tipo", "BANDEROLA");
    datos.set("banderolaNumero", String(banderola.numero));
    datos.set("anchoCm", String(ANCHO_BANDEROLA_CM));
    datos.set("largoCm", String(ALTO_BANDEROLA_CM));
    datos.set("preview", archivo);
    iniciarTransicion(async () => {
      const resultado = await actionGuardarParte(pedidoId, preparacion.id, parte?.id ?? null, datos);
      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo guardar la parte de la banderola.");
        return;
      }
      formulario.reset();
      router.refresh();
    });
  }

  function verificar() {
    if (!parte) return;
    setError(null);
    iniciarTransicion(async () => {
      const resultado = await actionVerificarParte(pedidoId, preparacion.id, parte.id);
      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo verificar la parte.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <article className={estilos.filaParte}>
      <div className={estilos.datosParte}>
        <strong>Banderola {banderola.numero}</strong>
        <span>
          Medida: <b>{ANCHO_BANDEROLA_CM} × {ALTO_BANDEROLA_CM} cm</b>
        </span>
        <span className={banderola.parteTienePreview ? estilos.previewLista : estilos.previewPendiente}>
          {banderola.parteTienePreview ? "Vista previa guardada" : ETIQUETA_ESTADO[banderola.estado]}
        </span>
        {parte?.pendienteVerificacion && <span className={estilos.previewPendiente}>Pendiente de verificar</span>}
      </div>
      {banderola.contenido && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{banderola.contenido}</p>}
      {esperando ? (
        <p className="mt-2 text-sm text-amber-800">Recepción todavía no subió la referencia del cliente. Puedes seguir con las demás partes.</p>
      ) : (
        puedeEditar && (
          <form className={`${estilos.formularioParte} ${estilos.formularioBanderola}`} onSubmit={guardar}>
            <SelectorImagen
              etiqueta="Vista previa"
              textoBoton={parte?.tienePreview ? "Elegir reemplazo" : "Elegir imagen"}
              vistaLateral
              name="preview"
              limiteMb={3}
              deshabilitado={pendiente}
              obligatorio
            />
            <button type="submit" disabled={pendiente} className={estilos.botonAgregar}>
              {pendiente ? "Guardando..." : parte ? "Actualizar parte" : "Registrar parte"}
            </button>
            {parte?.pendienteVerificacion && (
              <button type="button" disabled={pendiente} onClick={verificar} className={estilos.botonEditar}>
                Verificar sin cambios
              </button>
            )}
          </form>
        )
      )}
      {error && (
        <p role="alert" className={estilos.errorFormulario}>
          {error}
        </p>
      )}
    </article>
  );
}

export function PartesBanderola({ pedidoId, preparacion, puedeEditar }: PartesBanderolaProps) {
  if (preparacion.banderolas.length === 0) return null;

  return (
    <section className={estilos.seccionParte}>
      <div className={estilos.seccionTitulo}>
        <Flag size={24} className="shrink-0 text-blue-600" aria-hidden="true" />
        <div>
          <h2 className="text-lg font-bold text-slate-900">Banderolas de regalo</h2>
          <p className="text-xs text-slate-500">Cada banderola necesita la referencia de Recepción y tu vista previa antes de enviar a revisión.</p>
        </div>
      </div>
      <div className={estilos.listaPartes}>
        {preparacion.banderolas.map((banderola) => (
          <FilaBanderola key={banderola.numero} pedidoId={pedidoId} preparacion={preparacion} banderola={banderola} puedeEditar={puedeEditar} />
        ))}
      </div>
    </section>
  );
}
