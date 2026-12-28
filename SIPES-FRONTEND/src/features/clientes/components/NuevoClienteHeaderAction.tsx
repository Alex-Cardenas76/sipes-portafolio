"use client";

import { useState } from "react";
import { puede } from "@/lib/auth/permisos";
import type { RolUsuario } from "@/lib/auth/roles";
import { ModalNuevoCliente } from "./ModalNuevoCliente";

interface NuevoClienteHeaderActionProps {
  rol: RolUsuario | null;
}

export function NuevoClienteHeaderAction({ rol }: NuevoClienteHeaderActionProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (!puede(rol, "cliente.escribir")) return null;

  return (
    <>
      <button
        className="primaryButton"
        type="button"
        onClick={() => setIsOpen(true)}
      >
        + Nuevo cliente
      </button>

      <ModalNuevoCliente
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
}
