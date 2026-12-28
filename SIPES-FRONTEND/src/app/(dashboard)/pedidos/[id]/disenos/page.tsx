import { loadData } from "@/lib/api/loadData";
import { getTiposProducto } from "@/lib/catalogos/api";
import { getBloques } from "@/lib/bloques/api";
import { getUserFromToken } from "@/lib/auth/session";
import { puede } from "@/lib/auth/permisos";
import { getColoresPedido, getDiagnostico, getDisenos, imagenVersion } from "@/features/disenos/api/disenos.api";
import { apiGet } from "@/lib/api/http";
import type { Esquema } from "@/types/api";
import { DisenosLista } from "@/features/disenos/components/DisenosLista";
import { PaletaPedido } from "@/features/disenos/components/PaletaPedido";

export default async function PaginaDisenos({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [d, p, b, diagnostico, pedido, u, colores] = await Promise.all([
    loadData(() => getDisenos(id)),
    loadData(() => getTiposProducto()),
    loadData(() => getBloques(id)),
    loadData(() => getDiagnostico(id)),
    loadData(() => apiGet<Esquema<"PedidoDetalleRespuesta">>(`/api/pedidos/${encodeURIComponent(id)}`)),
    getUserFromToken(),
    loadData(() => getColoresPedido(id)),
  ]);
  const bloque = b.data?.find((x) => x.tipo === "DISENO");
  const editable =
    puede(u?.rol, "diseno.escribir") &&
    bloque?.estado === "ABIERTO" &&
    !["COLA_PRODUCCION", "EN_PRODUCCION", "LISTO_PARA_ENTREGA", "ENTREGADO", "CANCELADO"].includes(pedido.data?.estado ?? "");
  const disenos = d.data ?? [];
  const ultimasVersiones = disenos.flatMap((diseno) => [...diseno.versiones].sort((a, b) => b.numero - a.numero).slice(0, 1));
  const ultimaPorDiseno = new Map(ultimasVersiones.map((version) => [version.disenoId, version]));
  const coloresEnUso = disenos.flatMap((diseno) => {
    if (!diseno.activo) return [];
    const aprobada = diseno.versiones.find((version) => version.id === diseno.versionAprobadaId);
    const reciente = ultimaPorDiseno.get(diseno.id);
    const vigente = bloque?.estado === "ABIERTO" && reciente && reciente.estado !== "RECHAZADO"
      ? reciente
      : aprobada;
    return vigente?.colores ?? [];
  });
  const firmadas = await Promise.all(
    ultimasVersiones.map(async (v) => {
      const r = await loadData(() => imagenVersion(v.id));
      return [v.id, r.data?.url] as const;
    }),
  );
  const miniaturas = Object.fromEntries(firmadas.filter((x): x is readonly [string, string] => !!x[1]));
  const pedidoEditable = !["COLA_PRODUCCION", "EN_PRODUCCION", "LISTO_PARA_ENTREGA", "ENTREGADO", "CANCELADO"].includes(
    pedido.data?.estado ?? "",
  );
  const aviso = d.error || p.error || diagnostico.error || pedido.error || colores.error;
  return (
    <main>
      {aviso && (
        <p role="alert" className="notice" style={{ marginBottom: 12 }}>
          {aviso}
        </p>
      )}
      <DisenosLista
        pedidoId={id}
        disenos={disenos}
        productos={p.data ?? []}
        editable={editable}
        miniaturas={miniaturas}
        diagnostico={diagnostico.data ?? undefined}
        estadoBloque={bloque?.estado}
        rol={u?.rol}
        pedidoEditable={pedidoEditable}
      >
        {d.data && (
          <PaletaPedido pedidoId={id} enUso={coloresEnUso} colores={colores.data ?? []} editable={editable} />
        )}
      </DisenosLista>
    </main>
  );
}
