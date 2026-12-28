"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, BarChart3, ClipboardCheck, CreditCard, LayoutDashboard, PackageCheck, RotateCcw, Search, UserRoundSearch } from "lucide-react";
import { Select } from "@/components/ui/Select/Select";
import { ETIQUETA_ESTADO_PEDIDO, esEstadoTerminal } from "@/lib/pedidos/estados";
import { enlacePedido, MOTIVOS, ordenarPedidos, type DatosOperativos, type Motivo } from "../data/operativo";
import { PendientesTabla } from "./PendientesTabla";
import { CabeceraDashboard } from "./CabeceraDashboard";
import { enfocarResultados } from "./enfocarResultados";
import styles from "./dashboard.module.css";

const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es").trim();
type Filtro = Motivo | "todos" | "etapas";
const RECEPCION: Motivo[] = ["revision", "confirmacion", "adelanto", "preparacion", "envio"];
const ADMINISTRACION: Motivo[] = [...RECEPCION, "vencido", "disenador"];

export function ResumenOperativo({ esAdministrador, alcance, reales }: { esAdministrador: boolean; alcance: "mios" | "equipo"; reales: DatosOperativos }) {
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [resultadosCerca, setResultadosCerca] = useState(false);
  const resultadosRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (resultadosCerca) enfocarResultados(resultadosRef.current);
  }, [resultadosCerca]);
  const [motivo, setMotivo] = useState("");
  const [estado, setEstado] = useState("");
  const [detalleGrafico, setDetalleGrafico] = useState<keyof typeof ETIQUETA_ESTADO_PEDIDO | "cerrados" | null>(null);
  const datos = reales;
  const motivosRol = esAdministrador ? ADMINISTRACION : RECEPCION;
  const esParcial = (grupo: keyof DatosOperativos["cobertura"]) => datos.cobertura[grupo].verificados < datos.cobertura[grupo].total;
  const coincide = (tipo: Motivo, seleccion: Filtro) => seleccion === "todos" ? motivosRol.includes(tipo) : tipo === seleccion;
  const activos = datos.pedidos.filter((pedido) => !esEstadoTerminal(pedido.estado));
  const cerrados = datos.pedidos.length - activos.length;
  const porEtapa = filtro === "etapas";
  const estados = (Object.keys(ETIQUETA_ESTADO_PEDIDO) as (keyof typeof ETIQUETA_ESTADO_PEDIDO)[]);
  const etapasActivas = estados.filter((etapa) => !esEstadoTerminal(etapa));
  const barras = etapasActivas.map((etapa) => ({ etapa, cantidad: activos.filter((pedido) => pedido.estado === etapa).length }));
  const maximo = Math.max(1, ...barras.map(({ cantidad }) => cantidad));
  const contar = (seleccion: Filtro) => datos.pedidos.filter((pedido) => pedido.pendientes.some((item) => coincide(item.tipo, seleccion))).length;
  const tarjetas: { filtro: Filtro; titulo: string; cantidad: number; parcial: boolean; detalle: string }[] = esAdministrador ? [
    { filtro: "etapas", titulo: "Pedidos activos", cantidad: activos.length, parcial: false, detalle: "Pedidos con trabajo en curso" },
    { filtro: "vencido", titulo: "Entregas vencidas", cantidad: contar("vencido"), parcial: false, detalle: "Pedidos abiertos con fecha de entrega vencida" },
    { filtro: "disenador", titulo: "Preparaciones sin diseñador", cantidad: contar("disenador"), parcial: esParcial("preparacion"), detalle: "Preparación técnica por asignar" },
  ] : [
    { filtro: "revision", titulo: "Confirmaciones por emitir", cantidad: contar("revision"), parcial: esParcial("comercial"), detalle: "Pedidos en revisión sin confirmación emitida" },
    { filtro: "confirmacion", titulo: "Aceptaciones por registrar", cantidad: contar("confirmacion"), parcial: esParcial("comercial"), detalle: "Confirmaciones emitidas pendientes de aceptación" },
    { filtro: "adelanto", titulo: "Adelantos pendientes", cantidad: contar("adelanto"), parcial: esParcial("comercial"), detalle: "Confirmaciones aceptadas con adelanto pendiente" },
    { filtro: "preparacion", titulo: "Preparaciones por aprobar", cantidad: contar("preparacion"), parcial: esParcial("preparacion"), detalle: "Preparaciones enviadas por Diseño" },
    { filtro: "envio", titulo: "Envíos por confirmar", cantidad: contar("envio"), parcial: esParcial("envio"), detalle: "Enviados a la agencia, sin recepción del cliente confirmada" },
  ];
  const pedidosOrdenados = ordenarPedidos(datos.pedidos, datos.hoy);
  const prioritarios = pedidosOrdenados.flatMap((pedido) => {
    const pendientes = pedido.pendientes.filter(({ tipo }) => motivosRol.includes(tipo));
    const pendiente = pendientes.find(({ tipo }) => tipo === "vencido") ?? pendientes[0];
    return pendiente ? [{ pedido, pendiente }] : [];
  }).slice(0, 3);
  const filaConsulta = (pedido: (typeof pedidosOrdenados)[number]) => ({
    pedido,
    pendiente: { tipo: "consulta", motivo: "", accion: "Abrir pedido", destino: "" },
  });
  const filasGrafico = detalleGrafico === null ? [] : pedidosOrdenados
    .filter((pedido) => detalleGrafico === "cerrados" ? esEstadoTerminal(pedido.estado) : pedido.estado === detalleGrafico)
    .map(filaConsulta);
  const filas = pedidosOrdenados.flatMap((pedido) => {
    if (estado && pedido.estado !== estado) return [];
    if (!normalizar(`${pedido.codigo} ${pedido.cliente}`).includes(normalizar(busqueda))) return [];
    if (porEtapa) return esEstadoTerminal(pedido.estado) ? [] : [filaConsulta(pedido)];
    return pedido.pendientes.filter((item) => coincide(item.tipo, filtro) && (!motivo || item.tipo === motivo)).map((pendiente) => ({ pedido, pendiente }));
  });
  const parcial = Object.values(datos.cobertura).some((item) => item.verificados < item.total);
  const hayFiltros = Boolean(busqueda.trim() || estado || motivo || filtro !== "todos");
  const consultaParcial = parcial && !porEtapa && filtro !== "vencido";
  function limpiar() { setBusqueda(""); setFiltro("todos"); setMotivo(""); setEstado(""); }
  function seleccionar(seleccion: Filtro) {
    setFiltro(seleccion);
    setMotivo("");
    setEstado("");
    setBusqueda("");
    if (resultadosCerca) enfocarResultados(resultadosRef.current);
    else setResultadosCerca(true);
  }
  function alternarDetalle(seleccion: NonNullable<typeof detalleGrafico>) {
    setDetalleGrafico((actual) => actual === seleccion ? null : seleccion);
  }

  const tituloResultados = tarjetas.find((tarjeta) => tarjeta.filtro === filtro)?.titulo ?? "Pendientes que requieren atención";
  const resultados = (
    <section ref={resultadosRef} id="pendientes-operativos" className={styles.panel} aria-labelledby="titulo-pendientes" tabIndex={-1}>
      <div className={styles.sectionHeading}><h2 id="titulo-pendientes" className={styles.headingWithIcon}><span className={styles.headingIcon}><ClipboardCheck size={19} aria-hidden="true" /></span>{tituloResultados}</h2></div>
      {filtro === "todos" && <p className={styles.help}>Primero vencidos, luego entregas de hoy y fechas próximas.</p>}
      <div className={`${styles.filters} ${styles.compactFilters}`}>
        <label className={styles.searchField} htmlFor="operativo-busqueda">Buscar pedido<span className={styles.searchControl}><Search size={18} aria-hidden="true" /><input id="operativo-busqueda" type="search" value={busqueda} onChange={(event) => setBusqueda(event.target.value)} placeholder="Código o cliente" /></span></label>
        {filtro === "todos" && <label htmlFor="operativo-motivo">Motivo<Select id="operativo-motivo" value={motivo} onChange={setMotivo}><option value="">Todos los motivos</option>{motivosRol.map((item) => <option key={item} value={item}>{MOTIVOS[item]}</option>)}</Select></label>}
        <label htmlFor="operativo-estado">Etapa<Select id="operativo-estado" value={estado} onChange={setEstado}><option value="">Todas las etapas</option>{etapasActivas.map((item) => <option key={item} value={item}>{ETIQUETA_ESTADO_PEDIDO[item]}</option>)}</Select></label>
        {hayFiltros && <button type="button" className={styles.clear} onClick={limpiar}><RotateCcw size={16} aria-hidden="true" />Restablecer filtros</button>}
      </div>
      <p className={styles.resultCount} role="status">{datos.error ? "Consulta no disponible" : `${new Set(filas.map((fila) => fila.pedido.id)).size} pedidos${porEtapa ? "" : ` · ${filas.length} pendientes`}${consultaParcial ? " · Verificación parcial" : ""}`}</p>
      {!datos.error && (filas.length ? <PendientesTabla filas={filas} hoy={datos.hoy} mostrarMotivo={!porEtapa} /> : (
        <div className={styles.emptyPending} role="status">
          <ClipboardCheck size={22} aria-hidden="true" />
          <span>{consultaParcial ? "Sin coincidencias entre los pedidos verificados" : hayFiltros ? "No hay pedidos que coincidan con los filtros" : "No hay pendientes que requieran atención"}</span>
        </div>
      ))}
      <div className={styles.panelFooter}><Link className={styles.action} href="/pedidos">Ir a Pedidos <ArrowRight size={15} aria-hidden="true" /></Link></div>
    </section>
  );

  return (
    <main className={styles.dashboard}>
      <CabeceraDashboard
        titulo="Resumen operativo"
        rol={esAdministrador ? "Administración" : "Recepción"}
        fecha={datos.hoy}
        descripcion="Consulta los pedidos que necesitan atención."
        accesos={!esAdministrador && (
          <nav className={styles.headerActions} aria-label="Alcance de pedidos">
            <Link className={`${styles.scopeLink} ${alcance === "mios" ? styles.scopeActive : ""}`} href="/resumen-operativo" aria-current={alcance === "mios" ? "page" : undefined}>Mis pedidos</Link>
            <Link className={`${styles.scopeLink} ${alcance === "equipo" ? styles.scopeActive : ""}`} href="/resumen-operativo?alcance=equipo" aria-current={alcance === "equipo" ? "page" : undefined}>Todo el equipo</Link>
          </nav>
        )}
      />
      {datos.error && <div className={styles.warning} role="alert"><strong>Datos reales no disponibles.</strong> {datos.error} No se pueden calcular indicadores. Intenta actualizar la página.</div>}
      {!datos.error && parcial && <div className={styles.warning} role="status"><strong>Verificación parcial.</strong> Las cifras con ≥ indican pedidos detectados, no un total definitivo. Los pedidos sin verificar no se consideran libres de pendientes.</div>}
      <section aria-labelledby="indicadores-operativos">
        <div className={styles.sectionHeading}><h2 id="indicadores-operativos" className={styles.headingWithIcon}><span className={styles.headingIcon}><LayoutDashboard size={18} aria-hidden="true" /></span>Prioridades de {esAdministrador ? "Administración" : "Recepción"}</h2></div>
        <div className={styles.kpis}>{tarjetas.map((tarjeta) => { const Icono = tarjeta.filtro === "etapas" ? LayoutDashboard : tarjeta.filtro === "vencido" ? AlertTriangle : tarjeta.filtro === "disenador" ? UserRoundSearch : tarjeta.filtro === "adelanto" ? CreditCard : tarjeta.filtro === "envio" ? PackageCheck : ClipboardCheck; return <button type="button" key={tarjeta.filtro} data-tipo={tarjeta.filtro} className={styles.summaryCard} aria-controls="pendientes-operativos" onClick={() => seleccionar(tarjeta.filtro)} disabled={Boolean(datos.error)}>
          <span className={styles.summaryHeader}><span className={styles.summaryIcon}><Icono size={19} aria-hidden="true" /></span><span className={styles.summaryLabel}>{tarjeta.titulo}</span></span>
          <strong className={styles.summaryValue}>{datos.error ? "—" : `${tarjeta.parcial ? "≥ " : ""}${tarjeta.cantidad}`}</strong>
          <span className={styles.sectionMeta}>{tarjeta.detalle}{tarjeta.parcial ? " · Parcial" : ""}</span>
          <span className={styles.cardFooter}>{tarjeta.filtro === "etapas" ? "Ver pedidos" : "Ver pendientes"}<ArrowRight size={16} aria-hidden="true" /></span>
        </button>})}</div>
      </section>
      {resultadosCerca && resultados}
      {!datos.error && <div className={esAdministrador ? styles.stageOverview : undefined}>
        {esAdministrador && <section className={styles.panel} aria-labelledby="distribucion-operativa">
        <div className={styles.sectionHeading}><h2 id="distribucion-operativa" className={styles.headingWithIcon}><span className={styles.headingIcon}><BarChart3 size={19} aria-hidden="true" /></span>Pedidos activos por etapa</h2><span className={styles.totalTag}>{activos.length} {activos.length === 1 ? "activo" : "activos"}</span></div>
        <div className={styles.chartScroll}><div className={styles.stageChart} role="group" aria-label="Cantidad de pedidos por etapa">{barras.map(({ etapa: item, cantidad }) => {
          return <button type="button" className={styles.stageColumn} data-estado={item} key={item} aria-label={`${ETIQUETA_ESTADO_PEDIDO[item]}: ${cantidad} ${cantidad === 1 ? "pedido" : "pedidos"}`} aria-expanded={detalleGrafico === item} aria-controls="detalle-etapas" onClick={() => alternarDetalle(item)}>
            <span className={styles.chartBarArea}><span className={styles.chartCount}>{cantidad}</span><span className={styles.chartBar} aria-hidden="true" style={{ height: `${cantidad / maximo * 80}%` }} /></span>
            <span className={styles.chartLabel}>{ETIQUETA_ESTADO_PEDIDO[item]}</span>
          </button>;
        })}</div></div>
        <button type="button" className={styles.closedCard} onClick={() => alternarDetalle("cerrados")} aria-expanded={detalleGrafico === "cerrados"} aria-controls="detalle-etapas">
          <PackageCheck size={16} aria-hidden="true" /> <span>Pedidos cerrados</span>
          <strong>{cerrados}</strong><ArrowRight size={15} aria-hidden="true" />
        </button>
        </section>}
        <section className={`${styles.panel} ${styles.priorityPanel}`} aria-labelledby="titulo-prioritarios">
          <div className={styles.sectionHeading}>
            <h2 id="titulo-prioritarios" className={styles.headingWithIcon}><span className={styles.priorityIcon}><AlertTriangle size={18} aria-hidden="true" /></span>Atención prioritaria</h2>
            <button type="button" className={styles.priorityLink} aria-controls="pendientes-operativos" onClick={() => { limpiar(); enfocarResultados(resultadosRef.current); }}>Ver todos <ArrowRight size={14} aria-hidden="true" /></button>
          </div>
          {prioritarios.length ? <ul className={styles.priorityList}>
            {prioritarios.map(({ pedido, pendiente }) => <li key={pedido.id} data-tipo={pendiente.tipo}>
              <div>
                <strong>{pedido.codigo}</strong>
                <span>{pendiente.motivo}</span>
              </div>
              <Link className={styles.priorityLink} href={enlacePedido(pedido, pendiente.destino)} aria-label={`${pendiente.accion} ${pedido.codigo}`} title={pendiente.accion}><ArrowRight size={17} aria-hidden="true" /></Link>
            </li>)}
          </ul> : <p className={styles.priorityEmpty} role="status">{parcial ? "Sin pendientes prioritarios entre los pedidos verificados." : "No hay pendientes prioritarios."}</p>}
        </section>
        {esAdministrador && <div id="detalle-etapas" role="region" aria-labelledby={detalleGrafico ? "titulo-detalle-etapas" : undefined} hidden={!detalleGrafico} className={`${styles.panel} ${styles.chartDetail}`}>
          {detalleGrafico && <>
            <h3 id="titulo-detalle-etapas">{detalleGrafico === "cerrados" ? "Pedidos entregados y cancelados" : ETIQUETA_ESTADO_PEDIDO[detalleGrafico]}</h3>
            <p className={styles.resultCount} role="status">{filasGrafico.length === 1 ? "1 pedido" : `${filasGrafico.length} pedidos`}</p>
            {filasGrafico.length > 0 && <PendientesTabla filas={filasGrafico} hoy={datos.hoy} mostrarMotivo={false} />}
          </>}
        </div>}
      </div>}
      {!resultadosCerca && resultados}
    </main>
  );
}
