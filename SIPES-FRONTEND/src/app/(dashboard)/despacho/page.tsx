import { redirect } from "next/navigation";
import { getUserFromToken } from "@/lib/auth/session";
import { loadData } from "@/lib/api/loadData";
import { getPedido, getPedidos } from "@/features/pedidos/api/pedidos.api";
import { getEntrega } from "@/features/entrega/api/entrega.api";
import { TableroDespacho } from "@/features/entrega/components/TableroDespacho";
import { listoParaDespacho } from "@/features/entrega/utils/disponibilidadDespacho";

export const dynamic = "force-dynamic";

export default async function PaginaDespacho() {
  const usuario = await getUserFromToken();
  if (!usuario || !["ADMINISTRADOR", "RECEPCIONISTA", "DESPACHO"].includes(usuario.rol)) redirect("/pedidos");

  const [pendientes, entregados] = await Promise.all([
    loadData(() => getPedidos({ estado: "LISTO_PARA_ENTREGA" })),
    loadData(() => getPedidos({ estado: "ENTREGADO" })),
  ]);
  const pedidos = [...(pendientes.data ?? []), ...(entregados.data ?? [])];
  const trabajos = await Promise.all(pedidos.map(async (pedido) => {
    const [entrega, detalle] = await Promise.all([
      loadData(() => getEntrega(pedido.id)),
      pedido.estado === "LISTO_PARA_ENTREGA" ? loadData(() => getPedido(pedido.id)) : Promise.resolve(null),
    ]);
    const comercialCerrado = detalle?.data
      ? detalle.data.bloques.some((bloque) => bloque.tipo === "COMERCIAL" && bloque.estado === "CERRADO")
      : null;
    return { pedido, entrega: entrega.data, error: entrega.error, comercialCerrado };
  }));

  const sinVerificar = trabajos.some(({ pedido, entrega, error, comercialCerrado }) =>
    pedido.estado === "LISTO_PARA_ENTREGA" && (Boolean(error) || (Boolean(entrega) && entrega?.modalidad !== "RECOJO_EN_LOCAL" && comercialCerrado === null)),
  );
  const disponibles = trabajos.filter(({ pedido, entrega, comercialCerrado }) =>
    pedido.estado === "ENTREGADO" || Boolean(entrega?.entregadoAgenciaEn) || listoParaDespacho(entrega, comercialCerrado),
  );
  return <TableroDespacho trabajos={disponibles} errorPendientes={pendientes.error} errorEntregados={entregados.error} sinVerificar={sinVerificar} rol={usuario.rol} usuarioId={usuario.id} />;
}
