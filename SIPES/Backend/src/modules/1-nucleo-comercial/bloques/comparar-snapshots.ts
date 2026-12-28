export interface CambioSnapshot {
  ruta: string;
  antes: unknown;
  despues: unknown;
}

export interface DiferenciaSnapshots {
  agregados: string[];
  eliminados: string[];
  modificados: CambioSnapshot[];
}

const CLAVES_IDENTIDAD = ['id', 'colorId', 'atributoId', 'ubicacionId'];

function identidad(elemento: Record<string, unknown>, indice: number): string {
  for (const clave of CLAVES_IDENTIDAD) {
    const valor = elemento[clave];
    if (typeof valor === 'string') {
      const rol = typeof elemento.rol === 'string' ? `:${elemento.rol}` : '';
      return `${clave}=${valor}${rol}`;
    }
  }
  return String(indice);
}

function aplanar(valor: unknown, ruta: string, destino: Map<string, unknown>): void {
  if (Array.isArray(valor)) {
    valor.forEach((elemento, indice) => {
      const clave =
        elemento !== null && typeof elemento === 'object' && !Array.isArray(elemento)
          ? identidad(elemento as Record<string, unknown>, indice)
          : String(indice);
      aplanar(elemento, `${ruta}[${clave}]`, destino);
    });
    return;
  }
  if (valor !== null && typeof valor === 'object') {
    for (const [clave, interno] of Object.entries(valor as Record<string, unknown>)) {
      aplanar(interno, ruta ? `${ruta}.${clave}` : clave, destino);
    }
    return;
  }
  destino.set(ruta, valor);
}

export function compararSnapshots(anterior: unknown, actual: unknown): DiferenciaSnapshots {
  const antes = new Map<string, unknown>();
  const despues = new Map<string, unknown>();
  aplanar(anterior, '', antes);
  aplanar(actual, '', despues);

  const agregados: string[] = [];
  const eliminados: string[] = [];
  const modificados: CambioSnapshot[] = [];

  for (const [ruta, valor] of despues) {
    if (!antes.has(ruta)) agregados.push(ruta);
    else if (antes.get(ruta) !== valor) modificados.push({ ruta, antes: antes.get(ruta), despues: valor });
  }
  for (const ruta of antes.keys()) {
    if (!despues.has(ruta)) eliminados.push(ruta);
  }

  return { agregados: agregados.sort(), eliminados: eliminados.sort(), modificados };
}
