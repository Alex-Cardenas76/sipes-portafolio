import { PedidosTable } from "@/features/pedidos/components/PedidosTable";
import { PedidosKpis } from "@/features/pedidos/components/PedidosKpis";
import { PedidosFiltros } from "@/features/pedidos/components/PedidosFiltros";
import { NuevoPedidoHeaderAction } from "@/features/pedidos/components/NuevoPedidoHeaderAction";
import { getPedidos } from "@/features/pedidos/api/pedidos.api";
import { getClientes } from "@/lib/clientes/api";
import { getDisenadores, getUsuarios } from "@/features/usuarios/api/usuarios.api";
import { getUserFromToken } from "@/lib/auth/session";
import shared from "@/components/ui/table/tableShared.module.css";
import { loadData } from "@/lib/api/loadData";
import { puede } from "@/lib/auth/permisos";

export const dynamic = "force-dynamic";

interface PedidosPageProps {
  searchParams: Promise<{ estado?: string; q?: string; deporte?: string; disenadorId?: string }>;
}

export default async function PedidosPage({ searchParams }: PedidosPageProps) {
  const params = await searchParams;
  const usuario = await getUserFromToken();
  const esAdministrador = usuario?.rol === "ADMINISTRADOR";
  const puedeConsultarDisenadores = usuario?.rol === "ADMINISTRADOR" || usuario?.rol === "RECEPCIONISTA";
  const [clientesResult, usuariosResult, disenadoresResult] = await Promise.all([
    loadData(() => getClientes()),
    esAdministrador ? loadData(() => getUsuarios()) : Promise.resolve({ data: [], error: null }),
    puedeConsultarDisenadores ? loadData(() => getDisenadores()) : Promise.resolve({ data: [], error: null }),
  ]);
  const clientes = (clientesResult.data ?? []).map((c) => ({
    id: c.id,
    nombre: c.nombreFacturacion,
    tipo: c.tipo,
    contactos: c.contactos,
  }));
  const usuarios = usuariosResult.data ?? [];

  const responsables = (usuarios ?? [])
    .filter((u) => u.activo && u.rol === "RECEPCIONISTA")
    .map((u) => ({ id: u.id, nombre: u.nombre }));
  const disenadores = (disenadoresResult.data ?? [])
    .filter((u) => u.activo)
    .map((u) => ({ id: u.id, nombre: u.nombre }));
  const filtros = {
    estado: params.estado,
    q: params.q,
    deporte: params.deporte,
    disenadorId: params.disenadorId,
  };
  const pedidosResult = await loadData(() => getPedidos(filtros));
  const pedidos = pedidosResult.data ?? [];

  // Las opciones del filtro salen de la lista sin filtrar, para que al elegir un deporte no desaparezcan las demás.
  const hayFiltros = Object.values(filtros).some(Boolean);
  const base = hayFiltros ? (await loadData(() => getPedidos({}))).data ?? [] : pedidos;
  const deportes = [...new Set([...base.map((p) => p.deporte?.trim()), params.deporte?.trim()].filter((d): d is string => Boolean(d)))].sort((a, b) => a.localeCompare(b, "es"));

  return (
    <main>
      <header className="pageHeader">
        <div>
          <h1>Pedidos</h1>
          <p>Gestión operativa y seguimiento de pedidos en taller.</p>
        </div>
        <NuevoPedidoHeaderAction
          clientes={clientes}
          responsables={responsables}
          disenadores={disenadores}
          esAdministrador={esAdministrador}
          puedeCrear={puede(usuario?.rol, "pedido.crear")}
        />
      </header>

      {clientesResult.error && (
        <div className={shared.inlineWarning} role="alert">
          {`Clientes: ${clientesResult.error}`}
        </div>
      )}

      <PedidosKpis pedidos={pedidos} />

      <PedidosFiltros estadoActual={params.estado} deporteActual={params.deporte} disenadorActual={params.disenadorId} busquedaActual={params.q} disenadores={disenadores} deportes={deportes} />

      <PedidosTable pedidos={pedidos} error={pedidosResult.error} />
    </main>
  );
}
