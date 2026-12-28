import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { apiGet } from "@/lib/api/http";
import { loadData } from "@/lib/api/loadData";
import { getPedido, getTotalPrendasPedido } from "@/features/pedidos/api/pedidos.api";
import { getDisenos } from "@/features/disenos/api/disenos.api";
import { getBloquesPedido, getVersionesPendientesAcuse } from "@/features/pedidos/api/bloques.api";
import { PedidoStepper } from "@/features/pedidos/components/PedidoStepper";
import { PedidoGuiaEtapa } from "@/features/pedidos/components/PedidoGuiaEtapa";
import { ResumenEntrega, type DatoResumenEntrega } from "@/features/pedidos/components/ResumenEntrega";
import { getEntrega, getEntregaRegalo } from "@/features/entrega/api/entrega.api";
import { PedidoCancelacion } from "@/features/pedidos/components/PedidoCancelacion";
import { EstadoPedidoBadge } from "@/components/ui/EstadoPedidoBadge/EstadoPedidoBadge";
import { sePuedeCancelar } from "@/lib/pedidos/estados";
import { puede } from "@/lib/auth/permisos";
import { getUserFromToken } from "@/lib/auth/session";
import type { Esquema } from "@/types/api";
import styles from "@/features/pedidos/components/pedidos.module.css";
import shared from "@/components/ui/table/tableShared.module.css";

export const dynamic = "force-dynamic";

const BLOQUES_INFO = {
  DISENO: { nombre: "Diseño", ruta: "disenos" },
  LISTA: { nombre: "Lista de prendas", ruta: "lista" },
  COMERCIAL: { nombre: "Comercial", ruta: "comercial" },
} as const;
const ETIQUETA_BLOQUE: Record<string, string> = { ABIERTO: "Abierto", EN_REVISION: "En revisión", CERRADO: "Cerrado" };

