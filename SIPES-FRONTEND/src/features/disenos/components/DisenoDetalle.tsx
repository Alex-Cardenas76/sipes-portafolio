"use client";
/* eslint-disable @next/next/no-img-element */

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Expand, FileText, Image as ImageIcon, Layers, Save, Settings2, Shirt, Trash2, X } from "lucide-react";
import { SelectorImagen } from "@/components/ui/SelectorImagen";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";
import type { AtributoCatalogo, TipoProductoCatalogo } from "@/lib/catalogos/types";
import { CODIGO_ATRIBUTO_CORTE } from "@/lib/catalogos/corteGrupo";
import type { ColorPedido, Diseno } from "../api/disenos.api";
import {
  actionActualizarDiseno,
  actionActualizarProductos,
  actionCambiarEstadoVersion,
  actionCrearVersion,
  actionEliminarDiseno,
  actionGuardarConfiguracion,
  actionRechazarVersion,
  actionReemplazarImagen,
} from "../actions/disenos.actions";
import { puede } from "@/lib/auth/permisos";
import { ColoresVersion } from "./ColoresVersion";
import { ModalDisenos } from "./ModalDisenos";
import estilos from "./disenos.module.css";
import d from "./disenoDetalle.module.css";

import { Select } from "@/components/ui/Select/Select";
function formatearFecha(fecha: string) {
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(fecha));
  const valor = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((parte) => parte.type === tipo)?.value ?? "";
  return `${valor("day")}/${valor("month")}/${valor("year")}, ${valor("hour")}:${valor("minute")}:${valor("second")}`;
}

const claseEstado = (estado: string) => (estado === "APROBADO" ? d.insigniaOk : estado === "RECHAZADO" ? d.insigniaRoja : d.insigniaAviso);
const clasePunto = (estado: string) => (estado === "APROBADO" ? d.puntoOk : estado === "RECHAZADO" ? d.puntoRojo : d.puntoAviso);

type Pestana = "general" | "tecnica" | "versiones";

