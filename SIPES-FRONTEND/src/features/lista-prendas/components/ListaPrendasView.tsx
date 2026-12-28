"use client";

import { CODIGO_ATRIBUTO_CORTE, opcionesCorte } from "@/lib/catalogos/corteGrupo";
import { formatDateTimeLima } from "@/lib/format/date";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  FileSpreadsheet,
  Link as LinkIcon,
  Layers3,
  Lock,
  Plus,
  Settings,
  Shirt,
  Sparkles,
  Trash2,
  Unlock,
  Users,
  Palette,
} from "lucide-react";
import type { RolUsuario } from "@/lib/auth/roles";
import { puede } from "@/lib/auth/permisos";
import { listaYDisenoEditables } from "@/lib/pedidos/estados";
import type { AtributoCatalogo, TallaCatalogo, TipoProductoCatalogo, UbicacionPersonalizacionCatalogo } from "@/lib/catalogos/types";
import type { EstadoPedido } from "@/types/pedido";
import { actionEliminarGrupo, actionObtenerDiagnosticoCierre } from "../actions/lista-prendas.actions";
import type {
  BloqueRespuesta,
  DiagnosticoCierreListaRespuesta,
  DisenoRespuesta,
  GrupoRespuesta,
  ParticipanteEnGrupoRespuesta,
  PrendaEnGrupoRespuesta,
  ResumenProduccionRespuesta,
} from "../api/lista-prendas.api";
import { DiagnosticoCierreModal } from "./DiagnosticoCierreModal";
import { contarPrendasVenta } from "../utils/prendasVenta";
import { ModalAsignarDiseno } from "./ModalAsignarDiseno";
import { ModalCrearPrendasGrupo } from "./ModalCrearPrendasGrupo";
import extra from "./prendasGrupo.module.css";
import { ModalCargaMasiva } from "./ModalCargaMasiva";
import { ModalEnlaceCliente } from "./ModalEnlaceCliente";
import { ModalExcepciones } from "./ModalExcepciones";
import { ModalGrupo } from "./ModalGrupo";
import { ModalParticipante } from "./ModalParticipante";
import { ModalPersonalizacionMasiva } from "./ModalPersonalizacionMasiva";
import { ModalPersonalizaciones } from "./ModalPersonalizaciones";
import { ModalPrenda } from "./ModalPrenda";
import { ModalReabrirLista } from "./ModalReabrirLista";
import { ModalValoresEfectivos } from "./ModalValoresEfectivos";
import { ParticipantesTable } from "./ParticipantesTable";
import { PrendasTable } from "./PrendasTable";
import { useSesionExpirada } from "../hooks/useSesionExpirada";
import styles from "./lista-prendas.module.css";

interface ListaPrendasViewProps {
  pedidoId: string;
  pedidoCodigo: string;
  pedidoEstado: EstadoPedido;
  grupos: GrupoRespuesta[];
  bloqueLista: BloqueRespuesta | null;
  resumenProduccion: ResumenProduccionRespuesta | null;
  tiposProducto: TipoProductoCatalogo[];
  tallasCatalogo: TallaCatalogo[];
  atributosCatalogo: AtributoCatalogo[];
  ubicacionesCatalogo: UbicacionPersonalizacionCatalogo[];
  disenos: DisenoRespuesta[];
  rol: RolUsuario | null;
  vistaInicial?: "participantes" | "prendas";
  grupoInicialId?: string | null;
  participanteInicialId?: string | null;
  prendaInicialId?: string | null;
}

