"use client";

import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import type { AtributoCatalogo, ValorAtributoCatalogo } from "@/lib/catalogos/types";
import {
  actionActualizarAtributo,
  actionActualizarValorAtributo,
  actionCrearAtributo,
  actionCrearTela,
} from "../actions/catalogos.actions";
import { Campo, EstadoActivo, ModalCatalogo, entero, texto, useGuardar } from "./catalogoComun";
import styles from "./catalogosAdmin.module.css";

type Edicion =
  | { tipo: "atributoNuevo" }
  | { tipo: "atributo"; atributo: AtributoCatalogo }
  | { tipo: "valorNuevo"; atributo: AtributoCatalogo }
  | { tipo: "valor"; atributo: AtributoCatalogo; valor: ValorAtributoCatalogo }
  | null;

function Insignias({ atributo }: { atributo: AtributoCatalogo }) {
  return (
    <>
      {atributo.obligatorio && <span className={`${styles.insignia} ${styles.insigniaAmbar}`}>Obligatorio</span>}
      {atributo.criticoProduccion && <span className={`${styles.insignia} ${styles.insigniaRoja}`}>Crítico para producción</span>}
      {!atributo.obligatorio && !atributo.criticoProduccion && <span className={`${styles.insignia} ${styles.insigniaGris}`}>Opcional</span>}
    </>
  );
}