export function DisenoDetalle({
  pedidoId,
  diseno,
  productos,
  atributos,
  rol,
  editable,
  miniaturas,
  coloresPedido,
  estadoBloque,
  pedidoEditable = true,
}: {
  pedidoId: string;
  diseno: Diseno;
  productos: TipoProductoCatalogo[];
  atributos: AtributoCatalogo[];
  rol: string | null | undefined;
  editable: boolean;
  miniaturas: Record<string, string>;
  coloresPedido: ColorPedido[];
  estadoBloque?: string;
  pedidoEditable?: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [versionRechazo, setVersionRechazo] = useState<string | null>(null);
  const [pestana, setPestana] = useState<Pestana>("general");
  const [versionSeleccionada, setVersionSeleccionada] = useState<string | null>(null);
  const [subiendoImagen, setSubiendoImagen] = useState(false);
  const [ampliada, setAmpliada] = useState(false);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const [errorBorrado, setErrorBorrado] = useState("");
  const [borrando, iniciarBorrado] = useTransition();
  const versiones = [...diseno.versiones].sort((a, b) => b.numero - a.numero);
  const ultima = versiones[0];
  const versionActual = versiones.find((version) => version.id === versionSeleccionada) ?? ultima;
  const imagenActual = versionActual ? miniaturas[versionActual.id] : undefined;
  const writable = editable && puede(rol, "diseno.escribir");
  const puedeRevisar = pedidoEditable && estadoBloque !== "CERRADO" && puede(rol, "diseno.revisarMockup");
  const ultimaPendiente = ultima?.estado === "BORRADOR" || ultima?.estado === "PROPUESTO";
  const esUltimaVersion = versionActual?.id === ultima?.id;
  const tieneHistorial = versiones.some((version) => version.estado !== "BORRADOR" || version.congeladaEn);

  function actualizarVista() {
    setError("");
    router.refresh();
  }

  function eliminar() {
    if (borrando) return;
    setErrorBorrado("");
    iniciarBorrado(async () => {
      const resultado = await actionEliminarDiseno(pedidoId, diseno.id);
      if (!resultado.ok) {
        setErrorBorrado(resultado.error ?? "No se pudo eliminar el diseño.");
        return;
      }
      setConfirmarBorrado(false);
      router.replace(`/pedidos/${pedidoId}/disenos`);
    });
  }

  async function guardarProductos(formulario: FormData) {
    const resultado = await actionActualizarProductos(pedidoId, diseno.id, formulario.getAll("tipoProductoIds").map(String));
    if (!resultado.ok) setError(resultado.error ?? "No se guardaron los productos.");
    else actualizarVista();
  }
  async function guardarConfig(formulario: FormData) {
    const valores = atributos.flatMap((atributo) => {
      const valor = String(formulario.get(atributo.id) ?? "");
      return valor ? [{ atributoId: atributo.id, valorAtributoId: valor }] : [];
    });
    const falta = atributos.find((atributo) => atributo.obligatorio && !valores.some((valor) => valor.atributoId === atributo.id));
    if (falta) {
      setError(`Completa el atributo obligatorio: ${falta.nombre}.`);
      return;
    }
    const resultado = await actionGuardarConfiguracion(pedidoId, diseno.id, valores);
    if (!resultado.ok) setError(resultado.error ?? "No se guardó la configuración.");
    else actualizarVista();
  }
  async function guardarImagen(evento: FormEvent<HTMLFormElement>, versionId?: string) {
    evento.preventDefault();
    if (subiendoImagen) return;
    const formulario = evento.currentTarget;
    const archivo = new FormData(formulario).get("imagen");
    if (!(archivo instanceof File) || !archivo.size) return;
    if (archivo.size > 10 * 1024 * 1024 || !/^image\/(png|jpeg|webp)$/.test(archivo.type)) {
      setError("La imagen debe ser PNG, JPG o WEBP de hasta 10 MB.");
      return;
    }

    setError("");
    setSubiendoImagen(true);
    try {
      const resultado = versionId
        ? await actionReemplazarImagen(pedidoId, versionId, archivo)
        : await actionCrearVersion(pedidoId, diseno.id, archivo);
      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo guardar la imagen.");
        return;
      }
      formulario.reset();
      if (!versionId) {
        setPestana("versiones");
        setVersionSeleccionada(resultado.data?.id ?? null);
      }
      actualizarVista();
    } catch {
      setError("No se pudo completar la carga. Inténtalo de nuevo.");
    } finally {
      setSubiendoImagen(false);
    }
  }
  async function cambiarEstado(id: string, accion: "proponer" | "aprobar") {
    const resultado = await actionCambiarEstadoVersion(pedidoId, id, accion);
    if (!resultado.ok) setError(resultado.error ?? "No se actualizó la versión.");
    else actualizarVista();
  }
  async function rechazar(formulario: FormData) {
    const motivo = String(formulario.get("motivo") ?? "").trim();
    if (!motivo) {
      setError("Escribe el motivo del rechazo.");
      return;
    }
    if (!versionRechazo) return;
    const resultado = await actionRechazarVersion(pedidoId, versionRechazo, motivo);
    if (!resultado.ok) {
      setError(resultado.error ?? "No se rechazó la versión.");
      return;
    }
    setVersionRechazo(null);
    actualizarVista();
  }

  const pestanas: Array<{ id: Pestana; nombre: string; icono: typeof FileText }> = [
    { id: "general", nombre: "General", icono: FileText },
    { id: "tecnica", nombre: "Configuración técnica", icono: Settings2 },
    { id: "versiones", nombre: "Versiones y colores", icono: Layers },
  ];

  return (
    <div className={d.contenedor}>
      <div className={d.rejilla}>
        <aside className={d.visor} aria-label="Vista del diseño">
          <div className={d.imagen}>
            {imagenActual ? (
              <>
                <img src={imagenActual} alt={`Vista de ${diseno.nombre}, versión ${versionActual?.numero}`} />
                <button
                  type="button"
                  className={d.ampliar}
                  onClick={() => setAmpliada(true)}
                  aria-label="Ver imagen en grande"
                  title="Ver en grande"
                >
                  <Expand size={16} />
                </button>
              </>
            ) : (
              <div className={d.imagenVacia}>
                <ImageIcon size={32} aria-hidden="true" />
                <span>Sin imagen disponible</span>
              </div>
            )}
          </div>
          <div className={d.visorPie}>
            {versionActual ? (
              <>
                <span className={`${d.insignia} ${claseEstado(versionActual.estado)}`}>
                  Versión {versionActual.numero} · {versionActual.estado}
                </span>
                {versiones.length > 1 && <p>{versiones.length} versiones</p>}
              </>
            ) : (
              <p>Sin versiones registradas</p>
            )}
          </div>
        </aside>

        <div className={d.contenido}>
          <nav className={d.tabs} role="tablist" aria-label="Secciones del diseño">
            {pestanas.map(({ id, nombre, icono: Icono }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={pestana === id}
                className={`${d.tab} ${pestana === id ? d.tabActiva : ""}`}
                onClick={() => setPestana(id)}
              >
                <Icono size={16} aria-hidden="true" /> {nombre}
              </button>
            ))}
          </nav>

          {error && (
            <p role="alert" className={d.error}>
              {error}
            </p>
          )}
          {!writable && <p className={d.aviso}>Este diseño es de solo lectura: el bloque está cerrado o tu rol no permite editarlo.</p>}

          {pestana === "general" && (
            <>
              <section className={d.resumenVersion}>
                <p>
                  {ultima ? (
                    <>
                      <strong>Última versión: {ultima.numero}</strong> · {ultima.estado}
                    </>
                  ) : (
                    "Sin versiones registradas"
                  )}
                </p>
                <button type="button" className={`${d.boton} ${d.secundario} ${d.chico}`} onClick={() => setPestana("versiones")}>
                  Ver versiones y colores
                </button>
              </section>

              <section className={d.caja}>
                <div className={d.cajaCabecera}>
                  <div>
                    <h2 className={d.cajaTitulo}>
                      <FileText size={18} aria-hidden="true" /> Información general
                    </h2>
                    <p className={d.ayuda}>Define el nombre y la disponibilidad del diseño.</p>
                  </div>
                </div>
                {writable ? (
                  <form
                    action={async (formulario) => {
                      const nombre = String(formulario.get("nombre") ?? "").trim();
                      const resultado = await actionActualizarDiseno(pedidoId, diseno.id, {
                        nombre,
                        activo: formulario.get("activo") === "on",
                      });
                      if (!resultado.ok) setError(resultado.error ?? "No se actualizó el diseño.");
                      else actualizarVista();
                    }}
                    className={d.filaIdentidad}
                  >
                    <label className={d.campo}>
                      Nombre del diseño
                      <input name="nombre" defaultValue={diseno.nombre} />
                    </label>
                    <label className={d.interruptor}>
                      <input name="activo" type="checkbox" defaultChecked={diseno.activo} />
                      Diseño disponible
                    </label>
                    <button className={`${d.boton} ${d.primario}`}>
                      <Save size={16} aria-hidden="true" /> Guardar nombre y estado
                    </button>
                  </form>
                ) : (
                  <p className={d.ayuda}>
                    <strong>{diseno.nombre}</strong> · {diseno.activo ? "Disponible" : "Desactivado"}
                  </p>
                )}
              </section>

              <section className={d.caja}>
                <div className={d.cajaCabecera}>
                  <div>
                    <h2 className={d.cajaTitulo}>
                      <Shirt size={18} aria-hidden="true" /> Prendas compatibles
                    </h2>
                    <p className={d.ayuda}>Marca todos los tipos de producto para los que aplica este diseño.</p>
                  </div>
                </div>
                {writable ? (
                  <form action={guardarProductos} className={estilos.formGrid}>
                    <div className={d.productos}>
                      {productos
                        .filter((producto) => producto.activo)
                        .map((producto) => {
                          const piezas = [
                            producto.componentes.camisetas && `${producto.componentes.camisetas} camiseta(s)`,
                            producto.componentes.shorts && `${producto.componentes.shorts} short(s)`,
                            producto.componentes.medias && `${producto.componentes.medias} par(es) de medias`,
                            producto.componentes.faldas && `${producto.componentes.faldas} falda(s)`,
                          ]
                            .filter(Boolean)
                            .join(" · ");
                          return (
                            <label className={d.producto} key={producto.id}>
                              <input
                                type="checkbox"
                                name="tipoProductoIds"
                                value={producto.id}
                                defaultChecked={diseno.productosCompatibles.some((item) => item.tipoProductoId === producto.id)}
                              />
                              <span>
                                <strong>{producto.nombre}</strong>
                                {piezas && <small>{piezas}</small>}
                              </span>
                            </label>
                          );
                        })}
                    </div>
                    <div className={d.pie}>
                      <button className={`${d.boton} ${d.primario}`}>
                        <Save size={16} aria-hidden="true" /> Guardar prendas compatibles
                      </button>
                    </div>
                  </form>
                ) : diseno.productosCompatibles.length > 0 ? (
                  <ul className={d.listaProductos}>
                    {diseno.productosCompatibles.map((producto) => (
                      <li key={producto.tipoProductoId}>{producto.nombre}</li>
                    ))}
                  </ul>
                ) : (
                  <p className={d.vacio}>Ninguna prenda compatible.</p>
                )}
              </section>
              {writable && puedeRevisar && (
                <section className={d.caja}>
                  <h2 className={d.cajaTitulo}>Eliminar diseño</h2>
                  {tieneHistorial ? (
                    <p className={d.ayuda}>Este diseño tiene versiones propuestas o revisadas. Puedes desactivarlo desde «Diseño disponible» para conservar su historial.</p>
                  ) : (
                    <>
                      <p className={d.ayuda}>Si el diseño está vinculado a prendas, primero reasígnalas desde Lista de prendas.</p>
                      <button
                        type="button"
                        className={`${d.boton} ${d.peligro}`}
                        onClick={() => { setErrorBorrado(""); setConfirmarBorrado(true); }}
                      >
                        <Trash2 size={16} aria-hidden="true" /> Eliminar diseño
                      </button>
                    </>
                  )}
                </section>
              )}
            </>
          )}

          {pestana === "tecnica" && (
            <section className={d.caja}>
              <div className={d.cajaCabecera}>
                <div>
                  <h2 className={d.cajaTitulo}>
                    <Settings2 size={18} aria-hidden="true" /> Configuración técnica
                  </h2>
                  <p className={d.ayuda}>Los atributos críticos se necesitan para Producción. Los marcados con * son obligatorios.</p>
                </div>
              </div>
              {writable ? (
                <form action={guardarConfig} className={estilos.formGrid}>
                  <div className={d.configuracion}>
                    {atributos
                      .filter((atributo) => atributo.activo && atributo.codigo !== CODIGO_ATRIBUTO_CORTE)
                      .map((atributo) => (
                        <label className={d.campo} key={atributo.id}>
                          <span className={d.etiquetaCampo}>
                            {atributo.nombre}
                            {atributo.obligatorio ? " *" : ""}
                            {atributo.criticoProduccion && <span className={`${d.insignia} ${d.insigniaAviso}`}>Crítico</span>}
                          </span>
                          <Select
                            name={atributo.id}
                            defaultValue={
                              diseno.configuracion?.valores.find((valor) => valor.atributoId === atributo.id)?.valorAtributoId ?? ""
                            }
                          >
                            <option value="">Sin seleccionar</option>
                            {atributo.valores
                              .filter((valor) => valor.activo)
                              .map((valor) => (
                                <option key={valor.id} value={valor.id}>
                                  {valor.etiqueta}
                                </option>
                              ))}
                          </Select>
                        </label>
                      ))}
                  </div>
                  <div className={d.pie}>
                    <button className={`${d.boton} ${d.primario}`}>
                      <Save size={16} aria-hidden="true" /> Guardar configuración
                    </button>
                  </div>
                </form>
              ) : (
                <p className={d.ayuda}>
                  {diseno.configuracion?.valores
                    .filter((valor) => valor.atributoCodigo !== CODIGO_ATRIBUTO_CORTE)
                    .map((valor) => `${valor.atributoNombre}: ${valor.valorEtiqueta}`)
                    .join(" · ") || "Sin configuración"}
                </p>
              )}
            </section>
          )}

          {pestana === "versiones" && (
            <>
              {writable && diseno.activo && ultimaPendiente && (
                <section className={d.caja}>
                  <p className={d.ayuda}>
                    {ultima.estado === "BORRADOR"
                      ? `La versión V${ultima.numero} está en borrador. Puedes reemplazar su imagen antes de proponerla.`
                      : `La versión V${ultima.numero} está en revisión. Registra su aprobación o rechazo antes de subir otra.`}
                  </p>
                </section>
              )}

              {writable && diseno.activo && !ultimaPendiente && (
                <section className={`${d.caja} ${d.nuevaVersion}`}>
                  <div className={d.cajaCabecera}>
                    <div>
                      <h2 className={d.cajaTitulo}>
                        <Layers size={18} aria-hidden="true" /> Nueva versión
                      </h2>
                      <p className={d.ayuda}>
                        Carga una imagen, propón el mockup y registra su aprobación. Formatos: PNG, JPG o WEBP de hasta 10 MB.
                      </p>
                    </div>
                  </div>
                  <form onSubmit={guardarImagen} className={`${d.filaIdentidad} ${d.formArchivo}`}>
                    <SelectorImagen etiqueta="Imagen del mockup" textoBoton="Seleccionar imagen" name="imagen" limiteMb={10} obligatorio deshabilitado={subiendoImagen} />
                    <button className={`${d.boton} ${d.primario}`} disabled={subiendoImagen}>
                      {subiendoImagen ? "Guardando…" : "Subir mockup"}
                    </button>
                  </form>
                </section>
              )}

              {versiones.length === 0 ? (
                <p className={d.vacio}>Todavía no hay versiones de este diseño.</p>
              ) : (
                <>
                  <div className={d.barraVersiones}>
                    <h2 className={d.cajaTitulo}>Versiones y mockups</h2>
                    <span className={d.etiquetaVersion}>Seleccionar versión</span>
                    <div className={d.versiones} role="tablist" aria-label="Versiones">
                      {versiones.map((version) => (
                        <button
                          key={version.id}
                          type="button"
                          role="tab"
                          aria-selected={version.id === versionActual?.id}
                          className={`${d.versionChip} ${version.id === versionActual?.id ? d.versionChipActiva : ""}`}
                          onClick={() => setVersionSeleccionada(version.id)}
                        >
                          <span className={`${d.punto} ${clasePunto(version.estado)}`} aria-hidden="true" />V{version.numero} ·{" "}
                          {version.estado}
                        </button>
                      ))}
                    </div>
                  </div>

                  {versionActual && (
                    <section className={`${d.caja} ${d.detalleVersion}`}>
                      <div className={d.cajaCabecera}>
                        <div>
                          <h2 className={d.cajaTitulo}>Versión {versionActual.numero}</h2>
                          <p className={d.metaVersion}>
                            Creada {formatearFecha(versionActual.creadoEn)}
                            {versionActual.motivoRechazo && ` · Motivo: ${versionActual.motivoRechazo}`}
                            {versionActual.canalAprobacion && ` · Aprobada por ${versionActual.canalAprobacion}`}
                          </p>
                        </div>
                        <div className={d.estadosImagen}>
                          <span className={`${d.insignia} ${claseEstado(versionActual.estado)}`}>{versionActual.estado}</span>
                          {miniaturas[versionActual.id] && <span className={`${d.insignia} ${d.insigniaOk}`}>Imagen guardada</span>}
                        </div>
                      </div>

                      {miniaturas[versionActual.id] ? (
                        <button
                          type="button"
                          className={d.imagenVersion}
                          onClick={() => setAmpliada(true)}
                          aria-label={`Ver la versión ${versionActual.numero} en grande`}
                        >
                          <img src={miniaturas[versionActual.id]} alt={`Versión ${versionActual.numero}`} />
                        </button>
                      ) : (
                        <p className={d.vacio}>Esta versión no tiene imagen disponible.</p>
                      )}

                      {writable && diseno.activo && esUltimaVersion && versionActual.estado === "BORRADOR" && (
                        <div className={d.acciones}>
                          <form key={versionActual.id} onSubmit={(evento) => guardarImagen(evento, versionActual.id)}>
                            <SelectorImagen etiqueta="Reemplazar imagen" textoBoton="Seleccionar nueva imagen" name="imagen" limiteMb={10} obligatorio deshabilitado={subiendoImagen} />
                            <button className={`${d.boton} ${d.secundario}`} disabled={subiendoImagen}>
                              {subiendoImagen ? "Guardando…" : "Subir reemplazo"}
                            </button>
                            <button
                              type="button"
                              className={`${d.boton} ${d.primario}`}
                              disabled={subiendoImagen}
                              onClick={() => cambiarEstado(versionActual.id, "proponer")}
                            >
                              Proponer
                            </button>
                          </form>
                        </div>
                      )}

                      {puedeRevisar && diseno.activo && esUltimaVersion && versionActual.estado === "PROPUESTO" && (
                        <div className={d.acciones}>
                          <button
                            type="button"
                            className={`${d.boton} ${d.exito}`}
                            onClick={() => cambiarEstado(versionActual.id, "aprobar")}
                          >
                            Aprobar
                          </button>
                          <button type="button" className={`${d.boton} ${d.peligro}`} onClick={() => setVersionRechazo(versionActual.id)}>
                            Rechazar
                          </button>
                        </div>
                      )}

                      <ColoresVersion
                        key={versionActual.id}
                        pedidoId={pedidoId}
                        version={versionActual}
                        coloresPedido={coloresPedido}
                        editable={writable && versionActual.id === ultima?.id}
                      />
                    </section>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>

      {ampliada && imagenActual && (
        <div className={d.ampliada} onClick={() => setAmpliada(false)}>
          <button type="button" className={`${d.boton} ${d.secundario}`} onClick={() => setAmpliada(false)}>
            <X size={16} aria-hidden="true" /> Cerrar
          </button>
          <img src={imagenActual} alt={`Vista ampliada de ${diseno.nombre}`} onClick={(evento) => evento.stopPropagation()} />
        </div>
      )}

      <ModalConfirmacion
        isOpen={confirmarBorrado}
        onClose={() => setConfirmarBorrado(false)}
        onConfirm={eliminar}
        title="Eliminar diseño"
        description={
          <>
            <p>Se eliminará «{diseno.nombre}» junto con su configuración, sus mockups en borrador y los colores asignados a esas versiones.</p>
            {errorBorrado && <p role="alert">{errorBorrado}</p>}
          </>
        }
        confirmText="Eliminar diseño"
        variant="danger"
        isPending={borrando}
      />
      {versionRechazo && (
        <ModalDisenos titulo="Rechazar versión" cerrar={() => setVersionRechazo(null)}>
          <form action={rechazar} className={d.formularioModal}>
            <label className={d.campo}>
              Motivo
              <textarea autoFocus name="motivo" required minLength={1} />
            </label>
            <div className={d.pieModal}>
              <button type="button" onClick={() => setVersionRechazo(null)} className={`${d.boton} ${d.secundario}`}>
                Cancelar
              </button>
              <button className={`${d.boton} ${d.peligro}`}>Rechazar versión</button>
            </div>
          </form>
        </ModalDisenos>
      )}
    </div>
  );
}
