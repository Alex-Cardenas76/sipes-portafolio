import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { loadData } from "@/lib/api/loadData";
import { getAtributos, getTiposProducto } from "@/lib/catalogos/api";
import { getBloques } from "@/lib/bloques/api";
import { getUserFromToken } from "@/lib/auth/session";
import { puede } from "@/lib/auth/permisos";
import { getColoresPedido, getDiseno, imagenVersion } from "@/features/disenos/api/disenos.api";
import { apiGet } from "@/lib/api/http";
import type { Esquema } from "@/types/api";
import { DisenoDetalle } from "@/features/disenos/components/DisenoDetalle";
import detalle from "@/features/disenos/components/disenoDetalle.module.css";

export default async function PaginaDiseno({ params }: { params: Promise<{ id: string; disenoId: string }> }) {
  const { id, disenoId } = await params;
  const [dr, ar, pr, br, colores, pedido, u] = await Promise.all([
    loadData(() => getDiseno(disenoId)),
    loadData(() => getAtributos()),
    loadData(() => getTiposProducto()),
    loadData(() => getBloques(id)),
    loadData(() => getColoresPedido(id)),
    loadData(() => apiGet<Esquema<"PedidoDetalleRespuesta">>(`/api/pedidos/${encodeURIComponent(id)}`)),
    getUserFromToken(),
  ]);
  if (!dr.data && !dr.error) notFound();
  const d = dr.data;
  if (d && d.pedidoId !== id) notFound();
  let miniaturas: Record<string, string> = {};
  if (d) {
    const signed = await Promise.all(
      d.versiones.map(async (v) => {
        const r = await loadData(() => imagenVersion(v.id));
        return [v.id, r.data?.url] as const;
      }),
    );
    miniaturas = Object.fromEntries(signed.filter((x): x is readonly [string, string] => !!x[1]));
  }
  const bloque = br.data?.find((x) => x.tipo === "DISENO");
  const editable =
    puede(u?.rol, "diseno.escribir") &&
    bloque?.estado === "ABIERTO" &&
    !["COLA_PRODUCCION", "EN_PRODUCCION", "LISTO_PARA_ENTREGA", "ENTREGADO", "CANCELADO"].includes(pedido.data?.estado ?? "");
  const aviso = dr.error || ar.error || pr.error || br.error || colores.error || pedido.error;
  return (
    <main>
      <Link className={detalle.volver} href={`/pedidos/${id}/disenos`}>
        <ArrowLeft size={16} aria-hidden="true" /> Volver a diseños
      </Link>
      <div className={detalle.titulo}>
        <h1>{d?.nombre ?? "Detalle de diseño"}</h1>
        {d && (
          <span className={detalle.etiquetas}>
            <span className={detalle.insignia}>{d.tipoJugador === "JUGADOR" ? "Jugador" : "Arquero"}</span>
            <span className={`${detalle.insignia} ${d.activo ? detalle.insigniaOk : ""}`}>{d.activo ? "Activo" : "Inactivo"}</span>
            <span className={`${detalle.insignia} ${d.versionAprobadaId ? detalle.insigniaOk : detalle.insigniaAviso}`}>
              {d.versionAprobadaId ? "Aprobado" : "Sin aprobación"}
            </span>
          </span>
        )}
      </div>
      {aviso && (
        <p role="alert" className="notice" style={{ marginBottom: 12 }}>
          {aviso}
        </p>
      )}
      {d && (
        <DisenoDetalle
          pedidoId={id}
          diseno={d}
          productos={pr.data ?? []}
          atributos={ar.data ?? []}
          rol={u?.rol}
          editable={editable}
          miniaturas={miniaturas}
          coloresPedido={colores.data ?? []}
          estadoBloque={bloque?.estado}
          pedidoEditable={
            !["COLA_PRODUCCION", "EN_PRODUCCION", "LISTO_PARA_ENTREGA", "ENTREGADO", "CANCELADO"].includes(pedido.data?.estado ?? "")
          }
        />
      )}
    </main>
  );
}
