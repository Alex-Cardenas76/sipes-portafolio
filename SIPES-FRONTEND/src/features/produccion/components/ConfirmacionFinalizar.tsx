"use client";

import Link from "next/link";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";

export type EstadoDistribuciones = "sin" | "con" | "desconocido";

export function ConfirmacionFinalizar({
  estado,
  codigo,
  pendiente,
  onClose,
  onConfirm,
}: {
  estado: EstadoDistribuciones | null;
  codigo?: string;
  pendiente: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ModalConfirmacion
      isOpen={estado !== null}
      onClose={onClose}
      onConfirm={onConfirm}
      title={
        estado === "sin"
          ? "Sin distribución de impresión"
          : estado === "desconocido"
            ? "No se pudieron consultar las distribuciones"
            : "Finalizar producción"
      }
      description={
        <>
          {estado === "sin" ? (
            <p>
              Este pedido{codigo ? ` (${codigo})` : ""} no tiene una distribución de impresión registrada. Confirma que la producción
              realmente terminó antes de continuar.
            </p>
          ) : estado === "desconocido" ? (
            <p>
              No se pudo comprobar si este pedido tiene una distribución de impresión. Verifica que la producción realmente terminó antes de
              continuar.
            </p>
          ) : (
            <p>¿Confirmas que la producción{codigo ? ` del pedido ${codigo}` : " de este pedido"} realmente terminó?</p>
          )}
          {estado !== "con" && (
            <p>
              <Link href="/taller/nestings">Revisar distribuciones</Link>
            </p>
          )}
        </>
      }
      confirmText={estado === "con" ? "Finalizar producción" : "Finalizar de todas formas"}
      cancelText="Cancelar"
      variant="primary"
      isPending={pendiente}
    />
  );
}
