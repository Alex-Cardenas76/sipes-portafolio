"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";
import { actionActualizarEstadoPedido } from "../actions/pedidos.actions";
import type { AvanceTopbar } from "../utils/avanceTopbar";
import styles from "./pedidos.module.css";

export function AvanzarTopbar({
  pedidoId,
  codigo,
  avance,
  puedeAvanzar,
}: {
  pedidoId: string;
  codigo: string;
  avance: AvanceTopbar;
  puedeAvanzar: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciarTransicion] = useTransition();
  const router = useRouter();

  function confirmar() {
    setError(null);
    iniciarTransicion(async () => {
      const resultado = await actionActualizarEstadoPedido(pedidoId, avance.destino);
      if (!resultado.ok) return setError(resultado.error ?? "No se pudo avanzar el pedido.");
      setAbierto(false);
      router.refresh();
    });
  }

  if (!puedeAvanzar)
    return (
      <span className={styles.avanceInformativo} title={`${avance.etiqueta}: pendiente de un usuario autorizado`}>
        <CheckCircle2 size={14} />
        <span>Listo para avanzar</span>
      </span>
    );
  return (
    <>
      <button
        type="button"
        className={styles.avanceTopbar}
        onClick={() => {
          setError(null);
          setAbierto(true);
        }}
        aria-label={`${avance.etiqueta} para el pedido ${codigo}`}
        title={avance.etiqueta}
      >
        <span className={styles.avanceTexto}>Avanzar</span>
        <span className={styles.avanceFlecha} aria-hidden="true">
          <ArrowRight size={16} strokeWidth={2.7} />
        </span>
      </button>
      <ModalConfirmacion
        isOpen={abierto}
        onClose={() => setAbierto(false)}
        onConfirm={confirmar}
        title={avance.etiqueta}
        description={
          <>
            <p>¿Deseas avanzar el pedido {codigo} a la siguiente etapa?</p>
            {avance.destino === "COLA_PRODUCCION" && (
              <p>La preparación está aprobada. Al enviarlo a cola ya no se podrán reabrir Lista ni Diseño.</p>
            )}
            {error && (
              <p role="alert" className={styles.avanceError}>
                {error}
              </p>
            )}
          </>
        }
        confirmText="Confirmar avance"
        isPending={pendiente}
      />
    </>
  );
}
