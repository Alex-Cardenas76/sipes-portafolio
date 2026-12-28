import Link from "next/link";
import { Layers, Plus } from "lucide-react";
import { getUserFromToken } from "@/lib/auth/session";
import { puede } from "@/lib/auth/permisos";
import { loadData } from "@/lib/api/loadData";
import { getNestings } from "@/features/nesting/api/nestings.api";
import { EmptyState } from "@/components/ui/EmptyState/EmptyState";
import styles from "@/features/nesting/components/nesting.module.css";

export default async function PaginaNestings({ searchParams }: { searchParams: Promise<{ pedidoId?: string; telaId?: string }> }) {
  const filtros = await searchParams;
  const [resultado, usuario] = await Promise.all([loadData(() => getNestings(filtros.pedidoId, filtros.telaId)), getUserFromToken()]);
  const nestings = resultado.data ?? [];

  return (
    <main>
      <header className="pageHeader">
        <div>
          <h1>Distribuciones de impresión</h1>
          <p>Nestings registrados para impresión.</p>
        </div>
        {puede(usuario?.rol, "nesting.escribir") && (
          <Link className="primaryButton" href="/taller/nestings/nuevo">
            <Plus size={16} aria-hidden="true" /> Crear nesting
          </Link>
        )}
      </header>

      <form className={styles.filtros}>
        <div className={styles.campo}>
          <label htmlFor="filtro-pedido">ID de pedido</label>
          <input id="filtro-pedido" name="pedidoId" defaultValue={filtros.pedidoId} placeholder="ID de pedido" />
        </div>
        <div className={styles.campo}>
          <label htmlFor="filtro-tela">ID de tela</label>
          <input id="filtro-tela" name="telaId" defaultValue={filtros.telaId} placeholder="ID de tela" />
        </div>
        <div className={styles.acciones}>
          <button type="submit" className={styles.botonFiltrar}>
            Filtrar
          </button>
          <Link className={styles.botonLimpiar} href="/taller/nestings">
            Limpiar
          </Link>
        </div>
      </form>

      {resultado.error && (
        <p className={styles.error} role="alert">
          {resultado.error}
        </p>
      )}

      {nestings.length === 0 && !resultado.error ? (
        <EmptyState icon={Layers} title="Sin nestings registrados" description="No hay distribuciones de impresión que coincidan con los filtros." />
      ) : (
        <ul className={styles.rejilla}>
          {nestings.map((n) => (
            <li key={n.id}>
              <Link className={styles.tarjeta} href={`/taller/nestings/${n.id}`}>
                <span className={styles.codigo}>{n.codigo}</span>
                <span className={styles.tela}>{n.telaEtiqueta}</span>
                <span className={styles.datos}>
                  <span className={styles.dato}>{n.partes.length} partes</span>
                  <span className={styles.dato}>{n.largoTotalCm} cm</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
