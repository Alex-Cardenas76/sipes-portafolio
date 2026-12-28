"use client";

import { useState } from "react";
import { Check, Pencil, Plus } from "lucide-react";
import type { TipoProductoCatalogo, UbicacionPersonalizacionCatalogo } from "@/lib/catalogos/types";
import {
  actionActualizarUbicacion,
  actionCrearUbicacion,
  actionHabilitarUbicacionProducto,
  actionRetirarUbicacionProducto,
} from "../actions/catalogos.actions";
import { Campo, EstadoActivo, ModalCatalogo, entero, texto, useGuardar } from "./catalogoComun";
import styles from "./catalogosAdmin.module.css";

type Edicion = { tipo: "nuevo" } | { tipo: "editar"; ubicacion: UbicacionPersonalizacionCatalogo } | null;

export function CatalogoUbicaciones({
  productos,
  ubicaciones,
}: {
  productos: TipoProductoCatalogo[];
  ubicaciones: UbicacionPersonalizacionCatalogo[];
}) {
  const [edicion, setEdicion] = useState<Edicion>(null);
  const { pendiente, error, ejecutar } = useGuardar();
  const columnas = productos.filter((p) => p.activo);

  return (
    <section className={styles.panel}>
      <div className={styles.panelCabecera}>
        <div>
          <h2 className={styles.panelTitulo}>Ubicaciones y compatibilidad</h2>
          <p className={styles.panelAyuda}>Marca en qué productos se puede personalizar cada ubicación.</p>
        </div>
        <button type="button" className={`${styles.boton} ${styles.primario}`} onClick={() => setEdicion({ tipo: "nuevo" })}>
          <Plus size={16} /> Nueva ubicación
        </button>
      </div>

      {error && <p role="alert" className={styles.error} style={{ margin: 16 }}>{error}</p>}

      {ubicaciones.length === 0 ? (
        <p className={styles.vacio}>Aún no hay ubicaciones de personalización.</p>
      ) : (
        <div className={styles.scroll}>
          <table className={`${styles.tabla} ${styles.matriz}`}>
            <thead>
              <tr>
                <th className={styles.primeraCol}>Ubicación</th>
                {columnas.map((p) => (
                  <th key={p.id} className={styles.colProducto} title={p.nombre}>{p.nombre}</th>
                ))}
                <th>Estado</th>
                <th><span className="srOnly">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {ubicaciones.map((u) => (
                <tr key={u.id} className={u.activo ? undefined : styles.filaInactiva}>
                  <td className={styles.primeraCol}>
                    <span className={styles.nombre}>{u.etiqueta}</span>
                    <br />
                    <span className={styles.codigo}>{u.codigo}</span>
                  </td>
                  {columnas.map((p) => {
                    const compatible = u.tiposProductoIds.includes(p.id);
                    return (
                      <td key={p.id} className={styles.celda}>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={compatible}
                          aria-label={`${u.etiqueta} en ${p.nombre}`}
                          title={compatible ? `Quitar de ${p.nombre}` : `Habilitar en ${p.nombre}`}
                          className={`${styles.marca} ${compatible ? styles.marcaOn : ""}`}
                          disabled={pendiente}
                          onClick={() =>
                            ejecutar(() =>
                              compatible ? actionRetirarUbicacionProducto(u.id, p.id) : actionHabilitarUbicacionProducto(u.id, p.id),
                            )
                          }
                        >
                          <Check size={16} strokeWidth={3} aria-hidden="true" />
                        </button>
                      </td>
                    );
                  })}
                  <td>
                    <EstadoActivo
                      activo={u.activo}
                      etiqueta={u.activo ? `Desactivar ${u.etiqueta}` : `Activar ${u.etiqueta}`}
                      deshabilitado={pendiente}
                      onCambiar={() => ejecutar(() => actionActualizarUbicacion(u.id, { activo: !u.activo }))}
                    />
                  </td>
                  <td className={styles.acciones}>
                    <button type="button" className={`${styles.boton} ${styles.secundario} ${styles.chico}`} onClick={() => setEdicion({ tipo: "editar", ubicacion: u })}>
                      <Pencil size={14} /> Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className={styles.leyenda}>
        <span className={`${styles.marca} ${styles.marcaOn}`} style={{ width: 20, height: 20, borderRadius: 6, cursor: "default" }}>
          <Check size={13} strokeWidth={3} aria-hidden="true" />
        </span>
        Compatible
        <span className={styles.marca} style={{ width: 20, height: 20, borderRadius: 6, cursor: "default", marginLeft: 10 }} />
        No disponible en ese producto
      </div>

      {edicion && (
        <ModalCatalogo
          key={edicion.tipo === "editar" ? edicion.ubicacion.id : "nuevo"}
          titulo={edicion.tipo === "editar" ? "Editar ubicación" : "Nueva ubicación"}
          subtitulo={edicion.tipo === "editar" ? `Código ${edicion.ubicacion.codigo}` : "Después podrás marcar en qué productos aplica."}
          textoGuardar={edicion.tipo === "editar" ? "Guardar cambios" : "Crear ubicación"}
          onClose={() => setEdicion(null)}
          onGuardar={async (f) => {
            if (edicion.tipo === "editar") {
              return actionActualizarUbicacion(edicion.ubicacion.id, { nombre: texto(f, "nombre"), orden: entero(f, "orden") });
            }
            return actionCrearUbicacion({ codigo: texto(f, "codigo"), nombre: texto(f, "nombre"), orden: entero(f, "orden") });
          }}
        >
          {edicion.tipo === "nuevo" && (
            <Campo etiqueta="Código" ayuda="No se puede cambiar después.">
              <input name="codigo" type="text" required placeholder="PECHO_DELANTERO" />
            </Campo>
          )}
          <Campo etiqueta="Nombre" ancho={edicion.tipo === "editar"}>
            <input name="nombre" type="text" required defaultValue={edicion.tipo === "editar" ? edicion.ubicacion.etiqueta : undefined} placeholder="Pecho / delantero" />
          </Campo>
          <Campo etiqueta="Orden en listas">
            <input name="orden" type="number" min="0" defaultValue={edicion.tipo === "editar" ? edicion.ubicacion.orden : 0} />
          </Campo>
        </ModalCatalogo>
      )}
    </section>
  );
}