export function CatalogoAtributos({ atributos }: { atributos: AtributoCatalogo[] }) {
  const [seleccionado, setSeleccionado] = useState(atributos[0]?.id ?? "");
  const [edicion, setEdicion] = useState<Edicion>(null);
  const { pendiente, error, ejecutar } = useGuardar();

  const atributo = atributos.find((a) => a.id === seleccionado) ?? atributos[0];

  return (
    <div className={styles.maestro}>
      <section className={styles.panel}>
        <div className={styles.panelCabecera}>
          <h2 className={styles.panelTitulo}>Atributos</h2>
          <button type="button" className={`${styles.boton} ${styles.secundario} ${styles.chico}`} onClick={() => setEdicion({ tipo: "atributoNuevo" })}>
            <Plus size={14} /> Nuevo
          </button>
        </div>
        {atributos.length === 0 ? (
          <p className={styles.vacio}>Aún no hay atributos.</p>
        ) : (
          <div className={styles.lista} role="listbox" aria-label="Atributos">
            {atributos.map((a) => (
              <button
                key={a.id}
                type="button"
                role="option"
                aria-selected={a.id === atributo?.id}
                className={`${styles.itemLista} ${a.id === atributo?.id ? styles.itemListaActivo : ""} ${a.activo ? "" : styles.itemListaInactivo}`}
                onClick={() => setSeleccionado(a.id)}
              >
                <span className={styles.itemFila}>
                  <span className={styles.itemNombre}>{a.nombre}</span>
                  <span className={styles.contador}>{a.valores.length}</span>
                </span>
                <span className={styles.itemMeta}>
                  <span className={styles.codigo}>{a.codigo}</span>
                  {a.obligatorio && <span className={`${styles.insignia} ${styles.insigniaAmbar}`}>Obligatorio</span>}
                  {a.criticoProduccion && <span className={`${styles.insignia} ${styles.insigniaRoja}`}>Crítico</span>}
                  {!a.activo && <span className={`${styles.insignia} ${styles.insigniaGris}`}>Inactivo</span>}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className={styles.panel}>
        {!atributo ? (
          <p className={styles.vacio}>Crea un atributo para empezar a agregarle valores.</p>
        ) : (
          <>
            <div className={styles.detalleCabecera}>
              <div className={styles.detalleTitulo}>
                <h2>{atributo.nombre}</h2>
                <div className={styles.celdaEstado}>
                  <EstadoActivo
                    activo={atributo.activo}
                    etiqueta={atributo.activo ? `Desactivar ${atributo.nombre}` : `Activar ${atributo.nombre}`}
                    deshabilitado={pendiente}
                    onCambiar={() => ejecutar(() => actionActualizarAtributo(atributo.id, { activo: !atributo.activo }))}
                  />
                  <button type="button" className={`${styles.boton} ${styles.secundario} ${styles.chico}`} onClick={() => setEdicion({ tipo: "atributo", atributo })}>
                    <Pencil size={14} /> Editar
                  </button>
                </div>
              </div>
              <div className={styles.insignias}>
                <span className={styles.codigo}>{atributo.codigo}</span>
                <Insignias atributo={atributo} />
              </div>
            </div>

            <div className={styles.subcabecera}>
              <span>Valores ({atributo.valores.length})</span>
              <button type="button" className={`${styles.boton} ${styles.primario} ${styles.chico}`} onClick={() => setEdicion({ tipo: "valorNuevo", atributo })}>
                <Plus size={14} /> Nuevo valor
              </button>
            </div>

            {error && <p role="alert" className={styles.error} style={{ margin: 16 }}>{error}</p>}

            {atributo.valores.length === 0 ? (
              <p className={styles.vacio}>Este atributo todavía no tiene valores.</p>
            ) : (
              <div className={styles.scroll}>
                <table className={`${styles.tabla} ${styles.apilable}`}>
                  <thead>
                    <tr>
                      <th className={styles.num}>Orden</th>
                      <th>Código</th>
                      <th>Etiqueta</th>
                      <th>Estado</th>
                      <th><span className="srOnly">Acciones</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {atributo.valores.map((v) => (
                      <tr key={v.id} className={v.activo ? undefined : styles.filaInactiva}>
                        <td className={styles.num} data-label="Orden">{v.orden}</td>
                        <td data-label="Código"><span className={styles.codigo}>{v.codigo}</span></td>
                        <td className={`${styles.nombre} ${styles.principal}`} data-label="Etiqueta">{v.etiqueta}</td>
                        <td data-label="Estado">
                          <EstadoActivo
                            activo={v.activo}
                            etiqueta={v.activo ? `Desactivar ${v.etiqueta}` : `Activar ${v.etiqueta}`}
                            deshabilitado={pendiente}
                            onCambiar={() => ejecutar(() => actionActualizarValorAtributo(v.id, { activo: !v.activo }))}
                          />
                        </td>
                        <td className={styles.acciones}>
                          <button type="button" className={`${styles.boton} ${styles.secundario} ${styles.chico}`} onClick={() => setEdicion({ tipo: "valor", atributo, valor: v })}>
                            <Pencil size={14} /> Editar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      {edicion && <Formulario edicion={edicion} onClose={() => setEdicion(null)} />}
    </div>
  );
}

function Formulario({ edicion, onClose }: { edicion: NonNullable<Edicion>; onClose: () => void }) {
  if (edicion.tipo === "atributoNuevo" || edicion.tipo === "atributo") {
    const atributo = edicion.tipo === "atributo" ? edicion.atributo : null;
    return (
      <ModalCatalogo
        key={atributo?.id ?? "nuevo"}
        titulo={atributo ? "Editar atributo" : "Nuevo atributo"}
        subtitulo={atributo ? `Código ${atributo.codigo}` : "Un atributo agrupa varios valores, por ejemplo Tela o Cuello."}
        textoGuardar={atributo ? "Guardar cambios" : "Crear atributo"}
        onClose={onClose}
        onGuardar={async (f) => {
          const comunes = {
            nombre: texto(f, "nombre"),
            orden: entero(f, "orden"),
            obligatorio: f.get("obligatorio") === "on",
            criticoProduccion: f.get("criticoProduccion") === "on",
          };
          if (atributo) return actionActualizarAtributo(atributo.id, comunes);
          return actionCrearAtributo({ codigo: texto(f, "codigo"), ...comunes });
        }}
      >
        {!atributo && (
          <Campo etiqueta="Código" ayuda="No se puede cambiar después.">
            <input name="codigo" type="text" required placeholder="TELA" />
          </Campo>
        )}
        <Campo etiqueta="Nombre" ancho={Boolean(atributo)}>
          <input name="nombre" type="text" required defaultValue={atributo?.nombre} placeholder="Tela" />
        </Campo>
        <Campo etiqueta="Orden en listas">
          <input name="orden" type="number" min="0" defaultValue={atributo?.orden ?? 0} />
        </Campo>
        <label className={`${styles.check} ${styles.ancho}`}>
          <input name="obligatorio" type="checkbox" defaultChecked={atributo?.obligatorio} />
          <div>
            <strong>Obligatorio</strong>
            <span>Hay que elegir un valor en cada prenda.</span>
          </div>
        </label>
        <label className={`${styles.check} ${styles.ancho}`}>
          <input name="criticoProduccion" type="checkbox" defaultChecked={atributo?.criticoProduccion} />
          <div>
            <strong>Crítico para producción</strong>
            <span>Un cambio en este atributo afecta lo que se fabrica.</span>
          </div>
        </label>
      </ModalCatalogo>
    );
  }

  const valor = edicion.tipo === "valor" ? edicion.valor : null;
  return (
    <ModalCatalogo
      key={valor?.id ?? "valorNuevo"}
      titulo={valor ? "Editar valor" : "Nuevo valor"}
      subtitulo={valor ? `${edicion.atributo.nombre} · ${valor.codigo}` : `Se agrega a «${edicion.atributo.nombre}».`}
      textoGuardar={valor ? "Guardar cambios" : "Crear valor"}
      onClose={onClose}
      onGuardar={async (f) => {
        if (valor) return actionActualizarValorAtributo(valor.id, { etiqueta: texto(f, "etiqueta"), orden: entero(f, "orden") });
        return actionCrearTela({
          atributoId: edicion.atributo.id,
          codigo: texto(f, "codigo"),
          etiqueta: texto(f, "etiqueta"),
          orden: entero(f, "orden"),
        });
      }}
    >
      {!valor && (
        <Campo etiqueta="Código" ayuda="No se puede cambiar después.">
          <input name="codigo" type="text" required placeholder="DRY_FIT" />
        </Campo>
      )}
      <Campo etiqueta="Etiqueta" ancho={Boolean(valor)}>
        <input name="etiqueta" type="text" required defaultValue={valor?.etiqueta} placeholder="Dry Fit" />
      </Campo>
      <Campo etiqueta="Orden en listas">
        <input name="orden" type="number" min="0" defaultValue={valor?.orden ?? 0} />
      </Campo>
    </ModalCatalogo>
  );
}
