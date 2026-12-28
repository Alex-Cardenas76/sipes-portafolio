"use client";

import { useRef, useState, useTransition } from "react";
import { AlertCircle, CheckCircle, Download, Upload, X } from "lucide-react";
import { actionCargaMasiva } from "../actions/lista-prendas.actions";
import type {
  CargaMasivaFilaDto,
  DisenoRespuesta,
  GrupoRespuesta,
} from "../api/lista-prendas.api";
import { useSesionExpirada } from "../hooks/useSesionExpirada";
import styles from "./lista-prendas.module.css";

import { Select } from "@/components/ui/Select/Select";
import type { TipoProductoCatalogo } from "@/lib/catalogos/types";
interface ModalCargaMasivaProps {
  isOpen: boolean;
  onClose: () => void;
  pedidoId: string;
  grupos: GrupoRespuesta[];
  grupoSeleccionadoId?: string | null;
  disenos: DisenoRespuesta[];
  tiposProducto: TipoProductoCatalogo[];
  cortes: Array<{ value: string; label: string }>;
  onImportado?: () => void;
}

const PLANTILLA_CSV = `nombre,apodo,numero,talla,tallaShort,genero,tipoPrenda,esArquero,observaciones
CARLOS MENDOZA,C. MENDOZA,10,M,,VARON,VENTA,NO,
LORENA RAMOS,L. RAMOS,7,S,,DAMA,VENTA,NO,
DIEGO TORRES,D. TORRES,1,L,,VARON,VENTA,SI,Arquero suplente
MUESTRA TALLA,MUESTRA,,M,,VARON,CAMISETA MUESTRA,NO,
OBSEQUIO ENTRENADOR,PROFE,,XL,,VARON,CAMISETA OBSEQUIO,NO,`;

function mapearGenero(val: string): "HOMBRE" | "MUJER" | "NINO" | "NINA" | "SIN_ESPECIFICAR" | undefined {
  const norm = val.trim().toUpperCase();
  if (norm === "VARÓN" || norm === "VARON" || norm === "HOMBRE") return "HOMBRE";
  if (norm === "DAMA" || norm === "MUJER") return "MUJER";
  if (norm === "NIÑO" || norm === "NINO") return "NINO";
  if (norm === "NIÑA" || norm === "NINA") return "NINA";
  if (norm === "POR CONFIRMAR" || norm === "SIN_ESPECIFICAR") return "SIN_ESPECIFICAR";
  return undefined;
}

function mapearTipoPrenda(val: string): "VENTA" | "OBSEQUIO" | "MUESTRA" | undefined {
  const norm = val.trim().toUpperCase();
  if (norm.includes("OBSEQUIO")) return "OBSEQUIO";
  if (norm.includes("MUESTRA")) return "MUESTRA";
  if (norm === "VENTA") return "VENTA";
  return undefined;
}

function mapearArquero(val: string, tipoPrendaVal?: string): boolean | undefined {
  const norm = val.trim().toUpperCase();
  if (norm === "SI" || norm === "SÍ" || norm === "TRUE" || norm === "1" || norm.includes("ARQUERO")) {
    return true;
  }
  if (tipoPrendaVal && tipoPrendaVal.toUpperCase().includes("ARQUERO")) {
    return true;
  }
  if (norm === "NO" || norm === "FALSE" || norm === "0") {
    return false;
  }
  return undefined;
}

type FilaImportada = CargaMasivaFilaDto & { producto?: string };

function normalizarProducto(valor: string) {
  return valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
}

