import { redirect } from "next/navigation";
import { apiGet } from "@/lib/api/http";
import type { Esquema } from "@/types/api";
import { loadData } from "@/lib/api/loadData";
import { getUserFromToken } from "@/lib/auth/session";
import { puede } from "@/lib/auth/permisos";
import { getPreparaciones } from "@/features/preparacion/api/preparacion.api";
import { PreparacionLista } from "@/features/preparacion/components/PreparacionLista";
import { getBanderolas } from "@/features/banderolas/api/banderolas.api";
import { BanderolasPedido } from "@/features/banderolas/components/BanderolasPedido";

export default async function PaginaPreparaciones({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [preparaciones, pedido, usuario, banderolas] = await Promise.all([
    loadData(() => getPreparaciones(id)),
    loadData(() => apiGet<Esquema<"PedidoDetalleRespuesta">>(`/api/pedidos/${encodeURIComponent(id)}`)),
    getUserFromToken(),
    loadData(() => getBanderolas(id)),
  ]);
  const vigente = preparaciones.data?.find((item) => item.estado !== "INVALIDADA");
  if (vigente) redirect(`/pedidos/${encodeURIComponent(id)}/preparacion/${encodeURIComponent(vigente.id)}`);

  const puedeCrear = pedido.data?.estado === "EN_DISENO" && puede(usuario?.rol, "preparacion.escribir");
  return <main className="space-y-5 p-6">
    <h1 className="text-2xl font-bold">Preparación de producción</h1>
    {preparaciones.error && <p role="alert">{preparaciones.error}</p>}
    {pedido.error && <p role="alert">{pedido.error}</p>}
    {pedido.data && pedido.data.estado !== "EN_DISENO" && <p className="rounded bg-amber-50 p-3">El pedido no está en Diseño; preparación en solo lectura.</p>}
    {banderolas.data && puede(usuario?.rol, "banderola.ver") && (
      <BanderolasPedido
        pedidoId={id}
        datos={banderolas.data}
        puedeEditar={false}
        puedeVerReferencia={puede(usuario?.rol, "banderola.ver")}
        bloqueo={null}
      />
    )}
    {preparaciones.data && <PreparacionLista pedidoId={id} items={preparaciones.data} puedeCrear={puedeCrear} />}
  </main>;
}
