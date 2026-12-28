"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { SelectorImagen } from "@/components/ui/SelectorImagen";
import type { PartePreparacion } from "../api/preparacion.api";
import estilos from "./preparacion-partes.module.css";

type Props = {
  titulo: string;
  parte: PartePreparacion | null;
  ocupado: boolean;
  error: string;
  cerrar: () => void;
  guardar: (form: FormData) => Promise<void>;
};

export function ModalParte({ titulo, parte, ocupado, error, cerrar, guardar }: Props) {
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
      aria-labelledby="titulo-modal-parte"
      onCancel={(evento) => {
        evento.preventDefault();
        if (!ocupado) cerrar();
      }}
    >
      <div className={estilos.modalCabecera}>
        <div>
          <h2 id="titulo-modal-parte">{parte ? "Editar parte" : "Agregar parte"}</h2>
          <p>{titulo}</p>
        </div>
        <button type="button" aria-label="Cerrar" onClick={cerrar} disabled={ocupado} className={estilos.cerrarModal}>
          <X size={20} />
        </button>
      </div>
      <form
        onSubmit={(evento) => {
          evento.preventDefault();
          void guardar(new FormData(evento.currentTarget));
        }}
        className={estilos.formModal}
      >
        <div className={estilos.camposModal}>
          <label>
            Ancho (cm)
            <input name="anchoCm" type="number" min="1" required defaultValue={parte?.anchoCm} placeholder="Ej: 178" />
          </label>
          <label>
            Largo (cm)
            <input name="largoCm" type="number" min="1" required defaultValue={parte?.largoCm} placeholder="Ej: 548" />
          </label>
        </div>
        <SelectorImagen
          etiqueta="Vista previa"
          textoBoton={parte?.tienePreview ? "Elegir reemplazo" : "Elegir imagen"}
          vistaLateral
          name="preview"
          limiteMb={3}
          deshabilitado={ocupado}
        />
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
            {ocupado ? "Guardando..." : parte ? "Guardar cambios" : "Agregar parte"}
          </button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}
