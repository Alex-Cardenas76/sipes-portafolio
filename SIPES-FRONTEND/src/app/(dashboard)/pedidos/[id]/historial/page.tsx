import { HistorialPedido } from "@/features/historial/components/HistorialPedido";
import { getBloques, getPendientesAcuse, getRegistros, getSolicitudes } from "@/features/historial/api/historial.api";
import type { HistorialInicial } from "@/features/historial/types/historial";
import { SipesApiError } from "@/lib/api/http";
import { notFound } from "next/navigation";
import { getUserFromToken } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function HistorialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getUserFromToken();
  const resultados = await Promise.allSettled([
    getBloques(id),
    getPendientesAcuse(id),
    getSolicitudes(id),
    getRegistros({ pedidoId: id }),
  ]);
  const errores: string[] = [];
  const leer = <T,>(resultado: PromiseSettledResult<T>, fallback: T): T => {
    if (resultado.status === "fulfilled") return resultado.value;
    if (resultado.reason instanceof SipesApiError && resultado.reason.status === 404) notFound();
    errores.push(resultado.reason instanceof Error ? resultado.reason.message : "No se pudo cargar una sección del historial.");
    return fallback;
  };
  const bloques = leer(resultados[0], []);
  const pendientes = leer(resultados[1], null);
  const solicitudes = leer(resultados[2], []);
  const registros = leer(resultados[3], []);
  const inicial: HistorialInicial = {
    bloques,
    pendientes,
    solicitudes,
    registros,
    errores,
  };
  return <HistorialPedido pedidoId={id} inicial={inicial} userRole={user?.rol} />;
}
