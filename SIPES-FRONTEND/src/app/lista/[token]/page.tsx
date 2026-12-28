import { SipesApiError } from "@/lib/api/http";
import { getAtributosPortal, getDisenosPortal, getListaPortal, getTallasPortal, getUbicacionesPortal } from "@/features/portal-cliente/api/portal.api";
import { PortalParticipantes } from "@/features/portal-cliente/components/PortalParticipantes";
import { ConfirmarLista } from "@/features/portal-cliente/components/ConfirmarLista";
import type { Esquema } from "@/types/api";
import estilos from "@/features/portal-cliente/components/portalLista.module.css";

type ListaPortal = Esquema<"ListaPortalClienteRespuesta">;

function mensajeEnlace(status: number | null) {
  if (status === 404) return "Enlace no encontrado";
  if (status === 410) return "Este enlace venció";
  if (status === 403) return "Este enlace fue reemplazado";
  return "Enlace no disponible";
}

export default async function ListaPortal({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  let lista: ListaPortal | null = null;
  let estadoError: number | null = null;

  try {
    lista = await getListaPortal(token);
  } catch (error) {
    estadoError = error instanceof SipesApiError ? error.status : null;
  }

  if (!lista) {
    return (
      <main className="mx-auto max-w-xl p-6">
        <h1 className="text-2xl font-bold">{mensajeEnlace(estadoError)}</h1>
        <p className="mt-3">Comunícate con Sublitex para solicitar un enlace nuevo.</p>
      </main>
    );
  }

  const [tallas, disenos, ubicaciones, atributos] = await Promise.all([
    getTallasPortal(token).catch(() => null),
    getDisenosPortal(token).catch(() => null),
    getUbicacionesPortal(token).catch(() => []),
    getAtributosPortal(token).catch(() => []),
  ]);

  return (
    <main className={estilos.pagina}>
      <div className={estilos.contenido}>
        <header className={estilos.encabezado}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-sublitex.png" alt="SubliteX" className={estilos.logo} />
          <div>
            <h1>Completa los datos de tu pedido</h1>
            <p>Pedido {lista.pedido.codigo} · Puedes completar la lista hasta el {new Date(lista.expiraEn).toLocaleString("es-PE")}</p>
          </div>
        </header>
        <PortalParticipantes token={token} grupos={lista.grupos} tallas={tallas ?? []} errorTallas={tallas === null} disenos={disenos ?? []} errorDisenos={disenos === null} ubicaciones={ubicaciones} atributos={atributos} />
        <ConfirmarLista token={token} grupos={lista.grupos} />
      </div>
    </main>
  );
}
