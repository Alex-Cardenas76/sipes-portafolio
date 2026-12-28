import { notFound } from "next/navigation";
import { getUserFromToken } from "@/lib/auth/session";
import { loadData } from "@/lib/api/loadData";
import {
  getAtributos,
  getTallas,
  getTiposProducto,
  getUbicaciones,
} from "@/lib/catalogos/api";
import { getPedido } from "@/features/pedidos/api/pedidos.api";
import {
  getBloquesPedido,
  getDisenosPedido,
  getGruposPedido,
  getResumenProduccion,
} from "@/features/lista-prendas/api/lista-prendas.api";
import { ListaPrendasView } from "@/features/lista-prendas/components/ListaPrendasView";

export const dynamic = "force-dynamic";

interface ListaPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    vista?: string;
    grupo?: string;
    participante?: string;
    prenda?: string;
  }>;
}

export default async function ListaPage({
  params,
  searchParams,
}: ListaPageProps) {
  const { id } = await params;
  const { vista, grupo, participante, prenda } = await searchParams;

  const [
    usuario,
    pedidoRes,
    gruposRes,
    bloquesRes,
    resumenRes,
    disenosRes,
    tiposProductoRes,
    tallasRes,
    atributosRes,
    ubicacionesRes,
  ] = await Promise.all([
    getUserFromToken(),
    loadData(() => getPedido(id)),
    loadData(() => getGruposPedido(id)),
    loadData(() => getBloquesPedido(id)),
    loadData(() => getResumenProduccion(id)),
    loadData(() => getDisenosPedido(id)),
    loadData(() => getTiposProducto()),
    loadData(() => getTallas()),
    loadData(() => getAtributos()),
    loadData(() => getUbicaciones()),
  ]);

  const pedido = pedidoRes.data;
  if (!pedido) {
    notFound();
  }

  const bloques = bloquesRes.data ?? [];
  const bloqueLista = bloques.find((b) => b.tipo === "LISTA") ?? null;
  const grupos = gruposRes.data ?? [];

  const vistaInicial: "participantes" | "prendas" =
    vista === "prendas" ? "prendas" : "participantes";

  return (
    <main>
      <ListaPrendasView
        pedidoId={id}
        pedidoCodigo={pedido.codigo}
        pedidoEstado={pedido.estado}
        grupos={grupos}
        bloqueLista={bloqueLista}
        resumenProduccion={resumenRes.data}
        tiposProducto={tiposProductoRes.data ?? []}
        tallasCatalogo={tallasRes.data ?? []}
        atributosCatalogo={atributosRes.data ?? []}
        ubicacionesCatalogo={ubicacionesRes.data ?? []}
        disenos={disenosRes.data ?? []}
        rol={usuario?.rol ?? null}
        vistaInicial={vistaInicial}
        grupoInicialId={grupo ?? null}
        participanteInicialId={participante ?? null}
        prendaInicialId={prenda ?? null}
      />
    </main>
  );
}
