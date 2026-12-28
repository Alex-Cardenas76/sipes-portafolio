"use client";

import { useState } from "react";
import type { TallaCatalogo } from "@/lib/catalogos/types";
import { actionActualizarPrenda } from "../actions/lista-prendas.actions";
import type { PrendaEnGrupoRespuesta } from "../api/lista-prendas.api";
import { useSesionExpirada } from "../hooks/useSesionExpirada";
import styles from "./prendasGrupo.module.css";

interface CeldaRapidaProps {
  pedidoId: string;
  prenda: PrendaEnGrupoRespuesta;
  onGuardado?: () => void;
}

export function NumeroRapido({ pedidoId, prenda, onGuardado }: CeldaRapidaProps) {
  const [valor, setValor] = useState(prenda.numero ?? "");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const redirigirSiSesionExpirada = useSesionExpirada();

  async function guardar() {
    const limpio = valor.trim();
    if (!limpio || limpio === (prenda.numero ?? "")) {
      setValor(prenda.numero ?? "");
      return;
    }
    setError(null);
    setGuardando(true);
    const resultado = await actionActualizarPrenda(pedidoId, prenda.id, { numero: limpio });
    setGuardando(false);
    if (redirigirSiSesionExpirada(resultado)) return;
    if (!resultado.ok) {
      setError(resultado.error ?? "No se pudo guardar el número.");
      setValor(prenda.numero ?? "");
      return;
    }
    onGuardado?.();
  }

  return (
    <>
      <input
        className={`${styles.campoRapido} ${error ? styles.campoRapidoError : ""}`}
        style={{ width: `calc(${Math.max(2, valor.length)}ch + 0.5rem + 2px)` }}
        value={valor}
        inputMode="numeric"
        maxLength={4}
        aria-label={`Número de ${prenda.nombreEnPrenda ?? "la prenda"}`}
        disabled={guardando}
        onChange={(evento) => setValor(evento.target.value)}
        onBlur={guardar}
        onKeyDown={(evento) => {
          if (evento.key === "Enter") evento.currentTarget.blur();
        }}
      />
      {error && <span className={styles.mensajeRapido}>{error}</span>}
    </>
  );
}

interface TallaRapidaProps extends CeldaRapidaProps {
  tallas: TallaCatalogo[];
}

export function TallaRapida({ pedidoId, prenda, tallas, onGuardado }: TallaRapidaProps) {
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const redirigirSiSesionExpirada = useSesionExpirada();

  async function cambiar(tallaId: string) {
    if (!tallaId) return;
    setError(null);
    setGuardando(true);
    const resultado = await actionActualizarPrenda(pedidoId, prenda.id, { tallaId });
    setGuardando(false);
    if (redirigirSiSesionExpirada(resultado)) return;
    if (!resultado.ok) {
      setError(resultado.error ?? "No se pudo guardar la talla.");
      return;
    }
    onGuardado?.();
  }

  return (
    <>
      <select
        className={`${styles.selectRapido} ${error ? styles.campoRapidoError : ""}`}
        value={prenda.tallaId ?? ""}
        aria-label={`Talla de ${prenda.nombreEnPrenda ?? "la prenda"}`}
        disabled={guardando}
        onChange={(evento) => cambiar(evento.target.value)}
      >
        <option value="">Sin talla</option>
        {tallas.map((talla) => (
          <option key={talla.id} value={talla.id}>
            {talla.etiqueta}
          </option>
        ))}
      </select>
      {error && <span className={styles.mensajeRapido}>{error}</span>}
    </>
  );
}
