"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RUTA_SESION_EXPIRADA, type ResultadoAccion } from "@/lib/api/resultado";
import type { EnlaceArchivoComercial } from "../api/comercial.api";

export function useAccionComercial() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciarTransicion] = useTransition();

  function ejecutar<T>(
    accion: () => Promise<ResultadoAccion<T>>,
    alExito?: (datos: T | undefined) => void,
  ) {
    setError(null);
    iniciarTransicion(async () => {
      const resultado = await accion();
      if (resultado.sesionExpirada) {
        router.push(RUTA_SESION_EXPIRADA);
        return;
      }
      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo completar la operación.");
        return;
      }
      alExito?.(resultado.data);
      router.refresh();
    });
  }

  function abrirArchivo(obtener: () => Promise<ResultadoAccion<EnlaceArchivoComercial>>) {
    setError(null);
    const ventana = window.open("", "_blank");
    if (ventana) ventana.opener = null;
    iniciarTransicion(async () => {
      const resultado = await obtener();
      if (resultado.sesionExpirada) {
        ventana?.close();
        router.push(RUTA_SESION_EXPIRADA);
        return;
      }
      if (!resultado.ok || !resultado.data) {
        ventana?.close();
        setError(resultado.error ?? "No se pudo obtener el archivo.");
        return;
      }
      if (!ventana) {
        setError("El navegador bloqueó la ventana. Permite las ventanas emergentes e inténtalo de nuevo.");
        return;
      }
      ventana.location.href = resultado.data.url;
    });
  }

  return { error, pendiente, ejecutar, abrirArchivo, mostrarError: setError };
}
