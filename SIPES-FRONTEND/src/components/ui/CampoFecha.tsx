"use client";

import type { ComponentPropsWithoutRef } from "react";

type CampoFechaProps = Omit<ComponentPropsWithoutRef<"input">, "type"> & {
  type?: "date" | "datetime-local";
};

export function CampoFecha({ type = "date", onClick, ...props }: CampoFechaProps) {
  return (
    <input
      {...props}
      type={type}
      onClick={(evento) => {
        onClick?.(evento);
        const campo = evento.currentTarget;
        if (evento.defaultPrevented || campo.disabled || campo.readOnly) return;

        try {
          campo.showPicker?.();
        } catch {
          // El campo conserva el selector nativo si el navegador impide abrirlo desde código.
        }
      }}
    />
  );
}
