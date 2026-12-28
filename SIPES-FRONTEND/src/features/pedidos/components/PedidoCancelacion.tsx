"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";
import { actionActualizarEstadoPedido } from "../actions/pedidos.actions";
import styles from "./pedidos.module.css";

export function PedidoCancelacion({ pedidoId }: { pedidoId: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciarTransicion] = useTransition();

  function cancelar() {
    if (motivo.trim().length < 5) {
      setError("El motivo debe tener al menos 5 caracteres.");
      return;
    }
    iniciarTransicion(async () => {
      const resultado = await actionActualizarEstadoPedido(pedidoId, "CANCELADO", motivo);
      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo cancelar el pedido.");
        return;
      }
      setAbierto(false);
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" className={styles.cardActionGhost} onClick={() => setAbierto(true)}>
        Cancelar pedido
      </button>
      {abierto && (
        <ModalConfirmacion
          isOpen
          onClose={() => setAbierto(false)}
          onConfirm={cancelar}
          title="Cancelar pedido"
          description={
            <div>
              <p>Esta acción es permanente.</p>
              <textarea
                className={styles.formInput}
                value={motivo}
                onChange={(event) => setMotivo(event.target.value)}
                placeholder="Motivo de cancelación"
                rows={3}
              />
              {error && (
                <p className={styles.formError} role="alert">
                  {error}
                </p>
              )}
            </div>
          }
          confirmText="Cancelar pedido"
          cancelText="Volver"
          variant="danger"
          isPending={pendiente}
        />
      )}
    </>
  );
}
