import { apiGet } from "@/lib/api/http";
import type { Esquema } from "@/types/api";
import type {
  AtributoCatalogo,
  TallaCatalogo,
  TarifaCatalogo,
  TipoProductoCatalogo,
  TipoTarifa,
  UbicacionPersonalizacionCatalogo,
} from "./types";

/**
 * Lecturas de catálogos. Convierten la respuesta del backend a los tipos de `./types`.
 * Por defecto el backend solo devuelve registros activos; `incluirInactivos` es para
 * las pantallas de administración.
 */
interface OpcionesLectura {
  incluirInactivos?: boolean;
}

function consulta(params: Record<string, string | boolean | undefined>) {
  const query = new URLSearchParams();
  for (const [clave, valor] of Object.entries(params)) {
    if (valor === undefined || valor === false) continue;
    query.set(clave, String(valor));
  }
  const texto = query.toString();
  return texto ? `?${texto}` : "";
}

function aTipoProducto(t: Esquema<"TipoProductoRespuesta">): TipoProductoCatalogo {
  return {
    id: t.id,
    codigo: t.codigo,
    nombre: t.nombre,
    orden: t.orden,
    activo: t.activo,
    componentes: {
      camisetas: t.cantidadCamisetas,
      shorts: t.cantidadShorts,
      medias: t.cantidadParesMedias,
      faldas: t.cantidadFaldas,
    },
  };
}

function aUbicacion(u: Esquema<"UbicacionRespuesta">): UbicacionPersonalizacionCatalogo {
  return {
    id: u.id,
    codigo: u.codigo,
    etiqueta: u.nombre,
    orden: u.orden,
    activo: u.activo,
    tiposProductoIds: u.tiposProductoIds,
  };
}

export async function getTiposProducto(opciones: OpcionesLectura = {}): Promise<TipoProductoCatalogo[]> {
  const datos = await apiGet<Esquema<"TipoProductoRespuesta">[]>(
    `/api/catalogos/tipos-producto${consulta({ incluirInactivos: opciones.incluirInactivos })}`,
  );
  return datos.map(aTipoProducto);
}

export async function getTallas(
  tipoProductoId?: string,
  opciones: OpcionesLectura = {},
): Promise<TallaCatalogo[]> {
  return apiGet<TallaCatalogo[]>(
    `/api/catalogos/tallas${consulta({ tipoProductoId, incluirInactivos: opciones.incluirInactivos })}`,
  );
}

export async function getAtributos(opciones: OpcionesLectura = {}): Promise<AtributoCatalogo[]> {
  return apiGet<AtributoCatalogo[]>(
    `/api/catalogos/atributos${consulta({ incluirInactivos: opciones.incluirInactivos })}`,
  );
}

export async function getUbicaciones(opciones: OpcionesLectura = {}): Promise<UbicacionPersonalizacionCatalogo[]> {
  const datos = await apiGet<Esquema<"UbicacionRespuesta">[]>(
    `/api/catalogos/ubicaciones${consulta({ incluirInactivos: opciones.incluirInactivos })}`,
  );
  return datos.map(aUbicacion);
}

/** Historial completo de tarifas, incluidas las cerradas. Solo Administración y Recepción. */
export async function getTarifas(tipo?: TipoTarifa): Promise<TarifaCatalogo[]> {
  return apiGet<TarifaCatalogo[]>(`/api/catalogos/tarifas${consulta({ tipo })}`);
}
