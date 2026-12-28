"use client";

import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import type { TipoProductoCatalogo } from "@/lib/catalogos/types";
import { actionActualizarTipoProducto, actionCrearTipoProducto } from "../actions/catalogos.actions";
import { Campo, EstadoActivo, ModalCatalogo, entero, texto, useGuardar } from "./catalogoComun";
import styles from "./catalogosAdmin.module.css";

type Edicion = { tipo: "nuevo" } | { tipo: "editar"; producto: TipoProductoCatalogo } | null;

function Cantidad({ valor }: { valor: number }) {
  return valor > 0 ? <strong>{valor}</strong> : <span className={styles.cero}>—</span>;
}

export function CatalogoProductos({ productos }: { productos: TipoProductoCatalogo[] }) {
  const [edicion, setEdicion] = useState<Edicion>(null);
  const { pendiente, error, ejecutar } = useGuardar();

  return (
    <section className={styles.panel}>
      <div className={styles.panelCabecera}>
        <div>
          <h2 className={styles.panelTitulo}>Productos</h2>
          <p className={styles.panelAyuda}>Cada producto indica cuántas piezas físicas incluye.</p>
        </div>
        <button type="button" className={`${styles.boton} ${styles.primario}`} onClick={() => setEdicion({ tipo: "nuevo" })}>
          <Plus size={16} /> Nuevo producto
        </button>
      </div>

      {error && <p role="alert" className={styles.error} style={{ margin: 16 }}>{error}</p>}

      {productos.length === 0 ? (
        <p className={styles.vacio}>Aún no hay productos en el catálogo.</p>
      ) : (
        <div className={styles.scroll}>
          <table className={`${styles.tabla} ${styles.apilable}`}>
            <thead>
              <tr>
                <th className={styles.num}>Orden</th>
                <th>Código</th>
                <th>Nombre</th>
                <th className={styles.num}>Camisetas</th>
                <th className={styles.num}>Shorts</th>
                <th className={styles.num}>Medias</th>
                <th className={styles.num}>Faldas</th>
                <th>Estado</th>
                <th><span className="srOnly">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {productos.map((p) => (
                <tr key={p.id} className={p.activo ? undefined : styles.filaInactiva}>
                  <td className={styles.num} data-label="Orden">{p.orden}</td>
                  <td data-label="Código"><span className={styles.codigo}>{p.codigo}</span></td>
                  <td className={`${styles.nombre} ${styles.principal}`} data-label="Nombre">{p.nombre}</td>
                  <td className={styles.num} data-label="Camisetas"><Cantidad valor={p.componentes.camisetas} /></td>
                  <td className={styles.num} data-label="Shorts"><Cantidad valor={p.componentes.shorts} /></td>
                  <td className={styles.num} data-label="Medias"><Cantidad valor={p.componentes.medias} /></td>
                  <td className={styles.num} data-label="Faldas"><Cantidad valor={p.componentes.faldas} /></td>
                  <td data-label="Estado">
                    <EstadoActivo
                      activo={p.activo}
                      etiqueta={p.activo ? `Desactivar ${p.nombre}` : `Activar ${p.nombre}`}
                      deshabilitado={pendiente}
                      onCambiar={() => ejecutar(() => actionActualizarTipoProducto(p.id, { activo: !p.activo }))}
                    />
                  </td>
                  <td className={styles.acciones}>
                    <button type="button" className={`${styles.boton} ${styles.secundario} ${styles.chico}`} onClick={() => setEdicion({ tipo: "editar", producto: p })}>
                      <Pencil size={14} /> Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {edicion && <FormularioProducto key={edicion.tipo === "editar" ? edicion.producto.id : "nuevo"} edicion={edicion} onClose={() => setEdicion(null)} />}
    </section>
  );
}

function FormularioProducto({ edicion, onClose }: { edicion: NonNullable<Edicion>; onClose: () => void }) {
  const producto = edicion.tipo === "editar" ? edicion.producto : null;

  return (
    <ModalCatalogo
      titulo={producto ? "Editar producto" : "Nuevo producto"}
      subtitulo={producto ? `Código ${producto.codigo}` : "Define el nombre y las piezas que incluye."}
      textoGuardar={producto ? "Guardar cambios" : "Crear producto"}
      onClose={onClose}
      onGuardar={async (f) => {
        const piezas = {
          camisetas: entero(f, "camisetas"),
          shorts: entero(f, "shorts"),
          medias: entero(f, "medias"),
          faldas: entero(f, "faldas"),
        };
        if (producto) {
          return actionActualizarTipoProducto(producto.id, {
            nombre: texto(f, "nombre"),
            orden: entero(f, "orden"),
            cantidadCamisetas: piezas.camisetas,
            cantidadShorts: piezas.shorts,
            cantidadParesMedias: piezas.medias,
            cantidadFaldas: piezas.faldas,
          });
        }
        return actionCrearTipoProducto({ codigo: texto(f, "codigo"), nombre: texto(f, "nombre"), orden: entero(f, "orden"), ...piezas });
      }}
    >
      {!producto && (
        <Campo etiqueta="Código" ayuda="Se guarda en mayúsculas. No se puede cambiar después.">
          <input name="codigo" type="text" required placeholder="KIT_COMPLETO" />
        </Campo>
      )}
      <Campo etiqueta="Nombre" ancho={Boolean(producto)}>
        <input name="nombre" type="text" required defaultValue={producto?.nombre} placeholder="Kit completo" />
      </Campo>
      <Campo etiqueta="Orden en listas">
        <input name="orden" type="number" min="0" defaultValue={producto?.orden ?? 0} />
      </Campo>
      <p className={styles.grupoTitulo}>Piezas que incluye</p>
      <Campo etiqueta="Camisetas">
        <input name="camisetas" type="number" min="0" defaultValue={producto?.componentes.camisetas ?? 0} />
      </Campo>
      <Campo etiqueta="Shorts">
        <input name="shorts" type="number" min="0" defaultValue={producto?.componentes.shorts ?? 0} />
      </Campo>
      <Campo etiqueta="Pares de medias">
        <input name="medias" type="number" min="0" defaultValue={producto?.componentes.medias ?? 0} />
      </Campo>
      <Campo etiqueta="Faldas">
        <input name="faldas" type="number" min="0" defaultValue={producto?.componentes.faldas ?? 0} />
      </Campo>
    </ModalCatalogo>
  );
}
