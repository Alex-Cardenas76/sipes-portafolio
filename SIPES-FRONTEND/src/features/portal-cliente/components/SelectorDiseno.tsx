"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Eye, Shirt } from "lucide-react";
import { actionObtenerImagenMockup } from "../actions/portal.actions";
import type { DisenoPortal } from "../api/portal.api";
import estilos from "./portalLista.module.css";

/** Las URLs de imagen caducan: se reutilizan solo un rato. */
import { Select } from "@/components/ui/Select/Select";
const VIGENCIA_MS = 4 * 60 * 1000;
const cacheMiniaturas = new Map<string, { url: string | null; hasta: number }>();

function useMiniatura(token: string, versionId: string | null) {
  const [leida, setLeida] = useState<{ versionId: string; url: string | null } | null>(null);

  useEffect(() => {
    if (!versionId) return;
    const guardada = cacheMiniaturas.get(versionId);
    let activa = true;
    const peticion: Promise<string | null> =
      guardada && guardada.hasta > Date.now()
        ? Promise.resolve(guardada.url)
        : actionObtenerImagenMockup(token, versionId).then((resultado) => {
            const url = resultado.ok && resultado.data ? resultado.data.url : null;
            if (url) cacheMiniaturas.set(versionId, { url, hasta: Date.now() + VIGENCIA_MS });
            return url;
          });
    peticion
      .then((url) => {
        if (activa) setLeida({ versionId, url });
      })
      .catch(() => {
        if (activa) setLeida({ versionId, url: null });
      });
    return () => {
      activa = false;
    };
  }, [token, versionId]);

  if (!versionId) return { url: null, cargando: false };
  if (leida?.versionId === versionId) return { url: leida.url, cargando: false };
  return { url: null, cargando: true };
}

function TarjetaDiseno({
  token,
  diseno,
  elegido,
  alElegir,
  alVer,
}: {
  token: string;
  diseno: DisenoPortal;
  elegido: boolean;
  alElegir: () => void;
  alVer: (versionId: string) => void;
}) {
  const { url, cargando } = useMiniatura(token, diseno.versionAprobadaId);
  const aprobado = Boolean(diseno.versionAprobadaId);

  return (
    <div className={`${estilos.tarjetaDiseno} ${elegido ? estilos.tarjetaDisenoActiva : ""}`}>
      <button type="button" role="radio" aria-checked={elegido} className={estilos.tarjetaDisenoBoton} onClick={alElegir}>
        <span className={estilos.tarjetaMiniatura}>
          {url ? (
            <img src={url} alt={`Vista previa de ${diseno.nombre}`} />
          ) : (
            <span className={estilos.tarjetaSinImagen}>
              <Shirt size={22} aria-hidden="true" />
              <small>{cargando ? "Cargando…" : "Sin vista previa"}</small>
            </span>
          )}
        </span>
        <span className={estilos.tarjetaTexto}>
          <strong>{diseno.nombre}</strong>
          <span className={aprobado ? estilos.etiquetaAprobado : estilos.etiquetaPendiente}>
            {aprobado ? <CheckCircle2 size={12} aria-hidden="true" /> : <Clock size={12} aria-hidden="true" />}
            {aprobado ? "Aprobado" : "En preparación"}
          </span>
        </span>
        {elegido && <CheckCircle2 size={18} className={estilos.tarjetaCheck} aria-hidden="true" />}
      </button>
      {diseno.versionAprobadaId && (
        <button type="button" className={estilos.tarjetaVer} onClick={() => alVer(diseno.versionAprobadaId!)} aria-label={`Ver diseño ${diseno.nombre} en grande`} title="Ver en grande">
          <Eye size={15} />
        </button>
      )}
    </div>
  );
}

export function SelectorDiseno({
  token,
  opciones,
  valor,
  alCambiar,
  alVer,
}: {
  token: string;
  opciones: DisenoPortal[];
  valor: string;
  alCambiar: (id: string) => void;
  alVer: (versionId: string) => void;
}) {
  // Con pocas opciones se muestran como tarjetas; con muchas, una lista desplegable.
  if (opciones.length > 6) {
    const elegido = opciones.find((diseno) => diseno.id === valor);
    return (
      <div className={estilos.selectorLista}>
        <Select className={estilos.select} value={valor} onChange={(valor) => alCambiar(valor)} aria-label="Diseño">
          <option value="">Selecciona un diseño</option>
          {opciones.map((diseno) => (
            <option key={diseno.id} value={diseno.id}>{diseno.nombre}{diseno.versionAprobadaId ? "" : " (en preparación)"}</option>
          ))}
        </Select>
        {elegido?.versionAprobadaId && (
          <button type="button" className={estilos.botonTexto} onClick={() => alVer(elegido.versionAprobadaId!)}>
            <Eye size={15} aria-hidden="true" /> Ver diseño aprobado
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={estilos.tarjetasDiseno} role="radiogroup" aria-label="Diseño">
      {opciones.map((diseno) => (
        <TarjetaDiseno
          key={diseno.id}
          token={token}
          diseno={diseno}
          elegido={diseno.id === valor}
          alElegir={() => alCambiar(diseno.id === valor ? "" : diseno.id)}
          alVer={alVer}
        />
      ))}
    </div>
  );
}
