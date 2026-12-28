import type { RegistroCambio } from "../types/historial";
import styles from "./registros.module.css";

const ZONA = "America/Lima";

const claveDia = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: ZONA });

const tituloDia = (iso: string) => {
  const texto = new Date(iso).toLocaleDateString("es-PE", {
    timeZone: ZONA,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

const hora = (iso: string) => new Date(iso).toLocaleTimeString("es-PE", { timeZone: ZONA, hour: "2-digit", minute: "2-digit" });

const ORIGENES: Record<string, { etiqueta: string; clase: string }> = {
  USUARIO: { etiqueta: "Usuario", clase: styles.origenUsuario },
  CLIENTE_ENLACE: { etiqueta: "Cliente por enlace", clase: styles.origenCliente },
  SISTEMA: { etiqueta: "Sistema", clase: styles.origenSistema },
};

function esVacio(valor: unknown) {
  return valor === null || valor === undefined || valor === "";
}

function resumenObjeto(valor: object) {
  const claves = Object.keys(valor);
  if (Array.isArray(valor)) return `Lista de ${valor.length} elementos`;
  return `{ ${claves.slice(0, 3).join(", ")}${claves.length > 3 ? ", …" : ""} }`;
}

/** Un valor simple se muestra tal cual; un objeto largo queda plegado para que no ensanche la pantalla. */
function Valor({ valor }: { valor: unknown }) {
  if (esVacio(valor)) return <span className={styles.valorVacio}>Vacío</span>;
  if (typeof valor === "object") {
    return (
      <details className={styles.valorObjeto}>
        <summary>{resumenObjeto(valor as object)}</summary>
        <pre>{JSON.stringify(valor, null, 2)}</pre>
      </details>
    );
  }
  return <span className={styles.valorSimple}>{String(valor)}</span>;
}

function TarjetaRegistro({ registro }: { registro: RegistroCambio }) {
  const origen = ORIGENES[registro.origen] ?? { etiqueta: registro.origen, clase: styles.origenSistema };
  return (
    <article className={styles.tarjeta}>
      <div className={styles.tarjetaCabecera}>
        <h3>
          {registro.entidad}
          {registro.campo ? <span className={styles.campo}> · {registro.campo}</span> : null}
        </h3>
        <time dateTime={registro.creadoEn}>{hora(registro.creadoEn)}</time>
      </div>
      <p className={styles.autor}>
        <span>{registro.autorNombre ?? "Sistema"}</span>
        <span className={`${styles.origen} ${origen.clase}`}>{origen.etiqueta}</span>
      </p>
      {registro.motivo && <p className={styles.motivo}>Motivo: {registro.motivo}</p>}
      <div className={styles.cambio}>
        <div>
          <span className={styles.rotulo}>Antes</span>
          <Valor valor={registro.valorAnterior} />
        </div>
        <span className={styles.flecha} aria-hidden="true">
          →
        </span>
        <div>
          <span className={styles.rotulo}>Después</span>
          <Valor valor={registro.valorNuevo} />
        </div>
      </div>
    </article>
  );
}

/** Registros de cambios agrupados por dia, en el orden en que llegan del servidor. */
export function RegistrosPorDia({ registros, mensajeVacio }: { registros: RegistroCambio[]; mensajeVacio: string }) {
  if (registros.length === 0) return <div className={styles.vacio}>{mensajeVacio}</div>;

  const dias = new Map<string, { titulo: string; items: RegistroCambio[] }>();
  for (const registro of registros) {
    const clave = claveDia(registro.creadoEn);
    const dia = dias.get(clave) ?? { titulo: tituloDia(registro.creadoEn), items: [] };
    dia.items.push(registro);
    dias.set(clave, dia);
  }

  return (
    <div className={styles.dias}>
      {[...dias.entries()].map(([clave, dia]) => (
        <section key={clave} className={styles.dia}>
          <h2 className={styles.diaTitulo}>
            {dia.titulo}
            <span className={styles.diaConteo}>{dia.items.length === 1 ? "1 cambio" : `${dia.items.length} cambios`}</span>
          </h2>
          <div className={styles.tarjetas}>
            {dia.items.map((registro) => (
              <TarjetaRegistro key={registro.id} registro={registro} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
