import { notFound } from "next/navigation";
import { EmptyState } from "@/components/ui/EmptyState/EmptyState";
import { getPedido } from "@/features/pedidos/api/pedidos.api";
import { getUserFromToken } from "@/lib/auth/session";
import { puede } from "@/lib/auth/permisos";
import { loadData } from "@/lib/api/loadData";
import { getResumenComercial } from "@/features/comercial/api/comercial.api";
import { getConfirmacion, getDocumentoConfirmacion } from "@/features/comercial/api/confirmaciones.api";
import { ConfirmacionDetalleView } from "@/features/comercial/components/ConfirmacionDetalleView";

export const dynamic = "force-dynamic";

export default async function PaginaDetalleConfirmacion({ params }: { params: Promise<{ id: string; confirmacionId: string }> }) {
  const { id, confirmacionId } = await params;
  const usuario = await getUserFromToken();
  if (!puede(usuario?.rol, "confirmacion.ver"))
    return <EmptyState title="Acceso denegado" description="Solo Administración y Recepción pueden consultar la confirmación." />;
  const [confirmacionRes, pedidoRes, resumenRes, documentoRes] = await Promise.all([
    loadData(() => getConfirmacion(confirmacionId)),
    loadData(() => getPedido(id)),
    loadData(() => getResumenComercial(id)),
    loadData(() => getDocumentoConfirmacion(confirmacionId)),
  ]);
  if (!confirmacionRes.data && !confirmacionRes.error) notFound();
  if (confirmacionRes.data && confirmacionRes.data.pedidoId !== id) notFound();
  if (!confirmacionRes.data) return <EmptyState title="No se pudo cargar la confirmación" description={confirmacionRes.error ?? undefined} />;
  const pedido = pedidoRes.data;
  const contacto = {
    nombre: pedido?.contactoCliente?.nombreCompleto ?? pedido?.cliente.nombreFacturacion ?? "",
    telefono: pedido?.contactoCliente?.telefono ?? "",
  };
  return (
    <main style={{ padding: "1.5rem" }}>
      <ConfirmacionDetalleView
        pedidoId={id}
        confirmacion={confirmacionRes.data}
        errorResumen={resumenRes.error}
        bloqueado={Boolean(resumenRes.data?.comercialCerrado)}
        documento={documentoRes.data}
        errorDocumento={documentoRes.error}
        contacto={contacto}
        puedeGestionar={puede(usuario?.rol, "confirmacion.aceptar")}
      />
    </main>
  );
}
