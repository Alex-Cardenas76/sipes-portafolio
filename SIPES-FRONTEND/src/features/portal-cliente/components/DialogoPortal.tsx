"use client";

import type { ReactNode } from "react";
import estilos from "./portalLista.module.css";

export function DialogoPortal({
  titulo,
  children,
  textoConfirmar,
  textoCancelar = "Cancelar",
  peligro,
  pendiente,
  onConfirmar,
  onCerrar,
}: {
  titulo: string;
  children: ReactNode;
  textoConfirmar: string;
  textoCancelar?: string;
  peligro?: boolean;
  pendiente?: boolean;
  onConfirmar: () => void;
  onCerrar: () => void;
}) {
  return (
    <div className={estilos.overlay}>
      <div role="dialog" aria-modal="true" aria-label={titulo} className={estilos.dialogo} onClick={(evento) => evento.stopPropagation()}>
        <h3>{titulo}</h3>
        <div className={estilos.dialogoCuerpo}>{children}</div>
        <div className={estilos.dialogoAcciones}>
          <button type="button" className={estilos.botonSecundario} disabled={pendiente} onClick={onCerrar}>{textoCancelar}</button>
          <button type="button" className={peligro ? estilos.botonPeligro : estilos.botonPrimario} disabled={pendiente} onClick={onConfirmar}>
            {pendiente ? "Procesando…" : textoConfirmar}
          </button>
        </div>
      </div>
    </div>
  );
}
