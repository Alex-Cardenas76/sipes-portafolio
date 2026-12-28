"use client";

import { useState } from "react";
import { Layers, MapPin, Ruler, Shirt } from "lucide-react";
import type {
  AtributoCatalogo,
  TallaCatalogo,
  TipoProductoCatalogo,
  UbicacionPersonalizacionCatalogo,
} from "@/lib/catalogos/types";
import { CatalogoAtributos } from "./CatalogoAtributos";
import { CatalogoProductos } from "./CatalogoProductos";
import { CatalogoTallas } from "./CatalogoTallas";
import { CatalogoUbicaciones } from "./CatalogoUbicaciones";
import styles from "./catalogosAdmin.module.css";

type Pestana = "PRODUCTOS" | "TALLAS" | "ATRIBUTOS" | "UBICACIONES";

export function CatalogosAdmin({
  productos,
  tallas,
  atributos,
  ubicaciones,
}: {
  productos: TipoProductoCatalogo[];
  tallas: TallaCatalogo[];
  atributos: AtributoCatalogo[];
  ubicaciones: UbicacionPersonalizacionCatalogo[];
}) {
  const [activa, setActiva] = useState<Pestana>("PRODUCTOS");

  const pestanas: Array<{ id: Pestana; etiqueta: string; icono: typeof Shirt; total: number }> = [
    { id: "PRODUCTOS", etiqueta: "Productos", icono: Shirt, total: productos.length },
    { id: "TALLAS", etiqueta: "Tallas", icono: Ruler, total: tallas.length },
    { id: "ATRIBUTOS", etiqueta: "Atributos", icono: Layers, total: atributos.length },
    { id: "UBICACIONES", etiqueta: "Ubicaciones", icono: MapPin, total: ubicaciones.length },
  ];

  return (
    <div className={styles.contenedor}>
      <nav className={styles.tabs} role="tablist" aria-label="Secciones del catálogo">
        {pestanas.map(({ id, etiqueta, icono: Icono, total }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activa === id}
            className={`${styles.tab} ${activa === id ? styles.tabActiva : ""}`}
            onClick={() => setActiva(id)}
          >
            <Icono size={16} aria-hidden="true" />
            {etiqueta}
            <span className={styles.contador}>{total}</span>
          </button>
        ))}
      </nav>

      {activa === "PRODUCTOS" && <CatalogoProductos productos={productos} />}
      {activa === "TALLAS" && <CatalogoTallas productos={productos} tallas={tallas} />}
      {activa === "ATRIBUTOS" && <CatalogoAtributos atributos={atributos} />}
      {activa === "UBICACIONES" && <CatalogoUbicaciones productos={productos} ubicaciones={ubicaciones} />}
    </div>
  );
}
