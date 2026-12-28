"use client";

import { useEffect, useRef, type ReactNode } from "react";
import estilos from "./disenos.module.css";
import modal from "./modalDisenos.module.css";

export function ModalDisenos({ titulo, cerrar, children }: { titulo: string; cerrar: () => void; children: ReactNode }) {
  const dialogo = useRef<HTMLDivElement>(null);
  const previo = useRef<HTMLElement | null>(null);
  useEffect(() => {
    previo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focoInicial = dialogo.current?.querySelector<HTMLElement>("input, select, textarea, button, [href], [tabindex]:not([tabindex='-1'])");
    focoInicial?.focus();
    function teclado(evento: KeyboardEvent) {
      if (evento.key === "Escape") { evento.preventDefault(); cerrar(); return; }
      if (evento.key !== "Tab" || !dialogo.current) return;
      const elementos = [...dialogo.current.querySelectorAll<HTMLElement>("input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [href], [tabindex]:not([tabindex='-1'])")];
      if (!elementos.length) return;
      const primero = elementos[0], ultimo = elementos[elementos.length - 1];
      if (evento.shiftKey && document.activeElement === primero) { evento.preventDefault(); ultimo.focus(); }
      else if (!evento.shiftKey && document.activeElement === ultimo) { evento.preventDefault(); primero.focus(); }
    }
    document.addEventListener("keydown", teclado);
    return () => { document.removeEventListener("keydown", teclado); previo.current?.focus(); };
  }, [cerrar]);
  return <div className={modal.fondo} onMouseDown={evento => { if (evento.target === evento.currentTarget) cerrar(); }}>
    <div ref={dialogo} role="dialog" aria-modal="true" aria-labelledby="titulo-modal-disenos" tabIndex={-1} className={modal.dialogo}>
      <div className={modal.cabecera}><h2 id="titulo-modal-disenos" className={estilos.sectionTitle}>{titulo}</h2><button type="button" aria-label="Cerrar" onClick={cerrar} className={estilos.secondaryButton}>Cerrar</button></div>
      <div className={modal.cuerpo}>{children}</div>
    </div>
  </div>;
}
