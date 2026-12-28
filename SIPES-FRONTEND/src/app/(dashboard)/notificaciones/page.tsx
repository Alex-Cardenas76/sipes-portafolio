import { BellRing } from "lucide-react";
import styles from "@/features/notificaciones/components/notificaciones.module.css";
import { getNotificaciones, getPreparacionesDisponibles } from "@/features/notificaciones/api/notificaciones.api";
import { NotificacionesView } from "@/features/notificaciones/components/NotificacionesView";
import { ColaGeneral } from "@/features/notificaciones/components/ColaGeneral";
import { getUserFromToken } from "@/lib/auth/session";
import { loadData } from "@/lib/api/loadData";

export const dynamic = "force-dynamic";

interface NotificacionesPageProps {
  searchParams: Promise<{ noLeidas?: string }>;
}

export default async function NotificacionesPage({ searchParams }: NotificacionesPageProps) {
  const { noLeidas } = await searchParams;
  const soloNoLeidas = noLeidas === "true";
  const usuario = await getUserFromToken();
  const [avisos, cola] = await Promise.all([
    loadData(() => getNotificaciones(soloNoLeidas)),
    usuario?.rol === "DISENO" ? loadData(() => getPreparacionesDisponibles()) : Promise.resolve(null),
  ]);

  return (
    <main>
      <header className={styles.cabeceraPagina}><span className={styles.cabeceraIcono}><BellRing size={25} aria-hidden="true" /></span><div><h1>Notificaciones</h1><p>Consulta las novedades y el trabajo pendiente.</p></div></header>
      {cola && <ColaGeneral preparaciones={cola.data ?? []} error={cola.error} />}
      <NotificacionesView notificaciones={avisos.data ?? []} soloNoLeidas={soloNoLeidas} error={avisos.error} />
    </main>
  );
}