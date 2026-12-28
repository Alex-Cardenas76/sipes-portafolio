import { notFound } from "next/navigation";
import { EmptyState } from "@/components/ui/EmptyState/EmptyState";
import { getUserFromToken } from "@/lib/auth/session";
import { puede } from "@/lib/auth/permisos";
import { loadData } from "@/lib/api/loadData";
import { getProforma, getResumenComercial } from "@/features/comercial/api/comercial.api";
import { getDocumentoProforma } from "@/features/comercial/api/documento-proforma";
import { ProformaDetalleView } from "@/features/comercial/components/ProformaDetalleView";

export const dynamic = "force-dynamic";

export default async function PaginaDetalleProforma({ params }: { params: Promise<{ id: string; proformaId: string }> }) {
  const { id, proformaId } = await params;
  const usuario = await getUserFromToken();
  if (!puede(usuario?.rol, "comercial.ver"))
    return <EmptyState title="Acceso denegado" description="Solo Administración y Recepción pueden consultar esta proforma." />;
  const [proformaRes, resumenRes, documentoRes] = await Promise.all([
    loadData(() => getProforma(proformaId)),
    loadData(() => getResumenComercial(id)),
    loadData(() => getDocumentoProforma(proformaId)),
  ]);
  if (!proformaRes.data && !proformaRes.error) notFound();
  if (proformaRes.data && proformaRes.data.pedidoId !== id) notFound();
  if (!proformaRes.data) return <EmptyState title="No se pudo cargar la proforma" description={proformaRes.error ?? undefined} />;
  return (
    <main style={{ padding: "1.5rem" }}>
      <ProformaDetalleView
        pedidoId={id}
        proforma={proformaRes.data}
        errorResumen={resumenRes.error}
        bloqueado={Boolean(resumenRes.data?.comercialCerrado)}
        documento={documentoRes.data}
        errorDocumento={documentoRes.error}
      />
    </main>
  );
}
