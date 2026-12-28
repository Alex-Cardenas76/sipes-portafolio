"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ValorAtributoCatalogo } from "@/lib/catalogos/types";
import { Select } from "@/components/ui/Select/Select";
import { actionCrearNesting } from "../actions/nestings.actions";
import styles from "./nesting.module.css";

const LIMITE_PREVIEW_BYTES = 3 * 1024 * 1024;

export function NestingNuevoForm({ telas }: { telas: ValorAtributoCatalogo[] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [creando, setCreando] = useState(false);

  async function crear(form: FormData) {
    const preview = form.get("preview");
    const ancho = Number(form.get("anchoImpresionCm"));
    const largo = Number(form.get("largoTotalCm"));
    if (!String(form.get("codigo") ?? "").trim() || !String(form.get("telaId") ?? "") || ancho < 1 || largo < 1) {
      setError("Completa código, tela, ancho y largo con valores mayores a cero.");
      return;
    }
    if (
      preview instanceof File &&
      preview.size &&
      (preview.size > LIMITE_PREVIEW_BYTES || !/^image\/(png|jpeg|webp)$/.test(preview.type))
    ) {
      setError("La vista previa debe ser PNG, JPG o WEBP de hasta 3 MB.");
      return;
    }
    setError("");
    setCreando(true);
    const resultado = await actionCrearNesting(form);
    if (!resultado.ok || !resultado.data) {
      setError(resultado.error ?? "No se pudo crear el nesting.");
      setCreando(false);
      return;
    }
    router.push(`/taller/nestings/${resultado.data.id}`);
  }

  return (
    <form action={crear} className={styles.panel}>
      <div className={styles.formGrid}>
        <div className={styles.campo}>
          <label htmlFor="nesting-codigo">Código</label>
          <input id="nesting-codigo" name="codigo" required autoComplete="off" />
        </div>
        <div className={styles.campo}>
          <label htmlFor="nesting-tela">Tela</label>
          <Select id="nesting-tela" name="telaId" required className={styles.control}>
            <option value="">Selecciona una tela</option>
            {telas
              .filter((tela) => tela.activo)
              .map((tela) => (
                <option key={tela.id} value={tela.id}>
                  {tela.etiqueta}
                </option>
              ))}
          </Select>
        </div>
        <div className={styles.campo}>
          <label htmlFor="nesting-ancho">Ancho de impresión (cm)</label>
          <input id="nesting-ancho" name="anchoImpresionCm" type="number" min="1" required />
        </div>
        <div className={styles.campo}>
          <label htmlFor="nesting-largo">Largo total (cm)</label>
          <input id="nesting-largo" name="largoTotalCm" type="number" min="1" required />
        </div>
        <div className={`${styles.campo} ${styles.campoAncho}`}>
          <label htmlFor="nesting-preview">Vista previa (opcional, PNG, JPG o WEBP de hasta 3 MB)</label>
          <input id="nesting-preview" name="preview" type="file" accept="image/png,image/jpeg,image/webp" />
        </div>
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <div className={styles.pie}>
        <Link className={styles.botonLimpiar} href="/taller/nestings">
          Cancelar
        </Link>
        <button type="submit" className={styles.botonFiltrar} disabled={creando}>
          {creando ? "Creando..." : "Crear nesting"}
        </button>
      </div>
    </form>
  );
}
