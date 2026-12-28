/**
 * Carga los catálogos y las tarifas de Sublitex por la API, como administrador.
 *
 * Por defecto solo muestra lo que haría (simulación). Con --aplicar crea lo que falta.
 * Nunca modifica ni borra: si un registro ya existe y difiere del archivo, lo informa y lo deja igual.
 *
 *   SIPES_API_URL=https://api.ejemplo.pe SIPES_ADMIN_EMAIL=... SIPES_ADMIN_PASSWORD=... \
 *     npx ts-node --transpile-only scripts/cargar-catalogos.ts [--aplicar] [--archivo=ruta.json]
 */
import * as fs from 'fs';
import * as path from 'path';

interface Talla {
  codigo: string;
  etiqueta: string;
}

interface Producto {
  codigo: string;
  nombre: string;
  cantidadCamisetas: number;
  cantidadShorts: number;
  cantidadParesMedias: number;
  cantidadFaldas: number;
  tallas: string[];
}

interface Atributo {
  codigo: string;
  nombre: string;
  obligatorio: boolean;
  criticoProduccion: boolean;
  valores: Talla[];
}

interface Ubicacion {
  codigo: string;
  nombre: string;
  productos: string[];
}

interface Tarifa {
  tipo: string;
  concepto: string;
  valor: number;
  base: string;
  nota?: string;
}

export interface DatosCatalogo {
  gruposTallas: Record<string, Talla[]>;
  productos: Producto[];
  atributos: Atributo[];
  ubicaciones: Ubicacion[];
  tarifas: Tarifa[];
}

export interface Resumen {
  creados: number;
  existentes: number;
  diferencias: string[];
  errores: string[];
}

type Registro = Record<string, any>;

export class ClienteApi {
  private token = '';

  constructor(private readonly base: string) {}

  private async llamar(metodo: string, ruta: string, cuerpo?: unknown): Promise<any> {
    const cabeceras: Record<string, string> = {};
    if (cuerpo !== undefined) cabeceras['Content-Type'] = 'application/json';
    if (this.token) cabeceras.Authorization = `Bearer ${this.token}`;
    const respuesta = await fetch(this.base.replace(/\/+$/, '') + ruta, {
      method: metodo,
      headers: cabeceras,
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    });
    const texto = await respuesta.text();
    const datos = texto ? JSON.parse(texto) : null;
    if (!respuesta.ok) {
      const mensaje = Array.isArray(datos?.message) ? datos.message.join('; ') : datos?.message;
      throw new Error(`${metodo} ${ruta} respondió ${respuesta.status}: ${mensaje ?? texto.slice(0, 200)}`);
    }
    return datos;
  }

  async iniciarSesion(email: string, password: string) {
    const sesion = await this.llamar('POST', '/api/auth/login', { email, password });
    if (sesion.user?.rol !== 'ADMINISTRADOR') throw new Error('La cuenta indicada no es ADMINISTRADOR.');
    this.token = sesion.accessToken;
  }

  get(ruta: string) {
    return this.llamar('GET', ruta);
  }

  post(ruta: string, cuerpo?: unknown) {
    return this.llamar('POST', ruta, cuerpo ?? {});
  }
}

function etiquetaDiferencias(esperado: Registro, real: Registro, campos: string[]): string[] {
  return campos.filter((campo) => String(esperado[campo]) !== String(real[campo])).map((campo) => `${campo}: archivo=${esperado[campo]} base=${real[campo]}`);
}

