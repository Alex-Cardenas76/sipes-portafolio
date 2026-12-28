"use client";

import { useState } from "react";
import { ModalNuevoPedido, type ClienteOpcion } from "./ModalNuevoPedido";

interface NuevoPedidoHeaderActionProps {
  clientes: ClienteOpcion[];
  responsables?: Array<{ id: string; nombre: string }>;
  disenadores?: Array<{ id: string; nombre: string }>;
  esAdministrador: boolean;
  puedeCrear: boolean;
}

export function NuevoPedidoHeaderAction({ clientes, responsables, disenadores, esAdministrador, puedeCrear }: NuevoPedidoHeaderActionProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (!puedeCrear) return null;

  return (
    <>
      <button
        className="primaryButton"
        type="button"
        onClick={() => setIsOpen(true)}
      >
        + Nuevo pedido
      </button>

      <ModalNuevoPedido
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        clientesIniciales={clientes}
        responsables={responsables}
        disenadores={disenadores}
        esAdministrador={esAdministrador}
      />
    </>
  );
}
