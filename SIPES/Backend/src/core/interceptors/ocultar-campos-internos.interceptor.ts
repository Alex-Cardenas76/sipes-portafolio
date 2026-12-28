import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export const CAMPOS_INTERNOS = new Set(['actualizadoEn', 'passwordHash', 'tokenHash']);

function esObjetoPlano(valor: unknown): valor is Record<string, unknown> {
  if (valor === null || typeof valor !== 'object') return false;
  const prototipo = Object.getPrototypeOf(valor);
  return prototipo === Object.prototype || prototipo === null;
}

export function ocultarCamposInternos(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(ocultarCamposInternos);
  if (!esObjetoPlano(valor)) return valor;

  const limpio: Record<string, unknown> = {};
  for (const [clave, interno] of Object.entries(valor)) {
    if (!CAMPOS_INTERNOS.has(clave)) limpio[clave] = ocultarCamposInternos(interno);
  }
  return limpio;
}

@Injectable()
export class OcultarCamposInternosInterceptor implements NestInterceptor {
  intercept(_contexto: ExecutionContext, siguiente: CallHandler): Observable<unknown> {
    return siguiente.handle().pipe(map(ocultarCamposInternos));
  }
}
