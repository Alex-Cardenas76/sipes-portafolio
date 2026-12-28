"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  RUTA_SESION_EXPIRADA,
  type ResultadoAccion,
} from "@/lib/api/resultado";

export function useSesionExpirada() {
  const router = useRouter();

  return useCallback(
    (resultado: Pick<ResultadoAccion<unknown>, "sesionExpirada">): boolean => {
      if (!resultado.sesionExpirada) return false;

      router.replace(RUTA_SESION_EXPIRADA);
      return true;
    },
    [router],
  );
}
