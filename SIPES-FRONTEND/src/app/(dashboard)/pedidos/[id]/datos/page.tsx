import { notFound } from "next/navigation";
import { getPedido } from "@/features/pedidos/api/pedidos.api";
import { getDocumentosFuente } from "@/features/pedidos/api/documentos.api";
import { getCliente } from "@/lib/clientes/api";
import { getResumenProduccion } from "@/features/lista-prendas/api/lista-prendas.api";
import { getUsuarios, getDisenadores } from "@/features/usuarios/api/usuarios.api";
import { getUserFromToken } from "@/lib/auth/session";
import { loadData } from "@/lib/api/loadData";
import { puede } from "@/lib/auth/permisos";
import { esEstadoTerminal } from "@/lib/pedidos/estados";
import { PedidoIdentificacion } from "@/features/pedidos/components/PedidoIdentificacion";
import { getRegalos } from "@/features/regalos/api/regalos.api";
import { RegalosPedido } from "@/features/regalos/components/RegalosPedido";
import { RegalosResumen } from "@/features/regalos/components/RegalosResumen";
import { getBanderolas } from "@/features/banderolas/api/banderolas.api";
import { BanderolasPedido } from "@/features/banderolas/components/BanderolasPedido";
import { bloqueoDeReferencia } from "@/features/banderolas/utils/estado";
import { getPreparaciones } from "@/features/preparacion/api/preparacion.api";
import { DocumentosFuente } from "@/features/pedidos/components/DocumentosFuente";
import styles from "@/features/pedidos/components/pedidos.module.css";
import shared from "@/components/ui/table/tableShared.module.css";

export const dynamic = "force-dynamic";

export default async function PedidoDatosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pedidoResult = await loadData(() => getPedido(id));
  if (!pedidoResult.data) notFound();
  const pedido = pedidoResult.data;
  const usuario = await getUserFromToken();
  const puedeConsultarDisenadores = usuario?.rol === "ADMINISTRADOR" || usuario?.rol === "RECEPCIONISTA";
  const gestionaRegalos = puede(usuario?.rol, "regalos.gestionar");
  const sinDatos = Promise.resolve({ data: null, error: null });
  const [documentosResult, usuariosResult, disenadoresResult, clienteResult, regalosResult, resumenResult, banderolasResult, preparacionesResult] = await Promise.all([
    loadData(() => getDocumentosFuente(id)),
    usuario?.rol === "ADMINISTRADOR" ? loadData(() => getUsuarios()) : Promise.resolve({ data: [], error: null }),
    puedeConsultarDisenadores ? loadData(() => getDisenadores()) : Promise.resolve({ data: [], error: null }),
    loadData(() => getCliente(pedido.cliente.id)),
    gestionaRegalos ? loadData(() => getRegalos(id)) : sinDatos,
    gestionaRegalos ? sinDatos : loadData(() => getResumenProduccion(id)),
    puede(usuario?.rol, "banderola.ver") ? loadData(() => getBanderolas(id)) : sinDatos,
    puede(usuario?.rol, "banderola.referencia") ? loadData(() => getPreparaciones(id)) : sinDatos,
  ]);
  const usuarios = usuariosResult.data ?? [];
  const responsables = usuarios.filter((item) => item.activo && item.rol === "RECEPCIONISTA").map((item) => ({ id: item.id, nombre: item.nombre }));
  const disenadores = (disenadoresResult.data ?? []).filter((item) => item.activo).map((item) => ({ id: item.id, nombre: item.nombre }));
  const contactos = clienteResult.data?.contactos.map((item) => ({ id: item.id, nombreCompleto: item.nombreCompleto })) ?? [];
  const terminal = esEstadoTerminal(pedido.estado);
  const listaCerrada = pedido.bloques.some((bloque) => bloque.tipo === "LISTA" && bloque.estado === "CERRADO");
  const preparacionVigente = preparacionesResult.data?.find((item) => item.estado !== "INVALIDADA");
  const bloqueoBanderola = terminal ? "Este pedido es de solo lectura." : preparacionesResult.error ? "No se pudo comprobar el estado de la preparación." : bloqueoDeReferencia(preparacionVigente?.estado);

  return (
    <main className={styles.paginaDatos}>
      <header className="pageHeader"><div><h1>Datos del pedido</h1><p>{pedido.codigo} · {pedido.cliente.nombreFacturacion}</p></div></header>
      {terminal && <div className={shared.inlineWarning} role="status">Este pedido es terminal y sus datos son de solo lectura.</div>}
      {pedido.motivoCancelacion && (
        <div className={shared.inlineWarning} role="status">
          Motivo de cancelación: {pedido.motivoCancelacion}
        </div>
      )}
      <div className={styles.datosCuerpo}>
      <PedidoIdentificacion
        pedido={pedido}
        responsables={responsables}
        contactos={contactos}
        disenadores={disenadores}
        puedeEditar={puede(usuario?.rol, "pedido.editar") && !terminal}
      />
      {regalosResult.data ? (
        <RegalosPedido pedidoId={id} regalos={regalosResult.data} listaCerrada={listaCerrada} puedeEditar={!terminal} />
      ) : (
        <RegalosResumen regalo={resumenResult.data?.regalo ?? null} />
      )}
      {banderolasResult.error && <div className={shared.inlineWarning} role="alert">No se pudieron cargar las banderolas: {banderolasResult.error}</div>}
      {banderolasResult.data && (
        <BanderolasPedido pedidoId={id} datos={banderolasResult.data} puedeEditar={puede(usuario?.rol, "banderola.referencia")} puedeVerReferencia bloqueo={bloqueoBanderola} />
      )}
      <DocumentosFuente pedidoId={id} documentos={documentosResult.data ?? []} puedeSubir={!terminal && puede(usuario?.rol, "lista.documentosFuente")} error={documentosResult.error} />
      </div>
    </main>
  );
}