export default async function PedidoResumenPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pedidoResult = await loadData(() => getPedido(id));
  if (!pedidoResult.data) {
    if (pedidoResult.error?.includes("No se encontró")) notFound();
    return (
      <div className={shared.inlineWarning} role="alert">
        {pedidoResult.error ?? "No se pudo cargar el pedido."}
      </div>
    );
  }
  const pedido = pedidoResult.data;
  const usuario = await getUserFromToken();
  const bloquesResult = await loadData(() => getBloquesPedido(id));
  const pendientesResult = await loadData(() => getVersionesPendientesAcuse(id));
  const totalPrendasResult = await loadData(() => getTotalPrendasPedido(id));
  const comercial = puede(usuario?.rol, "comercial.ver")
    ? await loadData(() => apiGet<Esquema<"ResumenComercialRespuesta">>(`/api/pedidos/${encodeURIComponent(id)}/comercial`))
    : { data: null, error: null };
  const disenosResult = await loadData(() => getDisenos(id));
  const enEntrega = pedido.estado === "LISTO_PARA_ENTREGA" || pedido.estado === "ENTREGADO";
  const verEntrega = enEntrega && puede(usuario?.rol, "entrega.ver");
  const entregaResult = verEntrega ? await loadData(() => getEntrega(id)) : { data: null, error: null };
  const regaloResult =
    verEntrega && puede(usuario?.rol, "entrega.regalo")
      ? await loadData(() => getEntregaRegalo(id))
      : { data: null, error: null };

  // Qué falta en cada bloque mientras sigue abierto.
  const disenosActivos = (disenosResult.data ?? []).filter((d) => d.activo);
  const disenosAprobados = disenosActivos.filter((d) => {
    const ultima = [...d.versiones].sort((a, b) => b.numero - a.numero)[0];
    return ultima?.estado === "APROBADO";
  }).length;
  const totalPrendas = totalPrendasResult.data ?? 0;
  const confirmacion = comercial.data?.confirmacionActiva;
  const MODALIDADES: Record<string, string> = {
    RECOJO_EN_LOCAL: "Recojo en local",
    ENVIO_LOCAL: "Envío local",
    ENVIO_PROVINCIA: "Envío a provincia",
  };
  const entrega = entregaResult.data;
  const regalo = regaloResult.data;
  const datosEntrega: DatoResumenEntrega[] = [
    { etiqueta: "Modalidad", valor: entrega ? (MODALIDADES[entrega.modalidad] ?? entrega.modalidad) : null },
    {
      etiqueta: entrega?.modalidad === "RECOJO_EN_LOCAL" ? "Persona autorizada" : "Destinatario",
      valor: entrega?.nombreCompleto ? `${entrega.nombreCompleto}${entrega.dni ? ` · DNI ${entrega.dni}` : ""}` : null,
    },
    {
      etiqueta: "Regalo",
      valor: !regalo
        ? null
        : !regalo.tieneRegalos
          ? "No aplica"
          : regalo.entregado
            ? `${regalo.entregado.camisetasEntregadas} camiseta(s) · ${regalo.entregado.cintasEntregadas} cinta(s) · ${regalo.entregado.banderolasEntregadas} banderola(s)`
            : "Falta registrar",
    },
    ...(comercial.data
      ? [
          {
            etiqueta: "Pago",
            valor: `Pagado S/ ${comercial.data.pagado}${comercial.data.saldo != null ? ` · Saldo S/ ${comercial.data.saldo}` : ""}`,
          },
        ]
      : []),
  ];
  const avance: Record<string, string> = {
    DISENO:
      disenosActivos.length === 0
        ? "Sin diseños creados"
        : `${disenosAprobados} de ${disenosActivos.length} ${disenosActivos.length === 1 ? "diseño aprobado" : "diseños aprobados"}`,
    LISTA: totalPrendas > 0 ? `${totalPrendas} prendas contratadas` : "Sin prendas contratadas",
    COMERCIAL: !comercial.data
      ? "Sin datos"
      : confirmacion
        ? `Confirmación v${confirmacion.version}${comercial.data.saldo != null ? ` · Saldo S/ ${comercial.data.saldo}` : ""}`
        : "Sin confirmación",
  };

  return (
    <main className={styles.resumenPagina}>
      <header className="pageHeader">
        <div>
          <p className={styles.code}>{pedido.codigo}</p>
          <div className={styles.resumenTitulo}>
            <h1>{pedido.nombreProyecto || "Pedido sin nombre de proyecto"}</h1>
            <EstadoPedidoBadge estado={pedido.estado} />
          </div>
          <p>
            {pedido.cliente.nombreFacturacion} · {pedido.deporte || "Deporte no registrado"}
          </p>
        </div>
        <div className={`${styles.sectionTitleRow} ${styles.resumenAcciones}`}>
          {puede(usuario?.rol, "pedido.cancelar") && sePuedeCancelar(pedido.estado) && <PedidoCancelacion pedidoId={pedido.id} />}
        </div>
      </header>

      <div style={{ margin: "16px 0" }}>
        <PedidoStepper estado={pedido.estado} />
      </div>
      {totalPrendasResult.error && (
        <p className={shared.inlineWarning} role="alert">
          {totalPrendasResult.error}
        </p>
      )}
      {bloquesResult.error && (
        <p className={shared.inlineWarning} role="alert">
          {bloquesResult.error}
        </p>
      )}
      <div className={styles.resumenCuerpo}>
        <div className={styles.resumenPrincipal}>
          {enEntrega && verEntrega ? (
            <ResumenEntrega
              entregado={pedido.estado === "ENTREGADO"}
              fechaEntrega={pedido.entregadoEn ? formatDateTime(pedido.entregadoEn) : null}
              datos={datosEntrega}
              rutaEntrega={`/pedidos/${pedido.id}/entrega`}
            />
          ) : (
            <PedidoGuiaEtapa
              pedido={pedido}
              bloques={bloquesResult.data ?? []}
              rol={usuario?.rol}
              totalPrendas={totalPrendasResult.data ?? 0}
            />
          )}

          <section>
            <div className={styles.panel}>
              <div className={styles.panelHeader}>
                <h2>Bloques</h2>
              </div>
              <div className={styles.bloquesGrid}>
                {(bloquesResult.data ?? []).map((bloque) => {
                  const ultimaVersion = bloque.versiones?.[0];
                  const info = BLOQUES_INFO[bloque.tipo];
                  const claseEstado =
                    bloque.estado === "CERRADO"
                      ? styles.bloqueCerrado
                      : bloque.estado === "EN_REVISION"
                        ? styles.bloqueRevision
                        : styles.bloqueAbierto;
                  return (
                    <Link className={`${styles.bloqueCard} ${bloque.estado === "CERRADO" ? styles.bloqueCardCerrado : bloque.estado === "ABIERTO" ? styles.bloqueCardAbierto : ""}`} key={bloque.tipo} href={`/pedidos/${pedido.id}/${info.ruta}`}>
                      <span className={styles.bloqueTop}>
                        <strong>{info.nombre}</strong>
                        <span className={`${styles.bloqueBadge} ${claseEstado}`}>{ETIQUETA_BLOQUE[bloque.estado] ?? bloque.estado}</span>
                      </span>
                      {bloque.estado === "CERRADO" ? (
                        <>
                          <span className={styles.bloqueDato}>
                            <span>Canal de cierre</span>
                            {bloque.canalCierre ?? "Sin definir"}
                          </span>
                          <span className={styles.bloqueDato}>
                            <span>Cierre</span>
                            {bloque.cerradoEn ? formatDate(bloque.cerradoEn) : "Pendiente"}
                          </span>
                        </>
                      ) : (
                        <span className={styles.bloqueDato}>
                          <span>Avance</span>
                          {avance[bloque.tipo]}
                        </span>
                      )}
                      {ultimaVersion && (
                        <span className={styles.bloqueDato}>
                          <span>Última versión</span>V{ultimaVersion.numero} · {ultimaVersion.acuses?.length ?? 0} acuse(s)
                        </span>
                      )}
                      <span className={styles.bloqueIr}>
                        Abrir <ArrowRight size={14} aria-hidden="true" />
                      </span>
                    </Link>
                  );
                })}
              </div>
              {pendientesResult.data && pendientesResult.data.totalPendientes > 0 && (
                <p className={shared.inlineWarning}>{pendientesResult.data.totalPendientes} versión(es) pendiente(s) de acuse.</p>
              )}
            </div>
          </section>
        </div>

        <aside className={styles.resumenLateral} aria-label="Datos del pedido y resumen comercial">
          <section className={styles.panel}>
            <dl className={styles.dataList}>
              <div>
                <dt>Fecha del pedido</dt>
                <dd>{formatDate(pedido.fechaPedido)}</dd>
              </div>
              <div>
                <dt>Fecha de compromiso</dt>
                <dd>{pedido.fechaCompromiso ? formatDate(pedido.fechaCompromiso) : "No definida"}</dd>
              </div>
              <div>
                <dt>Responsable</dt>
                <dd>{pedido.responsableInterno.nombre}</dd>
              </div>
              {pedido.motivoCancelacion && (
                <div>
                  <dt>Motivo de cancelación</dt>
                  <dd>{pedido.motivoCancelacion}</dd>
                </div>
              )}
            </dl>
          </section>

          {puede(usuario?.rol, "comercial.ver") && (
            <div className={styles.panel}>
              <div className={styles.panelHeader}>
                <h2>Resumen comercial</h2>
              </div>
              {comercial.error ? (
                <p className={shared.inlineWarning}>{comercial.error}</p>
              ) : comercial.data ? (
                <dl className={styles.dataList}>
                  <div>
                    <dt>Confirmación</dt>
                    <dd>
                      {comercial.data.confirmacionActiva ? `Versión ${comercial.data.confirmacionActiva.version}` : "Sin confirmación"}
                    </dd>
                  </div>
                  <div>
                    <dt>Pagado</dt>
                    <dd>S/ {comercial.data.pagado}</dd>
                  </div>
                  <div>
                    <dt>Saldo</dt>
                    <dd className={comercial.data.saldo != null && Number(comercial.data.saldo) > 0 ? styles.saldoPendiente : undefined}>
                      {comercial.data.saldo == null ? "Sin confirmación" : `S/ ${comercial.data.saldo}`}
                    </dd>
                  </div>
                </dl>
              ) : null}
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
