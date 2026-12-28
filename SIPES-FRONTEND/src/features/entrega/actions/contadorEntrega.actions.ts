"use server";

import { getUserFromToken } from "@/lib/auth/session";
import { getPedido, getPedidos } from "@/features/pedidos/api/pedidos.api";
import { getEntrega } from "../api/entrega.api";
import { listoParaDespacho } from "../utils/disponibilidadDespacho";

export async function actionContarEntregas(): Promise<number | null> {
  const usuario = await getUserFromToken();
  if (!usuario || (usuario.rol !== "RECEPCIONISTA" && usuario.rol !== "DESPACHO")) return null;
  try {
    const pedidos = await getPedidos({ estado: "LISTO_PARA_ENTREGA" });
    const relevantes = usuario.rol === "RECEPCIONISTA"
      ? pedidos.filter((pedido) => pedido.responsableInterno.id === usuario.id)
      : pedidos;
    const resultados = await Promise.all(relevantes.map(async (pedido) => {
      const entrega = await getEntrega(pedido.id);
      if (!entrega) return false;
      if (usuario.rol === "RECEPCIONISTA") return entrega.modalidad !== "RECOJO_EN_LOCAL" && Boolean(entrega.entregadoAgenciaEn);
      if (entrega.entregadoAgenciaEn) return false;
      if (entrega.modalidad === "RECOJO_EN_LOCAL") return listoParaDespacho(entrega, null);
      const detalle = await getPedido(pedido.id);
      return listoParaDespacho(entrega, detalle.bloques.some((bloque) => bloque.tipo === "COMERCIAL" && bloque.estado === "CERRADO"));
    }));
    return resultados.filter(Boolean).length;
  } catch {
    return null;
  }
}
