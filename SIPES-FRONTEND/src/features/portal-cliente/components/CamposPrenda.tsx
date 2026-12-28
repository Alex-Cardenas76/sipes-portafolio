"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import type { TallaCatalogo } from "@/lib/catalogos/types";
import type { DisenoPortal } from "../api/portal.api";
import { SelectorDiseno } from "./SelectorDiseno";
import { GENEROS, type Grupo, type Prenda } from "./portalUtil";
import estilos from "./portalLista.module.css";

import { Select } from "@/components/ui/Select/Select";
interface CamposPrendaProps {
  token: string;
  grupo: Grupo;
  prenda?: Prenda;
  tallas: TallaCatalogo[];
  cortes: Array<{ value: string; label: string }>;
  disenos: DisenoPortal[];
  errorDisenos: boolean;
  actualizando: boolean;
  alVerMockup: (versionId: string) => void;
  alActualizarDisenos: () => void;
}

/** Campos de una prenda. Va dentro de un <form> del padre; el padre lee los valores con FormData. */
export function CamposPrenda({ token, grupo, prenda, tallas, cortes, disenos, errorDisenos, actualizando, alVerMockup, alActualizarDisenos }: CamposPrendaProps) {
  const [esArquero, setEsArquero] = useState(prenda?.esArquero ?? false);
  const [disenoId, setDisenoId] = useState(prenda?.disenoId ?? "");
  const productos = grupo.productosPermitidos ?? [];
  const mixto = Boolean(grupo.productosPermitidosIds?.length);
  const [productoId, setProductoId] = useState(prenda?.tipoProductoId ?? (mixto ? "" : grupo.tipoProductoId));

  const tallasDelProducto = tallas.filter((talla) => talla.tipoProductoId === productoId);
  const disenosDelProducto = disenos.filter((diseno) => diseno.tiposProductoIds.includes(productoId));
  const llevaShort = (productos.find((producto) => producto.id === productoId)?.cantidadShorts ?? 0) > 0;
  const compatibles = disenosDelProducto.filter((diseno) => diseno.tipoJugador === (esArquero ? "ARQUERO" : "JUGADOR"));
  const seleccionado = disenoId || ((!prenda || productoId !== prenda.tipoProductoId) && compatibles.length === 1 ? compatibles[0].id : "");
  const incompatible = !errorDisenos && Boolean(seleccionado && !compatibles.some((diseno) => diseno.id === seleccionado));
  const mostrarArquero = errorDisenos || esArquero || disenosDelProducto.some((diseno) => diseno.tipoJugador === "ARQUERO");

  function cambiarArquero(nuevo: boolean) {
    setEsArquero(nuevo);
    const opciones = disenosDelProducto.filter((diseno) => diseno.tipoJugador === (nuevo ? "ARQUERO" : "JUGADOR"));
    setDisenoId(opciones.length === 1 ? opciones[0].id : "");
  }

  // Explica por qué no hay nada que elegir, en lugar de dejar un selector vacío.
  const motivoSinDisenos =
    disenos.length === 0
      ? "Aún no hay diseños disponibles para este pedido."
      : disenosDelProducto.length === 0
        ? "Los diseños del pedido no están asignados a este producto."
        : `No hay diseños para ${esArquero ? "arquero" : "jugador"} en este grupo.`;

  return (
    <>
      <input type="hidden" name="esArquero" value={esArquero ? "1" : "0"} />
      <input type="hidden" name="disenoId" value={incompatible ? "" : seleccionado} />
      <input type="hidden" name="disenoIncompatible" value={incompatible ? "1" : "0"} />

      <div className={estilos.camposPrenda}>
        <div className={estilos.columnaCampos}>
          {mixto && <label className={estilos.campo}>
            <span>{prenda ? "Producto" : "Elige tu producto"}</span>
            <Select className={estilos.select} name="productoId" value={productoId} onChange={(valor) => {
              setProductoId(valor);
              setDisenoId("");
              setEsArquero(false);
            }}>
              <option value="">{productos.length ? "Selecciona un producto" : "Sin productos disponibles"}</option>
              {productos.map((producto) => <option key={producto.id} value={producto.id}>{producto.nombre}</option>)}
              {prenda && !productos.some((producto) => producto.id === productoId) && <option value={productoId}>Producto registrado</option>}
            </Select>
          </label>}
          <label className={estilos.campo}>
            <span>Talla</span>
            <Select key={productoId} className={estilos.select} name="tallaId" defaultValue={productoId === prenda?.tipoProductoId ? prenda.tallaId ?? "" : ""} disabled={tallasDelProducto.length === 0}>
              <option value="">{!productoId ? "Elige el producto primero" : tallasDelProducto.length === 0 ? "Sin tallas disponibles" : "Selecciona una talla"}</option>
              {tallasDelProducto.map((talla) => (
                <option key={talla.id} value={talla.id}>{talla.etiqueta}</option>
              ))}
            </Select>
            {productoId && tallasDelProducto.length === 0 && <small className={estilos.ayudaCampo}>Este producto aún no tiene tallas cargadas.</small>}
          </label>
          {llevaShort && <label className={estilos.campo}>
            <span>Talla de short</span>
            <Select key={productoId} className={estilos.select} name="tallaShortId" defaultValue={productoId === prenda?.tipoProductoId ? prenda.tallaShortId ?? "" : ""} disabled={!tallasDelProducto.length}>
              <option value="">Selecciona una talla</option>
              {tallasDelProducto.map((talla) => <option key={talla.id} value={talla.id}>{talla.etiqueta}</option>)}
            </Select>
          </label>}
          <label className={estilos.campo}>
            <span>Género</span>
            <Select className={estilos.select} name="genero" defaultValue={prenda?.genero ?? "SIN_ESPECIFICAR"}>
              {GENEROS.map((genero) => (
                <option key={genero.valor} value={genero.valor}>{genero.etiqueta}</option>
              ))}
            </Select>
          </label>
          <label className={estilos.campo}>
            <span>Nombre que irá en la prenda</span>
            <input name="nombreEnPrenda" type="text" defaultValue={prenda?.nombreEnPrenda ?? ""} autoComplete="off" />
          </label>
          <label className={estilos.campo}>
            <span>Número de la prenda</span>
            <input name="numero" type="text" inputMode="numeric" defaultValue={prenda?.numero ?? ""} autoComplete="off" />
          </label>
          {grupo.cortePorPrenda && (
            <label className={estilos.campo}>
              <span>Tipo de corte</span>
              <Select className={estilos.select} name="corteValorId" defaultValue={prenda?.corteValorId ?? ""}>
                <option value="">{cortes.length ? "Selecciona un corte" : "Sin cortes disponibles"}</option>
                {cortes.map((corte) => <option key={corte.value} value={corte.value}>{corte.label}</option>)}
              </Select>
            </label>
          )}
          {mostrarArquero && (
            <label className={`${estilos.check} ${estilos.anchoCompleto}`}>
              <input type="checkbox" checked={esArquero} disabled={errorDisenos} onChange={(evento) => cambiarArquero(evento.target.checked)} />
              <span>Es arquero</span>
            </label>
          )}
        </div>

        <div className={estilos.columnaDiseno}>
          <div className={estilos.encabezadoDiseno}>
            <span>Diseño</span>
            <button type="button" className={estilos.botonTexto} onClick={alActualizarDisenos} disabled={actualizando}>
              <RefreshCw size={14} className={actualizando ? estilos.girando : undefined} aria-hidden="true" /> {actualizando ? "Actualizando…" : "Actualizar"}
            </button>
          </div>

          {!productoId ? <p className={estilos.ayudaCampo}>Elige el producto para ver sus diseños.</p> : errorDisenos ? (
            <p role="alert" className={estilos.aviso}>
              No pudimos cargar los diseños. Pulsa «Actualizar» para intentarlo de nuevo.
              {prenda?.disenoNombre && ` Diseño actual: ${prenda.disenoNombre}.`}
            </p>
          ) : compatibles.length === 0 ? (
            <div className={estilos.sinDisenos}>
              <p>{motivoSinDisenos}</p>
              <small>Si ya se aprobó el diseño, se mostrará aquí en cuanto esté disponible.</small>
            </div>
          ) : (
            <SelectorDiseno token={token} opciones={compatibles} valor={incompatible ? "" : seleccionado} alCambiar={setDisenoId} alVer={alVerMockup} />
          )}
          {incompatible && <small className={estilos.errorCampo}>El diseño guardado ya no es compatible con el producto o la condición de arquero. Elige otro.</small>}
        </div>
      </div>
    </>
  );
}
