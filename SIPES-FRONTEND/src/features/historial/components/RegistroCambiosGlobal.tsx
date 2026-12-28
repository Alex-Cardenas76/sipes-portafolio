"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Search } from "lucide-react";
import { Select } from "@/components/ui/Select/Select";
import type { RegistroCambio } from "../types/historial";
import { RegistrosPorDia } from "./RegistrosPorDia";
import styles from "./registros.module.css";

interface FiltrosRegistroIniciales {
  pedidoId?: string;
  entidad?: string;
  entidadId?: string;
  autorUsuarioId?: string;
  campo?: string;
  origen?: string;
  limit?: string;
}

/** Pantalla del registro de cambios: filtros arriba y los cambios agrupados por dia. */
export function RegistroCambiosGlobal({
  registros,
  error,
  filtrosIniciales = {},
}: {
  registros: RegistroCambio[];
  error?: string | null;
  filtrosIniciales?: FiltrosRegistroIniciales;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [busqueda, setBusqueda] = useState("");
  const [origen, setOrigen] = useState(filtrosIniciales.origen ?? "");
  const [pedidoId, setPedidoId] = useState(filtrosIniciales.pedidoId ?? "");
  const [entidad, setEntidad] = useState(filtrosIniciales.entidad ?? "");
  const [entidadId, setEntidadId] = useState(filtrosIniciales.entidadId ?? "");
  const [autorUsuarioId, setAutorUsuarioId] = useState(filtrosIniciales.autorUsuarioId ?? "");
  const [campo, setCampo] = useState(filtrosIniciales.campo ?? "");
  const [limit, setLimit] = useState(filtrosIniciales.limit ?? "1000");

  const avanzadosActivos = [pedidoId, entidad, entidadId, autorUsuarioId, campo].filter((valor) => valor.trim()).length;
  const [masFiltros, setMasFiltros] = useState(avanzadosActivos > 0);

  const visibles = registros.filter((registro) => {
    const texto = `${registro.entidad} ${registro.campo ?? ""} ${registro.autorNombre ?? ""}`.toLowerCase();
    return (!busqueda || texto.includes(busqueda.toLowerCase())) && (!origen || registro.origen === origen);
  });

  function aplicarFiltros(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams(searchParams.toString());
    const filtros: Record<string, string> = { pedidoId, entidad, entidadId, autorUsuarioId, campo, origen, limit };
    for (const [nombre, valor] of Object.entries(filtros)) {
      if (valor.trim()) params.set(nombre, valor.trim());
      else params.delete(nombre);
    }
    router.push(`${pathname}?${params.toString()}`);
  }

  function limpiar() {
    setBusqueda("");
    setOrigen("");
    setPedidoId("");
    setEntidad("");
    setEntidadId("");
    setAutorUsuarioId("");
    setCampo("");
    setLimit("1000");
    router.push(pathname);
  }

  return (
    <main className={styles.pagina}>
      <header className="pageHeader">
        <div>
          <h1>Registro de cambios</h1>
          <p>Historial inmutable de cambios registrados en los pedidos.</p>
        </div>
      </header>

      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}

      <form className={styles.filtros} onSubmit={aplicarFiltros}>
        <div className={styles.filtrosPrincipales}>
          <div className={`${styles.campoFiltro} ${styles.campoBusqueda}`}>
            <label htmlFor="rc-buscar">Buscar</label>
            <div className={styles.entradaIcono}>
              <Search size={15} aria-hidden="true" />
              <input
                id="rc-buscar"
                value={busqueda}
                onChange={(event) => setBusqueda(event.target.value)}
                placeholder="Entidad, campo o autor"
              />
            </div>
          </div>
          <div className={styles.campoFiltro}>
            <label htmlFor="rc-origen">Origen</label>
            <Select id="rc-origen" value={origen} onChange={setOrigen}>
              <option value="">Todos</option>
              <option value="USUARIO">Usuario</option>
              <option value="CLIENTE_ENLACE">Cliente</option>
              <option value="SISTEMA">Sistema</option>
            </Select>
          </div>
          <button type="button" className={styles.botonMas} aria-expanded={masFiltros} onClick={() => setMasFiltros((abierto) => !abierto)}>
            Más filtros
            {avanzadosActivos > 0 && <span className={styles.conteoFiltros}>{avanzadosActivos}</span>}
            <ChevronDown size={15} aria-hidden="true" className={masFiltros ? styles.flechaAbierta : undefined} />
          </button>
          <div className={styles.accionesFiltro}>
            <button type="submit" className={styles.botonAplicar}>
              Aplicar filtros
            </button>
            <button type="button" className={styles.botonLimpiar} onClick={limpiar}>
              Limpiar
            </button>
          </div>
        </div>

        {masFiltros && (
          <div className={styles.filtrosAvanzados}>
            <div className={styles.campoFiltro}>
              <label htmlFor="rc-pedido">Pedido</label>
              <input id="rc-pedido" value={pedidoId} onChange={(event) => setPedidoId(event.target.value)} />
            </div>
            <div className={styles.campoFiltro}>
              <label htmlFor="rc-entidad">Entidad</label>
              <input id="rc-entidad" value={entidad} onChange={(event) => setEntidad(event.target.value)} />
            </div>
            <div className={styles.campoFiltro}>
              <label htmlFor="rc-entidad-id">ID de entidad</label>
              <input id="rc-entidad-id" value={entidadId} onChange={(event) => setEntidadId(event.target.value)} />
            </div>
            <div className={styles.campoFiltro}>
              <label htmlFor="rc-autor">Autor</label>
              <input id="rc-autor" value={autorUsuarioId} onChange={(event) => setAutorUsuarioId(event.target.value)} />
            </div>
            <div className={styles.campoFiltro}>
              <label htmlFor="rc-campo">Campo</label>
              <input id="rc-campo" value={campo} onChange={(event) => setCampo(event.target.value)} />
            </div>
            <div className={styles.campoFiltro}>
              <label htmlFor="rc-limite">Límite</label>
              <input id="rc-limite" type="number" min="1" max="1000" value={limit} onChange={(event) => setLimit(event.target.value)} />
            </div>
          </div>
        )}
      </form>

      <RegistrosPorDia registros={visibles} mensajeVacio="No hay registros de cambios que coincidan con los filtros." />
    </main>
  );
}
