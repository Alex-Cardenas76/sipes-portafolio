import { notFound } from "next/navigation";
import { apiGet } from "@/lib/api/http";
import type { Esquema } from "@/types/api";
import { loadData } from "@/lib/api/loadData";
import { getUserFromToken } from "@/lib/auth/session";
import { getPreparacion, getPreviewParte } from "@/features/preparacion/api/preparacion.api";
import { PreparacionPartes } from "@/features/preparacion/components/PreparacionPartes";
import { puede } from "@/lib/auth/permisos";
import { getBanderolas } from "@/features/banderolas/api/banderolas.api";
import { BanderolasPedido } from "@/features/banderolas/components/BanderolasPedido";
import { bloqueoDeReferencia } from "@/features/banderolas/utils/estado";

export default async function PaginaPreparacion({ params }: { params: Promise<{ id: string; preparacionId: string }> }) {
  const { id, preparacionId } = await params;
  const [pr, pedido, usuario, banderolas] = await Promise.all([
    loadData(() => getPreparacion(preparacionId)),
    loadData(() => apiGet<Esquema<"PedidoDetalleRespuesta">>("/api/pedidos/" + encodeURIComponent(id))),
    getUserFromToken(),
    loadData(() => getBanderolas(id)),
  ]);
  if (!pr.data && !pr.error) notFound();
  if (pr.data && pr.data.pedidoId !== id) notFound();
  const previews: Record<string, string> = {};
  if (pr.data) {
    const resultados = await Promise.all(pr.data.partes.filter((parte) => parte.tienePreview).map(async (parte) => {
      const enlace = await loadData(() => getPreviewParte(preparacionId, parte.id));
      return [parte.id, enlace.data?.url] as const;
    }));
    Object.assign(previews, Object.fromEntries(resultados.filter((item): item is readonly [string, string] => !!item[1])));
  }
  return <main className="space-y-5 p-4 sm:p-6">
    {pr.error && <p role="alert">{pr.error}</p>}{pedido.error && <p role="alert">{pedido.error}</p>}
    {pr.data && <PreparacionPartes pedidoId={id} preparacion={pr.data} rol={usuario?.rol} editable={pedido.data?.estado === "EN_DISENO"} previews={previews} referenciaBanderolas={banderolas.data && puede(usuario?.rol, "banderola.ver") ? <BanderolasPedido pedidoId={id} datos={banderolas.data} puedeEditar={false} puedeVerReferencia bloqueo={bloqueoDeReferencia(pr.data.estado)} /> : null} />}
  </main>;
}
