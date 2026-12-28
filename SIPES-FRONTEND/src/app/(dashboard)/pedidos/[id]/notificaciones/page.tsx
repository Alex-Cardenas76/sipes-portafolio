import { BellRing } from "lucide-react";
import Link from "next/link";
import { getNotificaciones } from "@/features/notificaciones/api/notificaciones.api";
import { NotificacionesView } from "@/features/notificaciones/components/NotificacionesView";
import styles from "@/features/notificaciones/components/notificaciones.module.css";
import { loadData } from "@/lib/api/loadData";

export const dynamic = "force-dynamic";

export default async function NotificacionesPedidoPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ noLeidas?: string }>;
}) {
  const [{ id }, { noLeidas }] = await Promise.all([params, searchParams]);
  const soloNoLeidas = noLeidas === "true";
  const avisos = await loadData(() => getNotificaciones(soloNoLeidas, id));

  return (
    <main>
      <header className={styles.cabeceraPagina}>
        <span className={styles.cabeceraIcono}><BellRing size={25} aria-hidden="true" /></span>
        <div>
          <h1>Notificaciones del pedido</h1>
          <Link href="/notificaciones">Ver bandeja general</Link>
        </div>
      </header>
      <NotificacionesView
        pedidoId={id}
        notificaciones={avisos.data ?? []}
        soloNoLeidas={soloNoLeidas}
        error={avisos.error}
      />
    </main>
  );
}
