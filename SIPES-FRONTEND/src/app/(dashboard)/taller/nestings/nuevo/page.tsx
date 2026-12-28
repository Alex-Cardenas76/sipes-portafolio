import Link from "next/link";
import { redirect } from "next/navigation";
import { getUserFromToken } from "@/lib/auth/session";
import { puede } from "@/lib/auth/permisos";
import { getAtributos } from "@/lib/catalogos/api";
import { NestingNuevoForm } from "@/features/nesting/components/NestingNuevoForm";
import styles from "@/features/nesting/components/nesting.module.css";

export default async function NuevoNesting() {
  const [usuario, atributos] = await Promise.all([getUserFromToken(), getAtributos()]);
  if (!puede(usuario?.rol, "nesting.escribir")) redirect("/taller/nestings");
  const telas = atributos.find((a) => a.codigo === "TELA")?.valores ?? [];

  return (
    <main>
      <Link className={styles.volver} href="/taller/nestings">
        ← Distribuciones de impresión
      </Link>
      <header className="pageHeader">
        <div>
          <h1>Nuevo nesting</h1>
          <p>Registra una distribución de impresión. Después podrás agregarle las partes aprobadas.</p>
        </div>
      </header>
      <NestingNuevoForm telas={telas} />
    </main>
  );
}
