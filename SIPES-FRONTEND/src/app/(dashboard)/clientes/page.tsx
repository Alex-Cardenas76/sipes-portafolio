import { Suspense } from "react";
import { getClientes } from "@/lib/clientes/api";
import { getUserFromToken } from "@/lib/auth/session";
import type { RolUsuario } from "@/lib/auth/roles";
import { ClientesTable } from "@/features/clientes/components/ClientesTable";
import { ClientesFiltros } from "@/features/clientes/components/ClientesFiltros";
import { NuevoClienteHeaderAction } from "@/features/clientes/components/NuevoClienteHeaderAction";
import { TableSkeleton } from "@/components/ui/TableSkeleton";
import { loadData } from "@/lib/api/loadData";

export const dynamic = "force-dynamic";

interface ClientesPageProps {
  searchParams: Promise<{ q?: string; tipo?: string; inactivos?: string }>;
}

async function ClientesTableAsync({
  query,
  tipo,
  soloDesactivados,
  rol,
}: {
  query?: string;
  tipo?: string;
  soloDesactivados: boolean;
  rol: RolUsuario | null;
}) {
  const { data, error } = await loadData(() => getClientes(query, soloDesactivados));
  const clientes = (data ?? []).filter(
    (cliente) => cliente.activo === !soloDesactivados && (!tipo || cliente.tipo === tipo),
  );

  return <ClientesTable clientes={clientes} rol={rol} error={error} />;
}

export default async function ClientesPage({ searchParams }: ClientesPageProps) {
  const params = await searchParams;
  const usuario = await getUserFromToken();
  const soloDesactivados = params.inactivos === "1";

  return (
    <main>
      <header className="pageHeader">
        <div>
          <h1>Clientes y Organizaciones</h1>
          <p>Directorio comercial de instituciones, colegios y empresas en SIPES.</p>
        </div>
        <NuevoClienteHeaderAction rol={usuario?.rol ?? null} />
      </header>

      <div style={{ display: "grid", gap: "20px" }}>
        <ClientesFiltros
          busquedaActual={params.q}
          tipoActual={params.tipo}
          soloDesactivados={soloDesactivados}
        />
        <Suspense
          key={`${params.q ?? ""}-${params.tipo ?? ""}-${soloDesactivados}`}
          fallback={<TableSkeleton rows={5} />}
        >
          <ClientesTableAsync
            query={params.q}
            tipo={params.tipo}
            soloDesactivados={soloDesactivados}
            rol={usuario?.rol ?? null}
          />
        </Suspense>
      </div>
    </main>
  );
}
