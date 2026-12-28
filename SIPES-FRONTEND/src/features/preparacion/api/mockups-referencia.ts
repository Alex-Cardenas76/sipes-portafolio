import "server-only";

import { getBloquesPedido } from "@/features/pedidos/api/bloques.api";
import { getDisenos, imagenVersion } from "@/features/disenos/api/disenos.api";
import { getPreparacion } from "./preparacion.api";

export async function mockupsDePreparacion(preparacionId: string) {
  const preparacion = await getPreparacion(preparacionId);
  const coincide = async () => {
    const bloque = (await getBloquesPedido(preparacion.pedidoId)).find((item) => item.tipo === "DISENO");
    return bloque?.estado === "CERRADO" && bloque.versiones?.[0]?.id === preparacion.cierreDiseno.id;
  };
  if (!await coincide()) return { disponible: false, mockups: [] };
  const disenos = (await getDisenos(preparacion.pedidoId)).filter((diseno) => diseno.activo && diseno.versionAprobadaId);
  const mockups = await Promise.all(disenos.map(async (diseno) => {
    const version = diseno.versiones.find((item) => item.id === diseno.versionAprobadaId && item.estado === "APROBADO");
    if (!version) return null;
    try {
      const imagen = await imagenVersion(version.id);
      return { id: version.id, nombre: diseno.nombre, numero: version.numero, url: imagen.url };
    } catch {
      return { id: version.id, nombre: diseno.nombre, numero: version.numero, url: null };
    }
  }));
  if (!await coincide()) return { disponible: false, mockups: [] };
  return { disponible: true, mockups: mockups.filter((item) => item !== null) };
}