function normalizarFila(obj: Record<string, string>): FilaImportada | null {
  const nombre = obj.nombre?.trim();
  if (!nombre) return null;

  const apodo = obj.apodo?.trim() || obj.nombreenprenda?.trim() || undefined;
  const numero = obj.numero?.trim() || undefined;
  const talla = obj.talla?.trim().toUpperCase() || undefined;
  const tallaShort = obj.tallashort?.trim().toUpperCase() || obj.talla_short?.trim().toUpperCase() || undefined;
  const rawGenero = obj.genero || "";
  const rawTipo = obj.tipoprenda || obj.tipo_prenda || "";
  const rawArquero = obj.esarquero || obj.es_arquero || "";
  const observaciones = obj.observaciones?.trim() || undefined;
  const disenoId = obj.disenoid?.trim() || undefined;

  return {
    nombre,
    producto: (obj.producto || obj["tipo de producto"] || obj.tipo_producto)?.trim() || undefined,
    apodo,
    numero,
    talla,
    tallaShort,
    genero: mapearGenero(rawGenero),
    tipoPrenda: mapearTipoPrenda(rawTipo) ?? "VENTA",
    esArquero: mapearArquero(rawArquero, rawTipo) ?? false,
    disenoId,
    observaciones,
    corte: (obj["tipo de corte"] || obj.tipodecorte || obj.tipo_de_corte || obj.corte)?.trim() || undefined,
  };
}

