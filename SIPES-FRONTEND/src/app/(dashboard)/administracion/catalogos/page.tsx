import Link from "next/link";
import { redirect } from "next/navigation";
import { loadData } from "@/lib/api/loadData";
import { getUserFromToken } from "@/lib/auth/session";
import {
  getAtributos,
  getTallas,
  getTiposProducto,
  getUbicaciones,
} from "@/lib/catalogos/api";
import { CatalogosAdmin } from "@/features/catalogos/components/CatalogosAdmin";
import estilos from "@/features/catalogos/components/catalogosAdmin.module.css";

export default async function PaginaCatalogosAdministracion({
  searchParams,
}: {
  searchParams: Promise<{ inactivos?: string }>;
}) {
  const incluirInactivos = (await searchParams).inactivos === "1";
  const [usuario, tipos, tallas, atributos, ubicaciones] = await Promise.all([
    getUserFromToken(),
    loadData(() => getTiposProducto({ incluirInactivos })),
    loadData(() => getTallas(undefined, { incluirInactivos })),
    loadData(() => getAtributos({ incluirInactivos })),
    loadData(() => getUbicaciones({ incluirInactivos })),
  ]);
  if (usuario?.rol !== "ADMINISTRADOR") redirect("/pedidos");
  const error = [tipos.error, tallas.error, atributos.error, ubicaciones.error]
    .filter(Boolean)
    .join(" · ");
  return (
    <main>
      <header className="pageHeader">
        <div>
          <h1>Administración de catálogos</h1>
          <p>Productos, tallas, atributos y ubicaciones.</p>
        </div>
        <Link
          className={estilos.interruptorVista}
          href={
            incluirInactivos
              ? "/administracion/catalogos"
              : "/administracion/catalogos?inactivos=1"
          }
          role="switch"
          aria-checked={incluirInactivos}
        >
          <span className={estilos.interruptor} aria-hidden="true" data-activo={incluirInactivos} />
          Mostrar desactivados
        </Link>
      </header>
      {error && (
        <p role="alert" className={estilos.error} style={{ marginBottom: 16 }}>
          {error}
        </p>
      )}
      <CatalogosAdmin
        productos={tipos.data ?? []}
        tallas={tallas.data ?? []}
        atributos={atributos.data ?? []}
        ubicaciones={ubicaciones.data ?? []}
      />
    </main>
  );
}
