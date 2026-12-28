# Pendientes del catálogo y del cálculo de precios

Estado al 2026-10-28 (la sección 1 se resolvió ese día; el resto conserva el estado del 2026-10-23). Este documento reúne lo que **quedó sin decidir** al construir la carga de catálogos y el cálculo automático de proformas, y los supuestos que se tomaron para poder avanzar. Nada de esto bloquea el uso del sistema: el comportamiento actual es el que se describe en cada punto, y cada uno se puede cambiar cuando el dueño decida.

Fuente de los datos: la hoja `CATALOGOS` de `03___Hoja_de_pedido_PROMO_2002.xlsx`, que el dueño confirmó como vigente. Archivo de carga: `Backend/prisma/datos/catalogo-sublitex.json`.

## 1. Decisiones de precio (resueltas el 2026-10-28, D-33)

Estado: el usuario las confirmó el 2026-10-28 a partir del Excel de ventas `1_SUBLITEX_VENTAS_v5_21OCT.xlsx`, donde los precios se escriben **por pedido** (columnas `P_CONJ`, `P_CONJ_ARQ`, `P_CAM`, `P_CAM_ARQ`, `P_SHORT`, `P_OBSEQUIO`, `P_MUESTRA`, recargos de talla y hasta tres líneas adicionales).

| # | Tema | Decisión | Cómo lo hace el sistema |
| --- | --- | --- | --- |
| 1 | **Acabados** (termosellado, bordado, DTF, vinil, parche: +S/5) | No se calculan solos: en el Excel son una línea adicional escrita a mano con cantidad y precio. | Las tarifas `ACABADO` siguen cargadas; la respuesta devuelve una advertencia con la cantidad y Recepción agrega la línea al borrador. |
| 2 | **Arquero** | Recargo propio por prenda de arquero: S/10 en camiseta y S/15 en conjunto (en el Excel: camiseta arquero S/35 frente a S/25, conjunto arquero S/60 frente a S/45). | Tarifa `ADICIONAL` con concepto `ARQUERO_<código del producto>`: `ARQUERO_CAMISETA` 10, `ARQUERO_CAMISETA_SHORT` 15 y `ARQUERO_KIT_COMPLETO` 15 (**supuesto por confirmar**). Un producto sin esa tarifa se cobra al precio base y se avisa. |
| 3 | **Obsequios y muestras** | Precio 0 por defecto, editable. | Tarifas `ADICIONAL` `OBSEQUIO` y `MUESTRA` en 0: se listan como líneas del borrador. Sin tarifa, no se cobran y se avisa. |
| 4 | **Redondeo** | Cada línea a dos decimales. El Excel no redondea y todos sus importes son enteros. | Sin cambios; el IGV no se incluye (D-14). |
| 5 | **XXXL** | Paga lo mismo que XXL. | Recargo de S/6 (antes S/10 en el catálogo). |

## 1b. Contraste con la hoja `CATALOGOS` recibida el 2026-11-05

El equipo entregó de nuevo la hoja `CATALOGOS` como la que se está usando. Se comparó con `catalogo-sublitex.json` (versión 2026-10-23, ajustada por D-33). Nada se modificó en el JSON, el SQL ni el cálculo: solo se registra el resultado.

**Coincide con lo cargado**

| Tema | Valor de la hoja |
| --- | --- |
| Camiseta sola | S/25 |
| Kit completo | S/45 (en el JSON sigue como **precio provisional**) |
| Short solo / Medias / Falda deportiva | S/15 / S/5 / S/25 |
| Banderola | S/25 (en el JSON es tarifa `ADICIONAL`, no producto; ver punto 2.2) |
| Camiseta arquero / conjunto arquero | S/35 / S/60. El JSON los modela como recargo sobre el producto base: +10 (camiseta) y +15 (conjunto), lo que da los mismos totales |
| Recargo de talla | XL +3, XXL +6 |
| Telas | Marathon, Puma, Palmeira +5 por camiseta; Hexagonal +5 por conjunto; Labrada +10 por prenda; Dry Fit, Win Fresh y Nova sin forro sin recargo |
| Cuello | Camisero +10 por camiseta; los demás sin recargo |
| Acabados | Termosellado, bordado, DTF, vinil y parche +5; sublimado y ninguno sin recargo |
| Parámetros | IGV 18 % no incluido, adelanto estándar 50 %, excepcional 40 % con autorización, pedido mínimo 12, validez 7 días, ancho de impresión 1,80 m, impresión S/8 por metro |
| Costos internos | Todos en 0 y «pendientes de completar» (el sistema no los usa, D-14) |

**Difiere con la hoja (sin cambiar)**

| Tema | Hoja recibida | JSON cargado |
| --- | --- | --- |
| Camiseta + short | S/40 | S/45 (D-33, Excel de ventas) |
| Recargo XXXL | S/10 | S/6 (D-33) |

