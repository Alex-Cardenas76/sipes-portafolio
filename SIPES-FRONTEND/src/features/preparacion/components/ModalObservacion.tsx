"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import estilos from "./preparacion-partes.module.css";

export function ModalObservacion({
  ocupado,
  error,
  cerrar,
  enviar,
}: {
  ocupado: boolean;
  error: string;
  cerrar: () => void;
  enviar: (form: FormData) => Promise<void>;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const elemento = dialogo.current;
    if (elemento && !elemento.open) elemento.showModal();
    return () => {
      if (elemento?.open) elemento.close();
    };
  }, []);

  return createPortal(
    <dialog
      ref={dialogo}
      className={estilos.dialogo}
      aria-labelledby="titulo-observacion"
      onCancel={(evento) => {
        evento.preventDefault();
        if (!ocupado) cerrar();
      }}
    >
      <div className={estilos.modalCabecera}>
        <div>
          <h2 id="titulo-observacion">Solicitar corrección</h2>
          <p>Indica a Diseño qué debe corregir en esta preparación.</p>
        </div>
        <button type="button" aria-label="Cerrar" onClick={cerrar} disabled={ocupado} className={estilos.cerrarModal}>
          <X size={20} />
        </button>
      </div>
      <form
        className={estilos.formModal}
        onSubmit={(evento) => {
          evento.preventDefault();
          void enviar(new FormData(evento.currentTarget));
        }}
      >
        <label>
          Motivo de la corrección
          <textarea
            name="comentario"
            required
            rows={4}
            placeholder="Describe los cambios necesarios"
            className={estilos.textareaObservacion}
          />
        </label>
        {error && (
          <p role="alert" className={estilos.errorModal}>
            {error}
          </p>
        )}
        <div className={estilos.pieModal}>
          <button type="button" onClick={cerrar} disabled={ocupado} className={estilos.botonCancelar}>
            Cancelar
          </button>
          <button type="submit" disabled={ocupado} className={estilos.botonConfirmar}>
            {ocupado ? "Enviando..." : "Enviar observación"}
          </button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}
