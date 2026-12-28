"use server";

import { revalidatePath } from "next/cache";
import { resultadoDeError, type ResultadoAccion } from "@/lib/api/errores";
import { guardarEmpresa, type ConfiguracionEmpresa, type GuardarConfiguracionEmpresa } from "../api/empresa.api";

export async function actionGuardarEmpresa(datos: GuardarConfiguracionEmpresa): Promise<ResultadoAccion<ConfiguracionEmpresa>> {
  try {
    const empresa = await guardarEmpresa(datos);
    revalidatePath("/administracion/empresa");
    return { ok: true, data: empresa };
  } catch (error) {
    return resultadoDeError(error, "No se pudieron guardar los datos de la empresa.");
  }
}
