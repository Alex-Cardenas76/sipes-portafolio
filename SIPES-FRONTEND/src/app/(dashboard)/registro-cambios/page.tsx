import { RegistroCambiosGlobal } from "@/features/historial/components/RegistroCambiosGlobal";
import { getRegistros } from "@/features/historial/api/historial.api";
import type { RegistroCambio } from "@/features/historial/types/historial";
import { SipesApiError } from "@/lib/api/http";

export const dynamic = "force-dynamic";

interface RegistroCambiosPageProps {
  searchParams: Promise<{
    pedidoId?: string;
    entidad?: string;
    entidadId?: string;
    autorUsuarioId?: string;
    campo?: string;
    origen?: "USUARIO" | "CLIENTE_ENLACE" | "SISTEMA";
    limit?: string;
  }>;
}

export default async function RegistroCambiosPage({ searchParams }: RegistroCambiosPageProps) {
  const params = await searchParams;
  let registros: RegistroCambio[] = [];
  let error: string | null = null;
  try {
    const limit = Number(params.limit);
    registros = await getRegistros({
      pedidoId: params.pedidoId,
      entidad: params.entidad,
      entidadId: params.entidadId,
      autorUsuarioId: params.autorUsuarioId,
      campo: params.campo,
      origen: params.origen,
      limit: Number.isInteger(limit) && limit > 0 ? limit : 1000,
    });
  } catch (reason) {
    error = reason instanceof SipesApiError ? reason.message : "No se pudo cargar el registro de cambios.";
  }
  return <RegistroCambiosGlobal registros={registros} error={error} filtrosIniciales={params} />;
}
