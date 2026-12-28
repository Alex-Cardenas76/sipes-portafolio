"use client";

import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import type { TallaCatalogo, TipoProductoCatalogo } from "@/lib/catalogos/types";
import { actionActualizarTalla, actionCrearTalla } from "../actions/catalogos.actions";
import { Campo, EstadoActivo, ModalCatalogo, entero, texto, useGuardar } from "./catalogoComun";
import styles from "./catalogosAdmin.module.css";

import { Select } from "@/components/ui/Select/Select";
type Edicion = { tipo: "nuevo" } | { tipo: "editar"; talla: TallaCatalogo } | null;

export function CatalogoTallas({ productos, tallas }: { productos: TipoProductoCatalogo[]; tallas: TallaCatalogo[] }) {
  const [seleccionado, setSeleccionado] = useState(productos[0]?.id ?? "");
  const [edicion, setEdicion] = useState<Edicion>(null);
  const { pendiente, error, ejecutar } = useGuardar();

  // Si el producto elegido desaparece de la lista (por ejemplo al ocultar desactivados), se usa el primero.
  const producto = productos.find((p) => p.id === seleccionado) ?? productos[0];
  const delProducto = producto ? tallas.filter((t) => t.tipoProductoId === producto.id) : [];
  const cuenta = (id: string) => tallas.filter((t) => t.tipoProductoId === id).length;

  if (!producto) {
    return (
      <section className={styles.panel}>
        <p className={styles.vacio}>Primero crea un producto para poder asignarle tallas.</p>
      </section>
    );
  }

  return (
    <section className={styles.panel}>
      <div className={styles.panelCabecera}>
        <div>
          <h2 className={styles.panelTitulo}>Tallas por producto</h2>
          <p className={styles.panelAyuda}>Cada producto tiene su propio juego de tallas. Elige uno para verlas.</p>
        </div>
        <button type="button" className={`${styles.boton} ${styles.primario}`} onClick={() => setEdicion({ tipo: "nuevo" })}>
          <Plus size={16} /> Nueva talla
        </button>
      </div>

      <div className={styles.chips} role="tablist" aria-label="Producto">
        {productos.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={p.id === producto.id}
            className={`${styles.chip} ${p.id === producto.id ? styles.chipActivo : ""} ${p.activo ? "" : styles.chipInactivo}`}
            onClick={() => setSeleccionado(p.id)}
          >
            {p.nombre}
            <span className={styles.contador}>{cuenta(p.id)}</span>
          </button>
        ))}
      </div>

      {error && <p role="alert" className={styles.error} style={{ margin: 16 }}>{error}</p>}

      {delProducto.length === 0 ? (
        <p className={styles.vacio}>«{producto.nombre}» todavía no tiene tallas.</p>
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
              {delProducto.map((t) => (
                <tr key={t.id} className={t.activo ? undefined : styles.filaInactiva}>
                  <td className={styles.num} data-label="Orden">{t.orden}</td>
                  <td data-label="Código"><span className={styles.codigo}>{t.codigo}</span></td>
                  <td className={`${styles.nombre} ${styles.principal}`} data-label="Etiqueta">{t.etiqueta}</td>
                  <td data-label="Estado">
                    <EstadoActivo
                      activo={t.activo}
                      etiqueta={t.activo ? `Desactivar talla ${t.etiqueta}` : `Activar talla ${t.etiqueta}`}
                      deshabilitado={pendiente}
                      onCambiar={() => ejecutar(() => actionActualizarTalla(t.id, { activo: !t.activo }))}
                    />
                  </td>
                  <td className={styles.acciones}>
                    <button type="button" className={`${styles.boton} ${styles.secundario} ${styles.chico}`} onClick={() => setEdicion({ tipo: "editar", talla: t })}>
                      <Pencil size={14} /> Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {edicion && (
        <FormularioTalla
          key={edicion.tipo === "editar" ? edicion.talla.id : "nuevo"}
          edicion={edicion}
          productos={productos}
          productoId={producto.id}
          onClose={() => setEdicion(null)}
        />
      )}
    </section>
  );
}

function FormularioTalla({
  edicion,
  productos,
  productoId,
  onClose,
}: {
  edicion: NonNullable<Edicion>;
  productos: TipoProductoCatalogo[];
  productoId: string;
  onClose: () => void;
}) {
  const talla = edicion.tipo === "editar" ? edicion.talla : null;

  return (
    <ModalCatalogo
      titulo={talla ? "Editar talla" : "Nueva talla"}
      subtitulo={talla ? `Código ${talla.codigo}` : "Se agrega al juego de tallas del producto elegido."}
      textoGuardar={talla ? "Guardar cambios" : "Crear talla"}
      onClose={onClose}
      onGuardar={async (f) => {
        if (talla) return actionActualizarTalla(talla.id, { etiqueta: texto(f, "etiqueta"), orden: entero(f, "orden") });
        return actionCrearTalla({
          tipoProductoId: texto(f, "tipoProductoId"),
          codigo: texto(f, "codigo"),
          etiqueta: texto(f, "etiqueta"),
          orden: entero(f, "orden"),
        });
      }}
    >
      {!talla && (
        <Campo etiqueta="Producto" ancho>
          <Select name="tipoProductoId" required defaultValue={productoId}>
            {productos.filter((p) => p.activo).map((p) => (
              <option key={p.id} value={p.id}>{p.nombre}</option>
            ))}
          </Select>
        </Campo>
      )}
      {!talla && (
        <Campo etiqueta="Código" ayuda="No se puede cambiar después.">
          <input name="codigo" type="text" required placeholder="XL" />
        </Campo>
      )}
      <Campo etiqueta="Etiqueta" ancho={Boolean(talla)}>
        <input name="etiqueta" type="text" required defaultValue={talla?.etiqueta} placeholder="XL" />
      </Campo>
      <Campo etiqueta="Orden en listas">
        <input name="orden" type="number" min="0" defaultValue={talla?.orden ?? 0} />
      </Campo>
    </ModalCatalogo>
  );
}
