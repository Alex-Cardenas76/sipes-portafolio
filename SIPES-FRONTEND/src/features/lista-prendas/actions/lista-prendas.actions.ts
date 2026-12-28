"use server";

import { revalidatePath } from "next/cache";
import { resultadoDeError, type ResultadoAccion } from "@/lib/api/errores";
import {
  actualizarExcepcion,
  actualizarGrupo,
  actualizarParticipante,
  actualizarPersonalizacion,
  actualizarPrenda,
  aplicarPersonalizacionGrupo,
  cargaMasivaPrendas,
  crearEnlaceCliente,
  crearExcepcion,
  crearGrupo,
  crearParticipante,
  crearPersonalizacion,
  crearPrenda,
  eliminarExcepcion,
  eliminarGrupo,
  eliminarParticipante,
  eliminarPersonalizacion,
  eliminarPrenda,
  getDiagnosticoCierreLista,
  getValoresEfectivosPrenda,
  revocarEnlaceCliente,
  type ActualizarExcepcionDto,
  type ActualizarPersonalizacionDto,
  type AplicacionPersonalizacionGrupoRespuesta,
  type AplicarPersonalizacionGrupoDto,
  type CargaMasivaDto,
  type CargaMasivaPrendasRespuesta,
  type CreateExcepcionDto,
  type CreateGrupoDto,
  type CreateParticipanteDto,
  type CreatePersonalizacionDto,
  type CreatePrendaDto,
  type DiagnosticoCierreListaRespuesta,
  type EnlaceClienteCreadoRespuesta,
  type ExcepcionPrendaRespuesta,
  type GrupoRespuesta,
  type ParticipanteRespuesta,
  type PersonalizacionRespuesta,
  type PrendaDetalleRespuesta,
  type RevocacionEnlaceClienteRespuesta,
  type UpdatePrendaDto,
  type UpdateGrupoDto,
  type UpdateParticipanteDto,
  type ValoresEfectivosPrendaRespuesta,
} from "../api/lista-prendas.api";

function refrescar(pedidoId: string) {
  revalidatePath(`/pedidos/${pedidoId}/lista`);
  revalidatePath(`/pedidos/${pedidoId}`);
  revalidatePath(`/pedidos/${pedidoId}`, "layout");
}

export async function actionCrearGrupo(
  pedidoId: string,
  data: CreateGrupoDto,
): Promise<ResultadoAccion<GrupoRespuesta>> {
  try {
    const grupo = await crearGrupo(pedidoId, data);
    refrescar(pedidoId);
    return { ok: true, data: grupo };
  } catch (error) {
    return resultadoDeError(error, "No se pudo crear el grupo.");
  }
}

export async function actionActualizarGrupo(
  pedidoId: string,
  grupoId: string,
  data: UpdateGrupoDto,
): Promise<ResultadoAccion<GrupoRespuesta>> {
  try {
    const grupo = await actualizarGrupo(grupoId, data);
    refrescar(pedidoId);
    return { ok: true, data: grupo };
  } catch (error) {
    return resultadoDeError(error, "No se pudo actualizar el grupo.");
  }
}

export async function actionEliminarGrupo(
  pedidoId: string,
  grupoId: string,
): Promise<ResultadoAccion> {
  try {
    await eliminarGrupo(grupoId);
    refrescar(pedidoId);
    return { ok: true };
  } catch (error) {
    return resultadoDeError(error, "No se pudo eliminar el grupo.");
  }
}

export async function actionCrearParticipante(
  pedidoId: string,
  grupoId: string,
  data: CreateParticipanteDto,
): Promise<ResultadoAccion<ParticipanteRespuesta>> {
  try {
    const participante = await crearParticipante(grupoId, data);
    refrescar(pedidoId);
    return { ok: true, data: participante };
  } catch (error) {
    return resultadoDeError(error, "No se pudo registrar el participante.");
  }
}

export async function actionActualizarParticipante(
  pedidoId: string,
  participanteId: string,
  data: UpdateParticipanteDto,
): Promise<ResultadoAccion<ParticipanteRespuesta>> {
  try {
    const participante = await actualizarParticipante(participanteId, data);
    refrescar(pedidoId);
    return { ok: true, data: participante };
  } catch (error) {
    return resultadoDeError(error, "No se pudo actualizar el participante.");
  }
}

export async function actionEliminarParticipante(
  pedidoId: string,
  participanteId: string,
): Promise<ResultadoAccion> {
  try {
    await eliminarParticipante(participanteId);
    refrescar(pedidoId);
    return { ok: true };
  } catch (error) {
    return resultadoDeError(error, "No se pudo eliminar el participante.");
  }
}

export async function actionCrearPrenda(
  pedidoId: string,
  data: CreatePrendaDto,
): Promise<ResultadoAccion<PrendaDetalleRespuesta>> {
  try {
    const prenda = await crearPrenda(data);
    refrescar(pedidoId);
    return { ok: true, data: prenda };
  } catch (error) {
    return resultadoDeError(error, "No se pudo registrar la prenda.");
  }
}

export async function actionActualizarPrenda(
  pedidoId: string,
  prendaId: string,
  data: UpdatePrendaDto,
): Promise<ResultadoAccion<PrendaDetalleRespuesta>> {
  try {
    const prenda = await actualizarPrenda(prendaId, data);
    refrescar(pedidoId);
    return { ok: true, data: prenda };
  } catch (error) {
    return resultadoDeError(error, "No se pudo actualizar la prenda.");
  }
}

