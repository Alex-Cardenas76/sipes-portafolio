// Reglas comerciales confirmadas por el negocio (D-34 y D-40 a D-43). Se validan en la API; los límites de la base de datos
// (CHECK) son más amplios a propósito, para poder ajustar estas cifras sin una migración.

export const MINIMO_PARES_MANGAS = 25;
export const MINIMO_SHORTS = 20;
export const MINIMO_FALDAS = 20;
export const MINIMO_PARES_MEDIAS = 25;
export const MINIMO_COMPLEMENTO_OTRA_TELA = 2;
export const UNIDADES_POR_DOCENA_REGALO = 12;
export const LARGO_BANDEROLA_REGALO_CM = 180;
export const ANCHO_BANDEROLA_REGALO_CM = 100;
export const CODIGO_PRODUCTO_MANGAS = 'MANGA_SOL';
export const CODIGO_ATRIBUTO_TELA = 'TELA';
export const CODIGO_ATRIBUTO_CORTE = 'CORTE';

/** El adelanto de una proforma es, como mínimo, el 50 % del subtotal; puede ser mayor, hasta el 100 % (D-34). */
export const ADELANTO_MINIMO_PORCENTAJE = 50;
export const ADELANTO_MAXIMO_PORCENTAJE = 100;
