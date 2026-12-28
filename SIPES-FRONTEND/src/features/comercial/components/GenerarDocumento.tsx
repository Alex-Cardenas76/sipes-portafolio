"use client";

import { useRouter } from "next/navigation";
import { useTransition, useState } from "react";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/resultado";
import { actionCrearProforma } from "../actions/comercial.actions";
import { actionCrearConfirmacion } from "../actions/confirmaciones.actions";
import styles from "./comercial.module.css";

type TipoDocumento = "confirmacion" | "proforma";

interface GenerarDocumentoProps {
  pedidoId: string;
  tipo: TipoDocumento;
  costosConfirmados: boolean;
  reemplazaA: { id: string; version: number } | null;
}

const TEXTOS: Record<TipoDocumento, { crear: string; reemplazar: string; error: string; ruta: string }> = {
  confirmacion: {
    crear: "Generar confirmación",
    reemplazar: "Generar nueva confirmación",
    error: "No se pudo generar la confirmación.",
    ruta: "confirmaciones",
  },
  proforma: {
    crear: "Generar proforma",
    reemplazar: "Generar nueva proforma",
    error: "No se pudo generar la proforma.",
    ruta: "proformas",
  },
};

export function GenerarDocumento({ pedidoId, tipo, costosConfirmados, reemplazaA }: GenerarDocumentoProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciarTransicion] = useTransition();
  const textos = TEXTOS[tipo];

  function generar() {
    setError(null);
    iniciarTransicion(async () => {
      const datos = reemplazaA ? { reemplazaAId: reemplazaA.id } : {};
      const resultado = tipo === "confirmacion" ? await actionCrearConfirmacion(pedidoId, datos) : await actionCrearProforma(pedidoId, datos);
      if (resultado.sesionExpirada) {
        router.replace(RUTA_SESION_EXPIRADA);
        return;
      }
      if (!resultado.ok || !resultado.data) {
        setError(resultado.error ?? textos.error);
        return;
      }
      router.push(`/pedidos/${pedidoId}/comercial/${textos.ruta}/${resultado.data.id}`);
    });
  }

  return (
    <div className={styles.accionesGenerar}>
      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
      {reemplazaA && costosConfirmados && (
        <p className={styles.hint}>Reemplazará la versión V{reemplazaA.version} al emitirse. Lo ya pagado cuenta.</p>
      )}
      <button type="button" className={styles.button} disabled={pendiente || !costosConfirmados} onClick={generar}>
        {pendiente ? "Generando..." : reemplazaA ? textos.reemplazar : textos.crear}
      </button>
      {!costosConfirmados && <p className={styles.hint}>Confirma los costos del pedido para poder generar este documento.</p>}
    </div>
  );
}