export async function actionEliminarPrenda(
  pedidoId: string,
  prendaId: string,
): Promise<ResultadoAccion> {
  try {
    await eliminarPrenda(prendaId);
    refrescar(pedidoId);
    return { ok: true };
  } catch (error) {
    return resultadoDeError(error, "No se pudo eliminar la prenda.");
  }
}

export async function actionCargaMasiva(
  pedidoId: string,
  grupoId: string,
  data: CargaMasivaDto,
): Promise<ResultadoAccion<CargaMasivaPrendasRespuesta>> {
  try {
    const resultado = await cargaMasivaPrendas(grupoId, data);
    refrescar(pedidoId);
    return { ok: true, data: resultado };
  } catch (error) {
    return resultadoDeError(error, "No se pudo completar la carga masiva.");
  }
}

export async function actionCrearExcepcion(
  pedidoId: string,
  data: CreateExcepcionDto,
): Promise<ResultadoAccion<ExcepcionPrendaRespuesta>> {
  try {
    const excepcion = await crearExcepcion(data);
    refrescar(pedidoId);
    return { ok: true, data: excepcion };
  } catch (error) {
    return resultadoDeError(error, "No se pudo registrar la excepción.");
  }
}

export async function actionActualizarExcepcion(
  pedidoId: string,
  excepcionId: string,
  data: ActualizarExcepcionDto,
): Promise<ResultadoAccion<ExcepcionPrendaRespuesta>> {
  try {
    const excepcion = await actualizarExcepcion(excepcionId, data);
    refrescar(pedidoId);
    return { ok: true, data: excepcion };
  } catch (error) {
    return resultadoDeError(error, "No se pudo actualizar la excepción.");
  }
}

export async function actionEliminarExcepcion(
  pedidoId: string,
  excepcionId: string,
): Promise<ResultadoAccion> {
  try {
    await eliminarExcepcion(excepcionId);
    refrescar(pedidoId);
    return { ok: true };
  } catch (error) {
    return resultadoDeError(error, "No se pudo eliminar la excepción.");
  }
}

export async function actionCrearPersonalizacion(
  pedidoId: string,
  data: CreatePersonalizacionDto,
): Promise<ResultadoAccion<PersonalizacionRespuesta>> {
  try {
    const personalizacion = await crearPersonalizacion(data);
    refrescar(pedidoId);
    return { ok: true, data: personalizacion };
  } catch (error) {
    return resultadoDeError(error, "No se pudo registrar la personalización.");
  }
}

export async function actionActualizarPersonalizacion(
  pedidoId: string,
  personalizacionId: string,
  data: ActualizarPersonalizacionDto,
): Promise<ResultadoAccion<PersonalizacionRespuesta>> {
  try {
    const personalizacion = await actualizarPersonalizacion(personalizacionId, data);
    refrescar(pedidoId);
    return { ok: true, data: personalizacion };
  } catch (error) {
    return resultadoDeError(error, "No se pudo actualizar la personalización.");
  }
}

export async function actionEliminarPersonalizacion(
  pedidoId: string,
  personalizacionId: string,
): Promise<ResultadoAccion> {
  try {
    await eliminarPersonalizacion(personalizacionId);
    refrescar(pedidoId);
    return { ok: true };
  } catch (error) {
    return resultadoDeError(error, "No se pudo eliminar la personalización.");
  }
}

export async function actionAplicarPersonalizacionGrupo(
  pedidoId: string,
  grupoId: string,
  data: AplicarPersonalizacionGrupoDto,
): Promise<ResultadoAccion<AplicacionPersonalizacionGrupoRespuesta>> {
  try {
    const resultado = await aplicarPersonalizacionGrupo(grupoId, data);
    refrescar(pedidoId);
    return { ok: true, data: resultado };
  } catch (error) {
    return resultadoDeError(error, "No se pudo aplicar la personalización masiva.");
  }
}

export async function actionCrearEnlaceCliente(
  pedidoId: string,
): Promise<ResultadoAccion<EnlaceClienteCreadoRespuesta>> {
  try {
    const enlace = await crearEnlaceCliente(pedidoId);
    refrescar(pedidoId);
    return { ok: true, data: enlace };
  } catch (error) {
    return resultadoDeError(error, "No se pudo generar el enlace del cliente.");
  }
}

export async function actionRevocarEnlaceCliente(
  pedidoId: string,
): Promise<ResultadoAccion<RevocacionEnlaceClienteRespuesta>> {
  try {
    const revocacion = await revocarEnlaceCliente(pedidoId);
    refrescar(pedidoId);
    return { ok: true, data: revocacion };
  } catch (error) {
    return resultadoDeError(error, "No se pudo revocar el enlace.");
  }
}

export async function actionObtenerDiagnosticoCierre(
  pedidoId: string,
): Promise<ResultadoAccion<DiagnosticoCierreListaRespuesta>> {
  try {
    const diag = await getDiagnosticoCierreLista(pedidoId);
    return { ok: true, data: diag };
  } catch (error) {
    return resultadoDeError(error, "No se pudo consultar el diagnóstico.");
  }
}

export async function actionObtenerValoresEfectivos(
  prendaId: string,
): Promise<ResultadoAccion<ValoresEfectivosPrendaRespuesta>> {
  try {
    const valores = await getValoresEfectivosPrenda(prendaId);
    return { ok: true, data: valores };
  } catch (error) {
    return resultadoDeError(error, "No se pudieron consultar los valores efectivos.");
  }
}