export function ListaPrendasView({
  pedidoId,
  pedidoCodigo,
  pedidoEstado,
  grupos,
  bloqueLista,
  resumenProduccion,
  tiposProducto,
  tallasCatalogo,
  atributosCatalogo,
  ubicacionesCatalogo,
  disenos,
  rol,
  vistaInicial = "participantes",
  grupoInicialId = null,
  participanteInicialId = null,
  prendaInicialId = null,
}: ListaPrendasViewProps) {
  const router = useRouter();
  const [vista, setVista] = useState<"participantes" | "prendas">(vistaInicial);
  const [grupoSeleccionadoId, setGrupoSeleccionadoId] = useState<string | null>(grupoInicialId ?? grupos[0]?.id ?? null);
  const [participanteEnfocadoId, setParticipanteEnfocadoId] = useState<string | null>(participanteInicialId);
  const [prendaEnfocadaId, setPrendaEnfocadaId] = useState<string | null>(prendaInicialId);

  // Estados de Modales
  const [modalGrupoAbierto, setModalGrupoAbierto] = useState(false);
  const [grupoAEditar, setGrupoAEditar] = useState<GrupoRespuesta | null>(null);

  const [modalParticipanteAbierto, setModalParticipanteAbierto] = useState(false);
  const [participanteAEditar, setParticipanteAEditar] = useState<{
    id: string;
    nombrePersona: string;
    grupoId: string;
  } | null>(null);

  const [modalPrendaAbierto, setModalPrendaAbierto] = useState(false);
  const [prendaAEditar, setPrendaAEditar] = useState<{
    prenda: PrendaEnGrupoRespuesta;
    grupo: GrupoRespuesta;
  } | null>(null);
  const [prendaParticipanteDestino, setPrendaParticipanteDestino] = useState<{
    participante: ParticipanteEnGrupoRespuesta;
    grupo: GrupoRespuesta;
  } | null>(null);

  const [modalCargaMasivaAbierto, setModalCargaMasivaAbierto] = useState(false);
  const [modalAsignarDisenoAbierto, setModalAsignarDisenoAbierto] = useState(false);
  const [modalCrearPrendasAbierto, setModalCrearPrendasAbierto] = useState(false);
  // Se guardan solo los identificadores: la prenda se busca en `grupos` en cada render para que
  // el modal vea los cambios que llegan tras `router.refresh()` (si no, mostraría una copia vieja).
  type RefPrenda = { prendaId: string; grupoId: string };
  const [modalExcepcionesPrenda, setModalExcepcionesPrenda] = useState<RefPrenda | null>(null);
  const [modalPersonalizacionesPrenda, setModalPersonalizacionesPrenda] = useState<RefPrenda | null>(null);
  const [modalPersonalizacionMasivaAbierto, setModalPersonalizacionMasivaAbierto] = useState(false);
  const [modalValoresEfectivosPrenda, setModalValoresEfectivosPrenda] = useState<RefPrenda | null>(null);

  const [modalDiagnosticoAbierto, setModalDiagnosticoAbierto] = useState(false);
  const [diagnosticoData, setDiagnosticoData] = useState<DiagnosticoCierreListaRespuesta | null>(null);
  const [modalReabrirAbierto, setModalReabrirAbierto] = useState(false);
  const [modalEnlaceAbierto, setModalEnlaceAbierto] = useState(false);

  const [isPending, startTransition] = useTransition();
  const redirigirSiSesionExpirada = useSesionExpirada();

  // Permisos y estados de edición
  const permisoEscrituraRol = puede(rol, "lista.escribir");
  const estadoPermiteEdicion = listaYDisenoEditables(pedidoEstado);
  const bloqueCerrado = bloqueLista?.estado === "CERRADO";
  const puedeEscribir = permisoEscrituraRol && estadoPermiteEdicion && !bloqueCerrado;
  const puedeReabrir = puede(rol, "bloque.reabrir") && bloqueCerrado && estadoPermiteEdicion;
  const puedeCerrar = puede(rol, "bloque.cerrar") && !bloqueCerrado && estadoPermiteEdicion;
  const puedeEnlace = puede(rol, "lista.enlaceCliente") && estadoPermiteEdicion && !bloqueCerrado;

  // Grupo actualmente activo
  const grupoActivo = useMemo(() => {
    return grupos.find((g) => g.id === grupoSeleccionadoId) ?? grupos[0] ?? null;
  }, [grupos, grupoSeleccionadoId]);
  const prendasVentaActivo = grupoActivo ? contarPrendasVenta(grupoActivo) : 0;
  const participantesSinPrenda = grupoActivo ? (grupoActivo.participantes ?? []).filter((p) => (p.prendas ?? []).length === 0).length : 0;

  // Conteo total de participantes y prendas
  const totales = useMemo(() => {
    let partCount = 0;
    let prendasCount = 0;
    for (const g of grupos) {
      partCount += g.participantes?.length ?? 0;
      for (const p of g.participantes ?? []) {
        prendasCount += p.prendas?.length ?? 0;
      }
    }
    return { partCount, prendasCount };
  }, [grupos]);
  function localizarPrenda(ref: RefPrenda | null) {
    if (!ref) return null;
    const grupo = grupos.find((g) => g.id === ref.grupoId);
    if (!grupo) return null;
    for (const participante of grupo.participantes ?? []) {
      const prenda = participante.prendas?.find((item) => item.id === ref.prendaId);
      if (prenda) return { prenda, grupo };
    }
    return null;
  }
  const excepcionesActual = localizarPrenda(modalExcepcionesPrenda);
  const personalizacionesActual = localizarPrenda(modalPersonalizacionesPrenda);
  const valoresEfectivosActual = localizarPrenda(modalValoresEfectivosPrenda);
  const totalContratado = useMemo(() => grupos.reduce((suma, g) => suma + g.cantidadContratada, 0), [grupos]);

  function cambiarVista(nuevaVista: "participantes" | "prendas") {
    setVista(nuevaVista);
    setParticipanteEnfocadoId(null);
    setPrendaEnfocadaId(null);
    const params = new URLSearchParams(window.location.search);
    params.set("vista", nuevaVista);
    params.delete("participante");
    params.delete("prenda");
    router.replace(`?${params.toString()}`, { scroll: false });
  }

  function cambiarGrupo(nuevoGrupoId: string | null) {
    setGrupoSeleccionadoId(nuevoGrupoId);
    setParticipanteEnfocadoId(null);
    setPrendaEnfocadaId(null);
    const params = new URLSearchParams(window.location.search);
    if (nuevoGrupoId) {
      params.set("grupo", nuevoGrupoId);
    } else {
      params.delete("grupo");
    }
    params.delete("participante");
    params.delete("prenda");
    router.replace(`?${params.toString()}`, { scroll: false });
  }

  function irAAlerta(alerta: { grupoId: string; participanteId?: string; prendaId?: string }) {
    const nuevaVista = alerta.prendaId ? "prendas" : "participantes";
    setVista(nuevaVista);
    setGrupoSeleccionadoId(alerta.grupoId);
    setParticipanteEnfocadoId(alerta.participanteId ?? null);
    setPrendaEnfocadaId(alerta.prendaId ?? null);

    const params = new URLSearchParams(window.location.search);
    params.set("vista", nuevaVista);
    params.set("grupo", alerta.grupoId);

    if (alerta.participanteId) params.set("participante", alerta.participanteId);
    else params.delete("participante");

    if (alerta.prendaId) params.set("prenda", alerta.prendaId);
    else params.delete("prenda");

    router.replace(`?${params.toString()}`, { scroll: false });
  }

  function abrirDiagnostico() {
    startTransition(async () => {
      const res = await actionObtenerDiagnosticoCierre(pedidoId);
      if (redirigirSiSesionExpirada(res)) return;

      if (res.ok && res.data) {
        setDiagnosticoData(res.data);
      } else {
        setDiagnosticoData(null);
      }
      setModalDiagnosticoAbierto(true);
    });
  }

  function eliminarGrupoActual() {
    if (!grupoActivo) return;
    if (!confirm(`¿Eliminar el grupo "${grupoActivo.nombre}"? Esto eliminará todos sus participantes y prendas.`)) {
      return;
    }

    startTransition(async () => {
      const res = await actionEliminarGrupo(pedidoId, grupoActivo.id);
      if (redirigirSiSesionExpirada(res)) return;

      if (res.ok) {
        setGrupoSeleccionadoId(null);
        router.refresh();
      } else {
        alert(res.error ?? "No se pudo eliminar el grupo.");
      }
    });
  }

  return (
    <div className={styles.container}>
      {/* Encabezado Principal */}
      <header className={styles.header}>
        <div className={styles.titleArea}>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>Lista de prendas</h1>
            <span className={`${styles.badge} ${styles.badgeDefault}`}>Pedido {pedidoCodigo}</span>
            {bloqueCerrado ? (
              <span className={`${styles.badge} ${styles.badgeSuccess}`}>
                <Lock size={12} /> Lista cerrada
              </span>
            ) : (
              <span className={`${styles.badge} ${styles.badgeBlue}`}>
                <Unlock size={12} /> Lista abierta
              </span>
            )}
          </div>
          <p className={styles.subtitle}>Gestión consolidada de grupos, participantes, prendas, excepciones y enlace del cliente</p>
        </div>

        <div className={styles.headerActions}>
          {puedeEnlace && (
            <button type="button" className={styles.headerLinkButton} onClick={() => setModalEnlaceAbierto(true)}>
              <LinkIcon size={16} /> Enlace cliente
            </button>
          )}

          {puedeCerrar && (
            <button type="button" className={styles.headerDiagnosticButton} onClick={abrirDiagnostico} disabled={isPending}>
              <Lock size={16} /> Diagnóstico y cierre
            </button>
          )}

          {puedeReabrir && (
            <button type="button" className={styles.reopenButton} onClick={() => setModalReabrirAbierto(true)}>
              <Unlock size={16} /> Reabrir lista
            </button>
          )}
        </div>
      </header>

      {/* Banner de estado de bloque cerrado o etapa bloqueante */}
      {bloqueCerrado && (
        <div className={`${styles.banner} ${styles.bannerClosed}`}>
          <div className={styles.bannerContent}>
            <Lock className={styles.bannerIcon} />
            <div>
              <strong>Lista de prendas congelada:</strong> Cierre registrado{" "}
              {bloqueLista.cerradoEn ? `el ${formatDateTimeLima(bloqueLista.cerradoEn)}` : ""} por canal{" "}
              <strong>{bloqueLista.canalCierre ?? "SISTEMA"}</strong>. Los datos se encuentran en modo solo lectura.
            </div>
          </div>
        </div>
      )}

      {!estadoPermiteEdicion && (
        <div className={`${styles.banner} ${styles.bannerWarning}`}>
          <div className={styles.bannerContent}>
            <AlertCircle className={styles.bannerIcon} />
            <span>
              El pedido se encuentra en etapa avanzada (<strong>{pedidoEstado}</strong>); no admite escrituras en la lista ni diseño.
            </span>
          </div>
        </div>
      )}

      {/* Barra de Resumen de Producción */}
      {resumenProduccion && (
        <div className={styles.kpiBar}>
          <div className={styles.kpiItem}>
            <span className={styles.kpiIcon}>
              <Layers3 size={18} />
            </span>
            <div>
              <span className={styles.kpiLabel}>Prendas de venta</span>
              <span className={styles.kpiValue}>
                {resumenProduccion.cantidades.ventas}
                {totalContratado > 0 && <span className={styles.kpiDe}> de {totalContratado} contratadas</span>}
              </span>
            </div>
          </div>
          {resumenProduccion.cantidades.regalos > 0 && (
            <div className={styles.kpiItem}>
              <span className={styles.kpiIcon}>
                <Shirt size={18} />
              </span>
              <div>
                <span className={styles.kpiLabel}>Regalos</span>
                <span className={styles.kpiValue}>{resumenProduccion.cantidades.regalos}</span>
              </div>
            </div>
          )}
          {resumenProduccion.cantidades.muestras > 0 && (
            <div className={styles.kpiItem}>
              <span className={styles.kpiIcon}>
                <Shirt size={18} />
              </span>
              <div>
                <span className={styles.kpiLabel}>Muestras</span>
                <span className={styles.kpiValue}>{resumenProduccion.cantidades.muestras}</span>
              </div>
            </div>
          )}
          <div className={styles.kpiItem}>
            <span className={styles.kpiIcon}>
              <Layers3 size={18} />
            </span>
            <div>
              <span className={styles.kpiLabel}>Total a preparar</span>
              <span className={styles.kpiValue}>{resumenProduccion.cantidades.totalAPreparar}</span>
            </div>
          </div>
          {/* Los tipos de prenda sin unidades no se muestran para no ocupar espacio. */}
          {resumenProduccion.camisetas > 0 && (
            <div className={styles.kpiItem}>
              <span className={styles.kpiIcon}>
                <Shirt size={18} />
              </span>
              <div>
                <span className={styles.kpiLabel}>Camisetas</span>
                <span className={styles.kpiValue}>{resumenProduccion.camisetas}</span>
              </div>
            </div>
          )}
          {resumenProduccion.shorts > 0 && (
            <div className={styles.kpiItem}>
              <span className={styles.kpiIcon}>
                <Shirt size={18} />
              </span>
              <div>
                <span className={styles.kpiLabel}>Shorts</span>
                <span className={styles.kpiValue}>{resumenProduccion.shorts}</span>
              </div>
            </div>
          )}
          {resumenProduccion.paresMedias > 0 && (
            <div className={styles.kpiItem}>
              <span className={styles.kpiIcon}>
                <Layers3 size={18} />
              </span>
              <div>
                <span className={styles.kpiLabel}>Pares de medias</span>
                <span className={styles.kpiValue}>{resumenProduccion.paresMedias}</span>
              </div>
            </div>
          )}
          {resumenProduccion.faldas > 0 && (
            <div className={styles.kpiItem}>
              <span className={styles.kpiIcon}>
                <Layers3 size={18} />
              </span>
              <div>
                <span className={styles.kpiLabel}>Faldas</span>
                <span className={styles.kpiValue}>{resumenProduccion.faldas}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Pestañas de Vista y Selector de Grupos */}
      <div className={styles.toolbar}>
        {/* Barra de píldoras de grupos */}
        <div className={styles.groupBar}>
          <span className={styles.groupBarTitle}>Grupos:</span>
          <button
            type="button"
            className={`${styles.groupPill} ${grupoSeleccionadoId === null ? styles.groupPillActive : ""}`}
            onClick={() => cambiarGrupo(null)}
            aria-pressed={grupoSeleccionadoId === null}
          >
            <Users size={20} /> Todos ({grupos.length})
          </button>
          {grupos.map((g) => (
            <button
              key={g.id}
              type="button"
              className={`${styles.groupPill} ${grupoSeleccionadoId === g.id ? styles.groupPillActive : ""}`}
              onClick={() => cambiarGrupo(g.id)}
              aria-pressed={grupoSeleccionadoId === g.id}
            >
              <Shirt size={20} className={styles.groupIcon} />
              <span className={styles.groupPillText}>
                <span className={styles.groupPillName}>{g.nombre}</span>
                <span className={styles.groupPillMeta}>
                  {g.productosPermitidosIds?.length ? "Varios productos" : g.tipoProducto?.nombre} · {contarPrendasVenta(g)}/{g.cantidadContratada}
                </span>
              </span>
            </button>
          ))}
          {puedeEscribir && (
            <button
              type="button"
              className={styles.groupCreateButton}
              onClick={() => {
                setGrupoAEditar(null);
                setModalGrupoAbierto(true);
              }}
            >
              <Plus size={20} /> Nuevo grupo
            </button>
          )}
        </div>

        {/* Ficha descriptiva del grupo activo si hay uno seleccionado */}
        {grupoActivo && grupoSeleccionadoId !== null && (
          <div className={styles.groupInfoCard}>
            <div className={styles.groupInfoTop}>
              <h3 className={styles.groupTitle}>
                <span className={styles.groupSummaryIcon}>
                  <Shirt size={21} />
                </span>
                <span>{grupoActivo.nombre}</span>
                <span className={`${styles.badge} ${styles.badgeDefault}`}>{grupoActivo.productosPermitidosIds?.length ? "Varios productos" : grupoActivo.tipoProducto?.nombre}</span>
                <span
                  className={`${styles.badge} ${grupoActivo.politicaNumeracion === "UNICA" ? styles.badgeWarning : styles.badgeDefault}`}
                >
                  Numeración {grupoActivo.politicaNumeracion}
                </span>
                <span className={`${styles.badge} ${styles.badgeBlue}`}>{grupoActivo.corte ? `Corte ${grupoActivo.corte.etiqueta}` : "Corte por prenda"}</span>
              </h3>

              {puedeEscribir && (
                <div className={styles.groupActions}>
                  <button
                    type="button"
                    className={styles.groupEditButton}
                    onClick={() => {
                      setGrupoAEditar(grupoActivo);
                      setModalGrupoAbierto(true);
                    }}
                  >
                    <Settings size={14} /> Editar grupo
                  </button>
                  <button type="button" className={styles.groupDeleteButton} onClick={eliminarGrupoActual}>
                    <Trash2 size={14} /> Eliminar
                  </button>
                </div>
              )}
            </div>

            <div className={styles.groupMetaGrid}>
              <div className={styles.metaItem}>
                Participantes:
                <span className={styles.metaValue}>
                  {grupoActivo.conteo?.participantes ?? 0} {(grupoActivo.conteo?.participantes ?? 0) === 1 ? "persona" : "personas"}
                </span>
              </div>
              {grupoActivo.observaciones && (
                <div className={styles.metaItem} style={{ gridColumn: "1 / -1" }}>
                  Observaciones:
                  <span className={styles.metaValue}>{grupoActivo.observaciones}</span>
                </div>
              )}
              {prendasVentaActivo !== grupoActivo.cantidadContratada && grupoActivo.justificacionDiferenciaCantidad && (
                <div className={styles.metaItem} style={{ gridColumn: "1 / -1" }}>
                  Justificación de diferencia: <strong>{grupoActivo.justificacionDiferenciaCantidad}</strong>
                </div>
              )}
            </div>
            <div className={styles.groupProgress}>
              <div>
                <strong>
                  {prendasVentaActivo} de {grupoActivo.cantidadContratada} prendas contratadas
                </strong>
                <span>
                  {grupoActivo.cantidadContratada > 0
                    ? Math.round((prendasVentaActivo / grupoActivo.cantidadContratada) * 100)
                    : 0}
                  %
                </span>
              </div>
              <progress
                aria-label="Prendas registradas frente a las contratadas"
                value={Math.min(prendasVentaActivo, grupoActivo.cantidadContratada)}
                max={grupoActivo.cantidadContratada || 1}
              />
            </div>
            <div className={styles.metaItem}>
              Prendas de venta: <span className={styles.metaValue}>{grupoActivo.conteo?.ventas ?? 0}</span> · Regalos:{" "}
              <span className={styles.metaValue}>{grupoActivo.conteo?.regalos ?? 0}</span> · Muestras:{" "}
              <span className={styles.metaValue}>{grupoActivo.conteo?.muestras ?? 0}</span> · Total a preparar:{" "}
              <span className={styles.metaValue}>{grupoActivo.conteo?.totalAPreparar ?? 0}</span>
            </div>
          </div>
        )}
        <div className={styles.tabsContainer}>
          <div className={styles.tabs}>
            <button
              type="button"
              className={`${styles.tabBtn} ${vista === "participantes" ? styles.tabBtnActive : ""}`}
              onClick={() => cambiarVista("participantes")}
            >
              <Users size={18} />
              <span>Participantes</span>
              <span className={styles.tabCount}>
                {grupoSeleccionadoId !== null ? (grupoActivo?.conteo?.participantes ?? 0) : totales.partCount}
              </span>
            </button>
            <button
              type="button"
              className={`${styles.tabBtn} ${vista === "prendas" ? styles.tabBtnActive : ""}`}
              onClick={() => cambiarVista("prendas")}
            >
              <Shirt size={18} />
              <span>Prendas</span>
              <span className={styles.tabCount}>
                {grupoSeleccionadoId !== null ? (grupoActivo?.conteo?.prendas ?? 0) : totales.prendasCount}
              </span>
            </button>
          </div>

          <div className={styles.contextActions}>
            {puedeEscribir && (
              <>
                <button
                  type="button"
                  className={styles.contextSecondaryButton}
                  onClick={() => setModalCargaMasivaAbierto(true)}
                  disabled={grupos.length === 0}
                >
                  <FileSpreadsheet size={16} /> Carga masiva
                </button>
                {grupoActivo && grupoSeleccionadoId !== null && (
                  <button
                    type="button"
                    className={styles.contextSecondaryButton}
                    onClick={() => setModalAsignarDisenoAbierto(true)}
                    disabled={(grupoActivo.conteo?.prendas ?? 0) === 0}
                    title={
                      (grupoActivo.conteo?.prendas ?? 0) === 0
                        ? "El grupo aún no tiene prendas"
                        : "Asignar un diseño a las prendas del grupo"
                    }
                  >
                    <Palette size={16} /> Asignar diseño
                  </button>
                )}
                {grupoActivo && grupoSeleccionadoId !== null && participantesSinPrenda > 0 && (
                  <button type="button" className={styles.contextSecondaryButton} onClick={() => setModalCrearPrendasAbierto(true)}>
                    <Shirt size={16} /> Crear prendas para todos
                  </button>
                )}
                {vista === "participantes" && grupoActivo && grupoSeleccionadoId !== null && (
                  <button
                    type="button"
                    className={styles.contextPrimaryButton}
                    onClick={() => {
                      setParticipanteAEditar(null);
                      setModalParticipanteAbierto(true);
                    }}
                  >
                    <Plus size={16} /> Nuevo participante
                  </button>
                )}
                {vista === "prendas" && grupoActivo && grupoSeleccionadoId !== null && (
                  <button
                    type="button"
                    className={styles.contextSecondaryButton}
                    onClick={() => setModalPersonalizacionMasivaAbierto(true)}
                  >
                    <Sparkles size={16} /> Personalización masiva
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        {puedeEscribir && grupoActivo && grupoSeleccionadoId !== null && (grupoActivo.conteo?.prendas ?? 0) === 0 && (
          <p className={extra.avisoSinPrendas} role="status">
            Primero crea las prendas del grupo para poder asignarle un diseño.
          </p>
        )}
      </div>

      {/* Contenido de la Tabla (Participantes o Prendas) */}
      {vista === "participantes" ? (
        <ParticipantesTable
          pedidoId={pedidoId}
          grupos={grupos}
          grupoSeleccionadoId={grupoSeleccionadoId}
          bloqueCerrado={bloqueCerrado}
          puedeEscribir={puedeEscribir}
          participanteEnfocadoId={participanteEnfocadoId}
          onEditarParticipante={(p) => {
            setParticipanteAEditar(p);
            setModalParticipanteAbierto(true);
          }}
          onAgregarPrenda={(p, g) => {
            setPrendaParticipanteDestino({ participante: p, grupo: g });
            setPrendaAEditar(null);
            setModalPrendaAbierto(true);
          }}
          onRefrescar={() => router.refresh()}
        />
      ) : (
        <PrendasTable
          pedidoId={pedidoId}
          grupos={grupos}
          grupoSeleccionadoId={grupoSeleccionadoId}
          disenos={disenos}
          tallasCatalogo={tallasCatalogo}
          tiposProducto={tiposProducto}
          atributosCatalogo={atributosCatalogo}
          bloqueCerrado={bloqueCerrado}
          puedeEscribir={puedeEscribir}
          prendaEnfocadaId={prendaEnfocadaId}
          onEditarPrenda={(pr, g) => {
            setPrendaAEditar({ prenda: pr, grupo: g });
            setModalPrendaAbierto(true);
          }}
          onGestionarExcepciones={(pr, g) => {
            setModalExcepcionesPrenda({ prendaId: pr.id, grupoId: g.id });
          }}
          onGestionarPersonalizaciones={(pr, g) => {
            setModalPersonalizacionesPrenda({ prendaId: pr.id, grupoId: g.id });
          }}
          onVerValoresEfectivos={(pr) => {
            setModalValoresEfectivosPrenda({ prendaId: pr.id, grupoId: pr.grupoId });
          }}
          onRefrescar={() => router.refresh()}
        />
      )}

      {/* Modales */}
      <ModalGrupo
        isOpen={modalGrupoAbierto}
        onClose={() => {
          setModalGrupoAbierto(false);
          setGrupoAEditar(null);
        }}
        pedidoId={pedidoId}
        grupoAEditar={grupoAEditar}
        tiposProducto={tiposProducto}
        atributosCatalogo={atributosCatalogo}
        onGuardado={() => router.refresh()}
      />

      {grupoActivo && participanteAEditar && (
        <ModalParticipante
          isOpen={modalParticipanteAbierto}
          onClose={() => {
            setModalParticipanteAbierto(false);
            setParticipanteAEditar(null);
          }}
          pedidoId={pedidoId}
          participanteAEditar={participanteAEditar}
          onGuardado={() => router.refresh()}
        />
      )}

      {grupoActivo && modalParticipanteAbierto && !participanteAEditar && (
        <ModalPrenda
          isOpen
          onClose={() => setModalParticipanteAbierto(false)}
          pedidoId={pedidoId}
          grupo={grupoActivo}
          cortes={opcionesCorte(atributosCatalogo)}
          tallasDisponibles={tallasCatalogo}
          tiposProducto={tiposProducto}
          disenos={disenos}
          onGuardado={() => router.refresh()}
        />
      )}

      {(prendaAEditar || prendaParticipanteDestino) && (
        <ModalPrenda
          isOpen={modalPrendaAbierto}
          onClose={() => {
            setModalPrendaAbierto(false);
            setPrendaAEditar(null);
            setPrendaParticipanteDestino(null);
          }}
          pedidoId={pedidoId}
          grupo={prendaAEditar?.grupo ?? prendaParticipanteDestino!.grupo}
          participanteId={prendaAEditar?.prenda.participanteId ?? prendaParticipanteDestino!.participante.id}
          nombrePersona={prendaParticipanteDestino?.participante.nombrePersona}
          prendaAEditar={prendaAEditar?.prenda ?? null}
          cortes={opcionesCorte(atributosCatalogo)}
          tallasDisponibles={tallasCatalogo}
          tiposProducto={tiposProducto}
          disenos={disenos}
          onGuardado={() => router.refresh()}
        />
      )}

      {modalCrearPrendasAbierto && grupoActivo && (
        <ModalCrearPrendasGrupo
          onClose={() => setModalCrearPrendasAbierto(false)}
          pedidoId={pedidoId}
          grupo={grupoActivo}
          tiposProducto={tiposProducto}
          disenos={disenos}
          onCreado={() => router.refresh()}
        />
      )}

      {modalAsignarDisenoAbierto && grupoActivo && (
        <ModalAsignarDiseno
          onClose={() => setModalAsignarDisenoAbierto(false)}
          pedidoId={pedidoId}
          grupo={grupoActivo}
          disenos={disenos}
          onAsignado={() => router.refresh()}
        />
      )}

      <ModalCargaMasiva
        isOpen={modalCargaMasivaAbierto}
        onClose={() => setModalCargaMasivaAbierto(false)}
        pedidoId={pedidoId}
        grupos={grupos}
        grupoSeleccionadoId={grupoSeleccionadoId}
        disenos={disenos}
        tiposProducto={tiposProducto}
        cortes={opcionesCorte(atributosCatalogo)}
        onImportado={() => router.refresh()}
      />

      {excepcionesActual && (
        <ModalExcepciones
          isOpen
          onClose={() => setModalExcepcionesPrenda(null)}
          pedidoId={pedidoId}
          prenda={excepcionesActual.prenda}
          atributos={excepcionesActual.grupo.corteValorId === null
            ? atributosCatalogo.filter((atributo) => atributo.codigo !== CODIGO_ATRIBUTO_CORTE)
            : atributosCatalogo}
          diseno={disenos.find((d) => d.id === excepcionesActual.prenda.disenoId) ?? null}
          onGuardado={() => router.refresh()}
        />
      )}

      {personalizacionesActual && (
        <ModalPersonalizaciones
          isOpen
          onClose={() => setModalPersonalizacionesPrenda(null)}
          pedidoId={pedidoId}
          prenda={personalizacionesActual.prenda}
          tipoProductoId={personalizacionesActual.prenda.tipoProductoId}
          ubicaciones={ubicacionesCatalogo}
          onGuardado={() => router.refresh()}
        />
      )}

      {grupoActivo && (
        <ModalPersonalizacionMasiva
          isOpen={modalPersonalizacionMasivaAbierto}
          onClose={() => setModalPersonalizacionMasivaAbierto(false)}
          pedidoId={pedidoId}
          grupo={grupoActivo}
          ubicaciones={ubicacionesCatalogo}
          disenos={disenos}
          onAplicado={() => router.refresh()}
        />
      )}

      {valoresEfectivosActual && (
        <ModalValoresEfectivos isOpen onClose={() => setModalValoresEfectivosPrenda(null)} prenda={valoresEfectivosActual.prenda} />
      )}

      <DiagnosticoCierreModal
        isOpen={modalDiagnosticoAbierto}
        onClose={() => setModalDiagnosticoAbierto(false)}
        pedidoId={pedidoId}
        diagnostico={diagnosticoData}
        onCerrado={() => router.refresh()}
        onIrAAlerta={irAAlerta}
      />

      <ModalReabrirLista
        isOpen={modalReabrirAbierto}
        onClose={() => setModalReabrirAbierto(false)}
        pedidoId={pedidoId}
        onReabierto={() => router.refresh()}
      />

      <ModalEnlaceCliente isOpen={modalEnlaceAbierto} onClose={() => setModalEnlaceAbierto(false)} pedidoId={pedidoId} />
    </div>
  );
}
