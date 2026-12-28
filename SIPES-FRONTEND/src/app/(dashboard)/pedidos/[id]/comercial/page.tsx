import { notFound } from "next/navigation";
import { EmptyState } from "@/components/ui/EmptyState/EmptyState";
import { getPedido } from "@/features/pedidos/api/pedidos.api";
import { getUserFromToken } from "@/lib/auth/session";
import { puede } from "@/lib/auth/permisos";
import { loadData } from "@/lib/api/loadData";
import { getPagos, getProformas, getResumenComercial } from "@/features/comercial/api/comercial.api";
import { getConfirmaciones } from "@/features/comercial/api/confirmaciones.api";
import { getHistorialCostos } from "@/features/comercial/api/costos.api";
import { ComercialView } from "@/features/comercial/components/ComercialView";

export const dynamic = "force-dynamic";

export default async function PaginaComercial({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usuario = await getUserFromToken();
  if (!puede(usuario?.rol, "confirmacion.ver"))
    return <EmptyState title="Acceso denegado" description="Solo Administración y Recepción pueden consultar esta sección." />;
  const [pedidoRes, resumenRes, confirmacionesRes, proformasRes, pagosRes, costosRes] = await Promise.all([
    loadData(() => getPedido(id)),
    loadData(() => getResumenComercial(id)),
    loadData(() => getConfirmaciones(id)),
    loadData(() => getProformas(id)),
    loadData(() => getPagos(id)),
    loadData(() => getHistorialCostos(id)),
  ]);
  if (!pedidoRes.data && !pedidoRes.error) notFound();
  if (!pedidoRes.data) return <EmptyState title="No se pudo cargar el pedido" description={pedidoRes.error ?? undefined} />;
  const errores = [resumenRes.error, confirmacionesRes.error, proformasRes.error, pagosRes.error, costosRes.error].filter(
    (error): error is string => Boolean(error),
  );
  return (
    <main style={{ padding: "1.5rem" }}>
      <ComercialView
        pedidoId={id}
        pedidoCodigo={pedidoRes.data.codigo}
        resumen={resumenRes.data}
        confirmaciones={confirmacionesRes.data ?? []}
        proformas={proformasRes.data ?? []}
        pagos={pagosRes.data ?? []}
        historialCostos={costosRes.data ?? []}
        errores={errores}
      />
    </main>
  );
}