export function ModalCargaMasiva({
  isOpen,
  onClose,
  pedidoId,
  grupos,
  grupoSeleccionadoId,
  disenos,
  tiposProducto,
  cortes,
  onImportado,
}: ModalCargaMasivaProps) {
  const [grupoId, setGrupoId] = useState(grupoSeleccionadoId ?? grupos[0]?.id ?? "");
  const [disenoPorDefectoId, setDisenoPorDefectoId] = useState(disenos[0]?.id ?? "");
  const [filas, setFilas] = useState<FilaImportada[]>([]);
  const [archivoNombre, setArchivoNombre] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [resultadoExitoso, setResultadoExitoso] = useState<number | null>(null);
  const [isPending, startTransition] = useTransition();
  const redirigirSiSesionExpirada = useSesionExpirada();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const grupo = grupos.find((item) => item.id === grupoId);
  const mixto = Boolean(grupo?.productosPermitidosIds?.length);
  const productos = tiposProducto.filter((producto) => producto.activo && grupo?.productosPermitidosIds?.includes(producto.id));
  const cortePorPrenda = grupo?.corteValorId === null;
  const archivoIndicaProducto = mixto || filas.some((fila) => fila.producto);

  if (!isOpen) return null;

  async function procesarArchivo(file: File) {
    setParseError(null);
    setResultadoExitoso(null);
    setArchivoNombre(file.name);
    setFilas([]);

    if (file.size > 20 * 1024 * 1024) {
      setParseError("El archivo no debe exceder 20 MB.");
      return;
    }

    const esExcel = /\.(xlsx|xls)$/i.test(file.name);
    try {
      if (esExcel) {
        const XLSX = await import("xlsx");
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: "array" });
        const primerSheet = workbook.Sheets[workbook.SheetNames[0]];
        const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(primerSheet, { defval: "" });

        const parseadas: FilaImportada[] = [];
        for (const fila of rawJson) {
          const normalizada: Record<string, string> = {};
          for (const [k, v] of Object.entries(fila)) {
            normalizada[k.trim().toLowerCase()] = String(v ?? "").trim();
          }
          const f = normalizarFila(normalizada);
          if (f) parseadas.push(f);
        }

        if (parseadas.length === 0) {
          setParseError("No se encontraron filas con el campo 'nombre' en el archivo.");
        } else {
          setFilas(parseadas);
        }
      } else {
        const texto = await file.text();
        const lineas = texto.trim().split(/\r?\n/);
        if (lineas.length < 2) {
          setParseError("El archivo CSV debe tener encabezados y al menos una fila de datos.");
          return;
        }

        const headers = lineas[0].split(",").map((h) => h.trim().toLowerCase());
        const parseadas: FilaImportada[] = [];

        for (let i = 1; i < lineas.length; i++) {
          const vals = lineas[i].split(",").map((v) => v.trim());
          if (vals.length < 1 || !vals[0]) continue;
          const obj: Record<string, string> = {};
          headers.forEach((h, idx) => {
            obj[h] = vals[idx] ?? "";
          });
          const f = normalizarFila(obj);
          if (f) parseadas.push(f);
        }

        if (parseadas.length === 0) {
          setParseError("No se encontraron filas válidas en el archivo CSV.");
        } else {
          setFilas(parseadas);
        }
      }
    } catch {
      setParseError("No se pudo leer el archivo. Comprueba que el formato sea correcto.");
    }
  }

  function handleEnviar() {
    if (!grupo || filas.length === 0) return;
    setParseError(null);

    if (cortePorPrenda && filas.some((fila) => !fila.corte)) {
      setParseError("La columna «Tipo de corte» es obligatoria en cada fila para este grupo.");
      return;
    }

    const invalidas = filas.findIndex(({ producto }) => {
      if (!producto) return mixto;
      const valor = normalizarProducto(producto);
      return (mixto ? productos : [grupo.tipoProducto]).filter((item) =>
        [item.codigo, item.nombre].some((etiqueta) => normalizarProducto(etiqueta) === valor),
      ).length !== 1;
    });
    if (invalidas !== -1) {
      setParseError(`Fila ${invalidas + 1} (${filas[invalidas].nombre}): indica un nombre o código de producto permitido.`);
      return;
    }

    startTransition(async () => {
      const res = await actionCargaMasiva(pedidoId, grupoId, {
        filas: filas.map((fila) => {
          return {
            ...fila,
            producto: mixto ? fila.producto : undefined,
            corte: cortePorPrenda ? fila.corte : undefined,
            disenoId: fila.disenoId || (!mixto && disenoPorDefectoId) || undefined,
          };
        }),
      });

      if (redirigirSiSesionExpirada(res)) return;

      if (res.ok && res.data) {
        setResultadoExitoso(res.data.creados.length);
        setFilas([]);
        onImportado?.();
      } else {
        setParseError(
          res.error ?? "Ocurrió un error al procesar la carga masiva en el servidor.",
        );
      }
    });
  }

  function descargarPlantilla() {
    const [encabezado, ...ejemplosFijos] = PLANTILLA_CSV.split(/\r?\n/);
    const ejemplos = mixto
      ? productos.map((producto, indice) => `PERSONA ${indice + 1},,${indice + 1},M,${producto.componentes.shorts > 0 ? "M" : ""},POR CONFIRMAR,VENTA,NO,,${producto.codigo}`)
      : ejemplosFijos;
    const filasPlantilla = [mixto ? encabezado + ",Producto" : encabezado, ...ejemplos];
    const plantilla = filasPlantilla.map((fila, indice) =>
      cortePorPrenda ? fila + "," + (indice === 0 ? "Tipo de corte" : (cortes[0]?.label ?? "").replace(/,/g, "")) : fila,
    ).join("\r\n");
    const blob = new Blob([plantilla], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "plantilla_carga_prendas.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className={styles.modalOverlay}>
      <div
        className={`${styles.modalContent} ${styles.modalLarge}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.modalHeader}>
          <div>
            <h2 className={styles.modalTitle}>Carga masiva de prendas</h2>
            <span className={styles.subtitle}>
              Sube participantes y prendas desde un archivo Excel (.xlsx, .xls) o CSV
            </span>
          </div>
          <button
            type="button"
            className={styles.btnIcon}
            onClick={onClose}
            aria-label="Cerrar modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className={styles.modalBody}>
          {parseError && (
            <div className={styles.alertCard}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <div>
                <strong>Error en la carga:</strong>
                <p style={{ margin: "0.25rem 0 0 0" }}>{parseError}</p>
                <small>
                  La carga es atómica: si una fila falla, no se guarda ninguna para evitar duplicados.
                </small>
              </div>
            </div>
          )}

          {resultadoExitoso !== null && (
            <div
              className={styles.banner}
              style={{
                backgroundColor: "#ecfdf5",
                borderColor: "#a7f3d0",
                color: "#065f46",
              }}
            >
              <div className={styles.bannerContent}>
                <CheckCircle size={20} />
                <span>
                  ¡Carga exitosa! Se registraron correctamente{" "}
                  <strong>{resultadoExitoso} prendas</strong>.
                </span>
              </div>
            </div>
          )}

          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="grupo-destino">
                Grupo de destino *
              </label>
              <Select
                id="grupo-destino"
                className={styles.select}
                value={grupoId}
                onChange={(valor) => setGrupoId(valor)}
              >
                {grupos.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nombre} ({g.productosPermitidosIds?.length ? "Varios productos" : g.tipoProducto?.nombre})
                  </option>
                ))}
              </Select>
            </div>

            {!mixto && <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="diseno-defecto">
                Diseño por defecto para prendas sin diseño
              </label>
              <Select
                id="diseno-defecto"
                className={styles.select}
                value={disenoPorDefectoId}
                onChange={(valor) => setDisenoPorDefectoId(valor)}
              >
                <option value="">(Ninguno)</option>
                {disenos.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nombre} ({d.tipoJugador === "ARQUERO" ? "Arquero" : "Jugador"})
                  </option>
                ))}
              </Select>
            </div>}
          </div>

          <div
            className={styles.dropzone}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={32} color="#64748b" />
            <div>
              <p style={{ margin: 0, fontWeight: 600 }}>
                {archivoNombre ? archivoNombre : "Haz clic para seleccionar o arrastra tu archivo"}
              </p>
              <p className={styles.hintText} style={{ margin: "0.25rem 0 0 0" }}>
                Admite archivos Excel (.xlsx, .xls) o CSV con encabezados de columna.
                {cortePorPrenda && " Incluye la columna «Tipo de corte» con un corte válido en cada fila."}
                {mixto ? " La columna «Producto» es obligatoria en cada fila. Usa el nombre o código del catálogo." : " Si el archivo trae la columna «Producto», usa el nombre o código del producto del grupo."}
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              style={{ display: "none" }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) procesarArchivo(f);
              }}
            />
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
              type="button"
              className={styles.btnOutline}
              style={{ fontSize: "0.75rem", padding: "0.25rem 0.5rem" }}
              onClick={descargarPlantilla}
            >
              <Download size={14} /> Descargar plantilla de ejemplo (CSV)
            </button>
          </div>

          {filas.length > 0 && (
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "0.5rem",
                }}
              >
                <span className={styles.label}>
                  Vista previa ({filas.length} filas detectadas)
                </span>
                <span className={styles.hintText}>
                  Revisa los datos antes de confirmar la carga.
                </span>
              </div>
              <div className={styles.tableContainer} style={{ maxHeight: "240px" }}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th className={styles.th}>Nombre</th>
                      <th className={styles.th}>Apodo</th>
                      <th className={styles.th}>Talla</th>
                      {archivoIndicaProducto && <th className={styles.th}>Producto</th>}
                      {cortePorPrenda && <th className={styles.th}>Tipo de corte</th>}
                      <th className={styles.th}>Número</th>
                      <th className={styles.th}>Género</th>
                      <th className={styles.th}>Tipo</th>
                      <th className={styles.th}>Arquero</th>
                      <th className={styles.th}>Observaciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filas.slice(0, 15).map((f, i) => (
                      <tr key={i} className={styles.tr}>
                        <td className={styles.td}>
                          <strong>{f.nombre}</strong>
                        </td>
                        <td className={styles.td}>{f.apodo || "—"}</td>
                        <td className={styles.td}>{f.talla || "—"}</td>
                        {archivoIndicaProducto && <td className={styles.td}>{f.producto || (mixto ? "Falta producto" : grupo?.tipoProducto.nombre) || "—"}</td>}
                        {cortePorPrenda && <td className={styles.td}>{f.corte || "Falta corte"}</td>}
                        <td className={styles.td}>{f.numero || "—"}</td>
                        <td className={styles.td}>{f.genero || "—"}</td>
                        <td className={styles.td}>{f.tipoPrenda || "VENTA"}</td>
                        <td className={styles.td}>{f.esArquero ? "Sí" : "No"}</td>
                        <td className={styles.td}>{f.observaciones || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {filas.length > 15 && (
                <span className={styles.hintText}>
                  Mostrando 15 de {filas.length} filas.
                </span>
              )}
            </div>
          )}
        </div>

        <div className={styles.modalFooter}>
          {isPending && (
            <span className={styles.hintText} role="status">
              Importando las prendas. Puede tardar hasta un minuto, no cierres esta ventana.
            </span>
          )}
          <button
            type="button"
            className={styles.btnOutline}
            onClick={onClose}
            disabled={isPending}
          >
            {resultadoExitoso !== null ? "Cerrar" : "Cancelar"}
          </button>
          {filas.length > 0 && (
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={handleEnviar}
              disabled={isPending}
            >
              {isPending
                ? "Cargando..."
                : `Confirmar e importar ${filas.length} prendas`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
