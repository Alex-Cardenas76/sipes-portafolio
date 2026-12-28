import Link from "next/link";
import { notFound } from "next/navigation";
import { loadData } from "@/lib/api/loadData";
import { getNesting } from "@/features/nesting/api/nestings.api";
import { getUserFromToken } from "@/lib/auth/session";
import { NestingDetalleForm } from "@/features/nesting/components/NestingDetalleForm";
import { PreviewNesting } from "@/features/nesting/components/PreviewNesting";
import styles from "@/features/nesting/components/nesting.module.css";

export default async function DetalleNesting({ params }: { params: Promise<{ nestingId: string }> }) {
  const { nestingId } = await params;
  const [resultado, usuario] = await Promise.all([loadData(() => getNesting(nestingId)), getUserFromToken()]);
  if (!resultado.data && !resultado.error) notFound();
  const n = resultado.data;

  return (
    <main>
      <Link className={styles.volver} href="/taller/nestings">
        ← Distribuciones de impresión
      </Link>
      {resultado.error && (
        <p className={styles.error} role="alert">
          {resultado.error}
        </p>
      )}
      {n && (
        <>
          <header className="pageHeader">
            <div>
              <h1>{n.codigo}</h1>
              <p>{n.telaEtiqueta}</p>
            </div>
          </header>

          <section className={styles.resumen}>
            <div className={styles.resumenItem}>
              <span className={styles.resumenEtiqueta}>Tela</span>
              <span className={styles.resumenValor}>{n.telaEtiqueta}</span>
            </div>
            <div className={styles.resumenItem}>
              <span className={styles.resumenEtiqueta}>Ancho de impresión</span>
              <span className={styles.resumenValor}>{n.anchoImpresionCm} cm</span>
            </div>
            <div className={styles.resumenItem}>
              <span className={styles.resumenEtiqueta}>Largo total</span>
              <span className={styles.resumenValor}>{n.largoTotalCm} cm</span>
            </div>
            <div className={styles.resumenItem}>
              <span className={styles.resumenEtiqueta}>Partes</span>
              <span className={styles.resumenValor}>{n.partes.length}</span>
            </div>
          </section>

          <PreviewNesting nestingId={n.id} disponible={n.tienePreview} />
          <NestingDetalleForm nesting={n} rol={usuario?.rol} />

          <section className={styles.panel}>
            <h2 className={styles.panelTitulo}>Consumo por pedido</h2>
            {n.consumoPorPedido.length === 0 ? (
              <p className={styles.vacio}>Todavía no hay partes asignadas a pedidos.</p>
            ) : (
              <table className={styles.tablaConsumo}>
                <thead>
                  <tr>
                    <th>Pedido</th>
                    <th>Partes</th>
                    <th>Largo proporcional</th>
                  </tr>
                </thead>
                <tbody>
                  {n.consumoPorPedido.map((c) => (
                    <tr key={c.pedidoId}>
                      <td>{c.pedidoCodigo}</td>
                      <td>{c.partes}</td>
                      <td>{c.largoProporcionalCm} cm</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </main>
  );
}