export async function cargarCatalogos(api: ClienteApi, datos: DatosCatalogo, aplicar: boolean, registrar: (linea: string) => void): Promise<Resumen> {
  const resumen: Resumen = { creados: 0, existentes: 0, diferencias: [], errores: [] };
  const crear = async (descripcion: string, accion: () => Promise<any>) => {
    if (!aplicar) {
      registrar(`  [simulación] crear ${descripcion}`);
      resumen.creados++;
      return { id: `simulado:${descripcion}` };
    }
    try {
      const creado = await accion();
      registrar(`  creado ${descripcion}`);
      resumen.creados++;
      return creado;
    } catch (error) {
      const mensaje = `${descripcion}: ${error instanceof Error ? error.message : error}`;
      resumen.errores.push(mensaje);
      registrar(`  ERROR ${mensaje}`);
      return null;
    }
  };
  const existe = (descripcion: string, esperado?: Registro, real?: Registro, campos: string[] = []) => {
    resumen.existentes++;
    const diferencias = esperado && real ? etiquetaDiferencias(esperado, real, campos) : [];
    if (diferencias.length) {
      resumen.diferencias.push(`${descripcion} (${diferencias.join('; ')})`);
      registrar(`  existe con diferencias ${descripcion}: ${diferencias.join('; ')}`);
    }
  };

  registrar('Tipos de producto');
  const tipos: Registro[] = await api.get('/api/catalogos/tipos-producto?incluirInactivos=true');
  const tipoPorCodigo = new Map<string, Registro>(tipos.map((tipo) => [tipo.codigo, tipo]));
  const camposProducto = ['nombre', 'cantidadCamisetas', 'cantidadShorts', 'cantidadParesMedias', 'cantidadFaldas'];
  for (const [indice, producto] of datos.productos.entries()) {
    const real = tipoPorCodigo.get(producto.codigo);
    if (real) {
      existe(`tipo de producto ${producto.codigo}`, producto, real, camposProducto);
      continue;
    }
    const creado = await crear(`tipo de producto ${producto.codigo}`, () =>
      api.post('/api/catalogos/tipos-producto', {
        codigo: producto.codigo,
        nombre: producto.nombre,
        orden: indice + 1,
        cantidadCamisetas: producto.cantidadCamisetas,
        cantidadShorts: producto.cantidadShorts,
        cantidadParesMedias: producto.cantidadParesMedias,
        cantidadFaldas: producto.cantidadFaldas,
      }),
    );
    if (creado) tipoPorCodigo.set(producto.codigo, creado);
  }

  registrar('Tallas');
  const tallasExistentes: Registro[] = await api.get('/api/catalogos/tallas?incluirInactivos=true');
  for (const producto of datos.productos) {
    const tipo = tipoPorCodigo.get(producto.codigo);
    if (!tipo) continue;
    let orden = 0;
    for (const grupo of producto.tallas) {
      for (const talla of datos.gruposTallas[grupo] ?? []) {
        orden++;
        const real = tallasExistentes.find((candidata) => candidata.tipoProductoId === tipo.id && candidata.codigo === talla.codigo);
        if (real) {
          existe(`talla ${talla.codigo} de ${producto.codigo}`);
          continue;
        }
        await crear(`talla ${talla.codigo} de ${producto.codigo}`, () =>
          api.post('/api/catalogos/tallas', { tipoProductoId: tipo.id, codigo: talla.codigo, etiqueta: talla.etiqueta, orden }),
        );
      }
    }
  }

  registrar('Atributos y valores');
  const atributosExistentes: Registro[] = await api.get('/api/catalogos/atributos?incluirInactivos=true');
  for (const [indice, atributo] of datos.atributos.entries()) {
    let real: Registro | undefined | null = atributosExistentes.find((candidato) => candidato.codigo === atributo.codigo);
    if (real) {
      existe(`atributo ${atributo.codigo}`, atributo, real, ['nombre', 'obligatorio', 'criticoProduccion']);
    } else {
      real = await crear(`atributo ${atributo.codigo}`, () =>
        api.post('/api/catalogos/atributos', {
          codigo: atributo.codigo,
          nombre: atributo.nombre,
          obligatorio: atributo.obligatorio,
          criticoProduccion: atributo.criticoProduccion,
          orden: indice + 1,
        }),
      );
    }
    if (!real) continue;
    const valoresReales: Registro[] = real.valores ?? [];
    for (const [posicion, valor] of atributo.valores.entries()) {
      if (valoresReales.some((candidato) => candidato.codigo === valor.codigo)) {
        existe(`valor ${atributo.codigo}.${valor.codigo}`);
        continue;
      }
      await crear(`valor ${atributo.codigo}.${valor.codigo}`, () =>
        api.post(`/api/catalogos/atributos/${real!.id}/valores`, { codigo: valor.codigo, etiqueta: valor.etiqueta, orden: posicion + 1 }),
      );
    }
  }

  registrar('Ubicaciones de estampado y su compatibilidad');
  const ubicacionesExistentes: Registro[] = await api.get('/api/catalogos/ubicaciones?incluirInactivos=true');
  for (const [indice, ubicacion] of datos.ubicaciones.entries()) {
    let real: Registro | undefined | null = ubicacionesExistentes.find((candidata) => candidata.codigo === ubicacion.codigo);
    if (real) {
      existe(`ubicación ${ubicacion.codigo}`, ubicacion, real, ['nombre']);
    } else {
      real = await crear(`ubicación ${ubicacion.codigo}`, () =>
        api.post('/api/catalogos/ubicaciones', { codigo: ubicacion.codigo, nombre: ubicacion.nombre, orden: indice + 1 }),
      );
    }
    if (!real) continue;
    const compatibles: string[] = real.tiposProductoIds ?? [];
    for (const codigoProducto of ubicacion.productos) {
      const tipo = tipoPorCodigo.get(codigoProducto);
      if (!tipo) continue;
      if (compatibles.includes(tipo.id)) {
        existe(`compatibilidad ${ubicacion.codigo} con ${codigoProducto}`);
        continue;
      }
      await crear(`compatibilidad ${ubicacion.codigo} con ${codigoProducto}`, () =>
        api.post(`/api/catalogos/ubicaciones/${real!.id}/tipos-producto/${tipo.id}`),
      );
    }
  }

  registrar('Tarifas');
  const vigentes: Registro[] = await api.get('/api/catalogos/tarifas/vigentes');
  for (const tarifa of datos.tarifas) {
    const real = vigentes.find((candidata) => candidata.tipo === tarifa.tipo && candidata.concepto === tarifa.concepto);
    if (real) {
      existe(
        `tarifa ${tarifa.tipo} ${tarifa.concepto}`,
        { valor: Number(tarifa.valor).toFixed(2), base: tarifa.base },
        { valor: real.valor, base: real.base },
        ['valor', 'base'],
      );
      continue;
    }
    await crear(`tarifa ${tarifa.tipo} ${tarifa.concepto} (${Number(tarifa.valor).toFixed(2)}, base ${tarifa.base})`, () =>
      api.post('/api/catalogos/tarifas', { tipo: tarifa.tipo, concepto: tarifa.concepto, valor: tarifa.valor, base: tarifa.base, nota: tarifa.nota }),
    );
  }

  return resumen;
}

