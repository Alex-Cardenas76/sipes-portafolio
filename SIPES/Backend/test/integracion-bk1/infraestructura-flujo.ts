import * as fs from 'fs';
import * as path from 'path';
import { JwtService } from '@nestjs/jwt';
import { PrismaClient } from '@prisma/client';

export interface Flujo {
  dueno: PrismaClient;
  jwt: Record<string, string>;
  usuarios: Record<string, any>;
  campoDe: (tabla: string, id: string, campo: string) => Promise<any>;
  firmador: JwtService;
  ultimoPdf: () => Buffer | null;
  hashAdmin: string;
  datos: Record<string, any>;
}

export const PRENDAS_POR_TELA = 11;
export const PRENDAS_DEL_GRUPO = 2 + 2 * PRENDAS_POR_TELA;

export const URL_DUENO = process.env.SIPES_TEST_URL_DUENO;
export const URL_APP = process.env.SIPES_TEST_URL_APP;
if (!URL_DUENO || !URL_APP) {
  throw new Error('Defina SIPES_TEST_URL_DUENO y SIPES_TEST_URL_APP apuntando a una base desechable.');
}
process.env.DATABASE_URL = URL_APP;
process.env.JWT_SECRET = 'secreto-solo-para-pruebas';
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

// SIPES_RAIZ_CODIGO=dist ejecuta el recorrido sobre el código compilado, con el plugin de Swagger aplicado.
const RAIZ = path.resolve(__dirname, '../..', process.env.SIPES_RAIZ_CODIGO ?? 'src');
export const cargar = (ruta: string) => require(path.join(RAIZ, ruta));

let base = '';
let total = 0;
let fallos = 0;

export function fijarBase(url: string) {
  base = url;
}

export function resumen() {
  return { total, fallos };
}

export async function prueba(nombre: string, fn: () => Promise<void>) {
  total++;
  try {
    await fn();
    console.log(`OK    ${nombre}`);
  } catch (error: any) {
    fallos++;
    console.log(`FALLA ${nombre}\n      ${String(error?.message ?? error).split('\n').filter(Boolean).slice(0, 8).join('\n      ')}`);
  }
}

export function verdadero(valor: unknown, detalle = '') {
  if (!valor) throw new Error(`condición falsa ${detalle}`);
}

export function igual(real: unknown, esperado: unknown, detalle = '') {
  if (JSON.stringify(real) !== JSON.stringify(esperado)) {
    throw new Error(`esperado ${JSON.stringify(esperado)} y se obtuvo ${JSON.stringify(real)} ${detalle}`);
  }
}

export interface Respuesta {
  estado: number;
  cuerpo: any;
}

interface Intercambio {
  metodo: string;
  ruta: string;
  autenticada: boolean;
  solicitud: unknown;
  estado: number;
  respuesta: unknown;
}

const intercambios: Intercambio[] = [];

export async function http(metodo: string, ruta: string, token: string | null, cuerpo?: unknown): Promise<Respuesta> {
  const cabeceras: Record<string, string> = {};
  let datos: BodyInit | undefined;
  if (cuerpo instanceof FormData) {
    datos = cuerpo;
  } else if (cuerpo !== undefined) {
    cabeceras['Content-Type'] = 'application/json';
    datos = JSON.stringify(cuerpo);
  }
  if (token) cabeceras.Authorization = `Bearer ${token}`;
  const respuesta = await fetch(base + ruta, { method: metodo, headers: cabeceras, body: datos });
  const texto = await respuesta.text();
  const cuerpoRespuesta = texto ? JSON.parse(texto) : null;
  intercambios.push({
    metodo,
    ruta,
    autenticada: Boolean(token),
    solicitud: cuerpo instanceof FormData ? null : cuerpo ?? null,
    estado: respuesta.status,
    respuesta: cuerpoRespuesta,
  });
  return { estado: respuesta.status, cuerpo: cuerpoRespuesta };
}

export function guardarContrato(documento: { paths: Record<string, unknown> }) {
  const carpeta = process.env.SIPES_FLUJO_CONTRATO_SALIDA;
  if (!carpeta) return;
  const plantillas = Object.keys(documento.paths).map((plantilla) => ({
    plantilla: plantilla.replace(/\{(\w+)\}/g, ':$1'),
    expresion: new RegExp('^' + plantilla.replace(/\{\w+\}/g, '[^/]+') + '$'),
  }));
  const ejemplos = intercambios.map((intercambio, indice) => {
    const sinConsulta = intercambio.ruta.split('?')[0];
    const coincidencia = plantillas.find((candidata) => candidata.expresion.test(sinConsulta));
    return {
      id: `flujo.${indice + 1}`,
      metodo: intercambio.metodo,
      plantilla: coincidencia?.plantilla ?? sinConsulta,
      ruta: intercambio.ruta,
      token: intercambio.autenticada ? 'JWT' : null,
      solicitud: intercambio.solicitud,
      estado: intercambio.estado,
      respuesta: intercambio.respuesta,
    };
  });
  fs.mkdirSync(carpeta, { recursive: true });
  fs.writeFileSync(path.join(carpeta, 'ejemplos.json'), JSON.stringify(ejemplos, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(carpeta, 'openapi.json'), JSON.stringify(documento, null, 2) + '\n', 'utf8');
}

export async function rechazado_sql(fn: () => Promise<unknown>, patron: RegExp) {
  try {
    await fn();
  } catch (error: any) {
    if (!patron.test(`${error?.message} ${JSON.stringify(error?.meta ?? {})}`)) throw new Error(`rechazada con otro motivo: ${error?.message}`);
    return;
  }
  throw new Error('la sentencia no fue rechazada');
}

export async function exito(metodo: string, ruta: string, token: string | null, cuerpo?: unknown, esperado = [200, 201]) {
  const r = await http(metodo, ruta, token, cuerpo);
  if (!esperado.includes(r.estado)) {
    throw new Error(`${metodo} ${ruta} respondió ${r.estado}: ${JSON.stringify(r.cuerpo).slice(0, 300)}`);
  }
  return r.cuerpo;
}

export async function rechazado(metodo: string, ruta: string, token: string | null, cuerpo: unknown, estados: number[]) {
  const r = await http(metodo, ruta, token, cuerpo);
  if (!estados.includes(r.estado)) {
    throw new Error(`${metodo} ${ruta} respondió ${r.estado}, se esperaba ${estados.join(' o ')}: ${JSON.stringify(r.cuerpo).slice(0, 300)}`);
  }
  return r;
}

export const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(64, 1)]);
export const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(64, 32)]);

export function archivo(campo: string, nombre: string, tipo: string, contenido: Buffer): FormData {
  const formulario = new FormData();
  const bytes = new Uint8Array(contenido.length);
  bytes.set(contenido);
  formulario.append(campo, new Blob([bytes.buffer], { type: tipo }), nombre);
  return formulario;
}

export function consultarRegistroCambio(dueno: PrismaClient, pedidoId: string, condicion: string, ...valores: unknown[]) {
  return dueno.$queryRawUnsafe<any[]>(
    `SELECT * FROM "RegistroCambio" WHERE "pedidoId" = $1 AND ${condicion} ORDER BY "creadoEn", id`,
    pedidoId,
    ...valores,
  );
}