Estos dos valores se dejaron como estaban.

**`PRECIOS.md` (2026-11-05).** Lista de precios al cliente entregada por el equipo. Se aplicó en `catalogo-sublitex.json`:

| Concepto | Antes | Ahora |
| --- | --- | --- |
| `CAMISETA` (camiseta jugador) | S/25 | S/30 |
| `KIT_COMPLETO` (conjunto completo, ya no provisional) | S/45 | S/50 |
| `FALDA` | S/25 | S/30 |
| Acabado `TERMOSELLADO` | +S/5 | +S/7 |
| Acabados `DTF` y `VINIL` | +S/5 | +S/10 |
| `BANDEROLA` | S/25 fija | S/20 por metro lineal (la cantidad son los metros) |
| Tela `NOVA_SIN_FORRO` | sin recargo | +S/5 (tarifa nueva) |
| `ARQUERO_CAMISETA` | +S/10 | +S/5 (para que dé S/35 sobre el polo de S/30) |
| `ARQUERO_KIT_COMPLETO` | +S/15 | +S/10 (para que dé S/60 sobre el conjunto de S/50) |

No se aplicó: los productos nuevos de ese archivo (réplicas, buzos, chaleco, basket, vóley, mangas, medias personalizadas), ni se tocó `ARQUERO_CAMISETA_SHORT` (+S/15), que ese archivo no trae. Los recargos de talla, telas y cuello que ese archivo no menciona siguen igual.

**Efecto en la proforma con diseño N°5 y N°6.** Los precios unitarios del N°5 (camiseta S/25, tela Puma +5, XL +3, bordado +5) coinciden con la hoja; los totales no se verificaron contra el PDF. Los acabados (bordado, termosellado) siguen sin calcularse solos (punto 1 de la sección 1); para que viajen como líneas del documento, la proforma debe llevar la línea que agrega Recepción.

## 2. Supuestos de la carga de catálogos que hay que confirmar

Estos puntos son interpretaciones mías de la hoja. El archivo de carga es un JSON legible: se puede corregir antes de cargar (la carga solo crea, nunca modifica).

1. **Productos de arquero omitidos.** «Camiseta arquero» y «Conjunto arquero» no se cargaron como tipos de producto, por la decisión D-10. Sus precios (35 y 60) quedan sin cargar hasta resolver el punto 2 de la tabla anterior.
2. **Banderola.** En la hoja tiene todos sus componentes en cero. El sistema exige que un tipo de producto tenga al menos un componente mayor que cero (regla R-D09), así que **no se cargó como producto**. Se cargó como tarifa `ADICIONAL` «BANDEROLA» a S/25 para agregarla a mano como ítem. Si debe ser un producto con tallas y diseño, hay que definir qué componente representa.
3. **Falda deportiva.** La hoja la registra con una camiseta (el modelo de la hoja no tiene columna de faldas). Se cargó con `cantidadFaldas = 1` y cero camisetas, y solo con tallas infantiles 6 a 16 (la hoja indica «tallas 6 a 16»). Confirmar.
4. **Tallas por producto.** Todos los productos (camiseta, camiseta + short, kit, short y medias) reciben tallas infantiles (6 a 16) y adultas (S a XXXL). La hoja lista las tallas, pero no dice a qué productos aplica cada una. Las medias con tallas es una suposición.
5. **Recargos de talla.** Solo XL (+3), XXL (+6) y XXXL (+6, igual que XXL desde D-33; antes +10). Las demás tallas no llevan tarifa.
6. **Base de los recargos de tela y cuello**, tomada de las notas de la hoja:
   - Por camiseta: Marathon, Puma y Palmeira (+5) y cuello Camisero (+10).
   - Por conjunto (una vez por prenda): Hexagonal (+5).
   - Por prenda: Labrada (+10).
   Para un kit o una camiseta sola, «por camiseta» y «por conjunto» cobran lo mismo; la diferencia aparece en productos sin camiseta (short solo, medias), donde «por camiseta» no cobra.
7. **Atributos.** Solo `TELA` es obligatorio y crítico para producción (el sistema la busca por ese código exacto). Los demás (`TELA_SHORT`, `CUELLO`, `ACABADO`, `MANGA`, `CORTE`, `RIB_CUELLO`, `RIB_MANGAS`) son opcionales. Si algún otro debe ser obligatorio para cerrar Diseño, hay que indicarlo.
8. **Ubicaciones.** Las prendas con camiseta aceptan pecho, espalda, cuellos y mangas; las que tienen short aceptan short delantero y posterior. La falda y las medias no tienen ubicaciones.
9. **Telas y cuellos sin recargo** (Dry Fit, Win Fresh, Nova sin forro, cuellos redondo, redondo cruzado, V y V cruzado) no tienen tarifa: no cobran recargo.
10. **Modalidades de entrega de la hoja** (Recojo Surquillo, Recojo Gamarra, Motorizado Lima, Agencia a provincia). El sistema solo tiene tres modalidades: recojo en local, envío local y envío a provincia. No se modelaron las sedes.