async function principal() {
  const argumentos = process.argv.slice(2);
  const aplicar = argumentos.includes('--aplicar');
  const archivo =
    argumentos.find((argumento) => argumento.startsWith('--archivo='))?.slice('--archivo='.length) ??
    path.resolve(__dirname, '../prisma/datos/catalogo-sublitex.json');
  const url = process.env.SIPES_API_URL ?? 'http://localhost:3001';
  const email = process.env.SIPES_ADMIN_EMAIL;
  const password = process.env.SIPES_ADMIN_PASSWORD;
  if (!email || !password) throw new Error('Defina SIPES_ADMIN_EMAIL y SIPES_ADMIN_PASSWORD (cuenta ADMINISTRADOR).');

  const datos = JSON.parse(fs.readFileSync(archivo, 'utf8')) as DatosCatalogo;
  console.log(`API: ${url}`);
  console.log(`Archivo: ${archivo}`);
  console.log(aplicar ? 'Modo: APLICAR (crea lo que falta)' : 'Modo: simulación (use --aplicar para crear)');

  const api = new ClienteApi(url);
  await api.iniciarSesion(email, password);
  const resumen = await cargarCatalogos(api, datos, aplicar, console.log);

  console.log(`\n${aplicar ? 'Creados' : 'Por crear'}: ${resumen.creados}. Ya existían: ${resumen.existentes}.`);
  if (resumen.diferencias.length) {
    console.log(`\nExisten con datos distintos al archivo (no se modificaron):`);
    for (const diferencia of resumen.diferencias) console.log(` - ${diferencia}`);
  }
  if (resumen.errores.length) {
    console.log(`\nErrores (${resumen.errores.length}):`);
    for (const error of resumen.errores) console.log(` - ${error}`);
    process.exitCode = 1;
  }
}

if (require.main === module) {
  principal().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
