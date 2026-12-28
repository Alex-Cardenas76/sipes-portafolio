import { getUserFromToken } from "@/lib/auth/session";
import { loadData } from "@/lib/api/loadData";
import { getNestingsPedido, getProduccion, getResumenProduccion } from "@/features/produccion/api/produccion.api";
import { ProduccionView } from "@/features/produccion/components/ProduccionView";

export default async function PaginaProduccion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [produccion, resumen, nestings, usuario] = await Promise.all([
    loadData(() => getProduccion(id)),
    loadData(() => getResumenProduccion(id)),
    loadData(() => getNestingsPedido(id)),
    getUserFromToken(),
  ]);
  return (
    <main className="p-4 sm:p-6">
      {(produccion.error || resumen.error) && <p role="alert">{produccion.error || resumen.error}</p>}
      {produccion.data && resumen.data && (
        <ProduccionView pedidoId={id} produccion={produccion.data} resumen={resumen.data} nestings={nestings.data} rol={usuario?.rol} />
      )}
    </main>
  );
}