## 3. Datos de la hoja que el sistema no usa

- **IGV (18 %)**, **costos internos** (tela, confección, termosellado, bordado: todos en cero y «pendientes de completar»), **costo de impresión por metro**, **ancho de impresión (1,8 m)** y **validez de la proforma (7 días)**: el cálculo de IGV, costos, margen y utilidad están fuera del alcance (D-14). El ancho de impresión se registra por nesting.
- **Adelanto estándar 50 %** es el valor por defecto de la proforma. El **adelanto excepcional 40 % «requiere autorización»** no tiene ningún mecanismo de autorización: el sistema acepta cualquier porcentaje entre 0,01 y 100. Hay que decidir si se restringe.
- **Pedido mínimo de 12 unidades.** Regla del sistema anterior; no está en el catálogo de reglas v0.3 y el backend actual no la valida. Confirmar si sigue vigente.
- El **RUC** de la hoja está marcado «dictado por voz»: no se usó.

## 4. Cómo cargar el catálogo

El script crea por la API, como administrador, lo que falta. **Nunca modifica ni borra**: si algo ya existe con datos distintos, lo informa y lo deja igual. Por defecto solo simula.

```bash
cd Backend
export SIPES_API_URL=https://api.ejemplo.pe        # la API a la que se cargará
export SIPES_ADMIN_EMAIL=admin@ejemplo.pe          # una cuenta ADMINISTRADOR
export SIPES_ADMIN_PASSWORD='...'
npm run catalogos:cargar                            # simulación: muestra lo que crearía
npm run catalogos:cargar -- --aplicar               # crea lo que falta
```

- Orden: tipos de producto, tallas, atributos y valores, ubicaciones y su compatibilidad, tarifas.
- Es repetible: una segunda ejecución no crea nada.
- Para cambiar un precio ya cargado no se edita: se crea una tarifa nueva con su fecha de inicio desde la API (`POST /api/catalogos/tarifas`), y las proformas ya emitidas conservan el valor que tenían.
- Los códigos no se pueden editar una vez creados. Conviene revisar `Backend/prisma/datos/catalogo-sublitex.json` antes de aplicar.
- La migración `20261023000000_tarifa_base_calculo` (columna `Tarifa.base`) debe estar aplicada en la base de destino antes de cargar. Aplicada en la base de pruebas de Supabase el 2026-10-23; **no aplicada en la base oficial**.

### Alternativa: cargar con SQL en Supabase

Si no se quiere pasar por la API, `Backend/prisma/datos/catalogo-sublitex.sql` contiene los mismos datos para pegar en el editor SQL de Supabase (rol `postgres`). Solo inserta lo que falta: si un código ya existe lo deja como está, y se puede ejecutar más de una vez. Se genera desde el JSON con `npm run catalogos:sql`; una prueba de integración falla si el SQL queda desactualizado respecto del JSON. Requiere la migración 13. Verificado en PostgreSQL desechable: crea 6 productos, 66 tallas, 8 atributos, 37 valores, 8 ubicaciones, 24 compatibilidades y 21 tarifas, y una segunda ejecución no cambia nada.

Diferencias con la vía API: el SQL no pasa por las validaciones de la API (el archivo ya está verificado) y los identificadores son legibles (`cat_tp_kit_completo`) en vez de los generados por el sistema.

**Base de pruebas de Supabase:** tiene datos de pruebas anteriores. Ya existe el atributo `TELA` con 6 valores de prueba (`DRY_MVJ…`, `MICRO_MVJ…`); el SQL le agrega las 8 telas reales sin tocar esos. Para sacar de las listas los datos de prueba (productos `PRUEBA_…`, esos valores de tela, ubicaciones, tarifas «Kit prueba…» y los usuarios `prueba-…@sublitex.com`) está `Backend/prisma/datos/desactivar-datos-prueba.sql`: desactiva, no borra, y no toca al administrador.

## 5. Lo que ya cubre el cálculo automático

- Producto de cada grupo a su tarifa `PRODUCTO` (el concepto es el código del producto). Si falta la tarifa de un producto usado, se rechaza con un mensaje que lo nombra.
- Recargos de talla, tela y cuello con tarifas `TALLA`, `TELA` y `CUELLO` (el concepto es el código de la talla o del valor). Sin tarifa, no hay recargo.
- La tela y el cuello de cada prenda salen de la excepción de la prenda si existe y, si no, de la configuración del diseño.
- Se calcula solo desde los cierres vigentes de Diseño y Lista; si cambian mientras se calcula, se rechaza con `409` y se repite.
- Solo cuentan las prendas de `tipoPrenda` `VENTA`.
- El resultado es un borrador editable; cada ítem congela su tarifa.
