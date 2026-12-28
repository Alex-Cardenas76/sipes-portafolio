# Reglas del pedido: mínimos, tela, regalo, mangas y banderola

> **Actualización 2026-11-11 (D-62).** El mínimo de 12 prendas por tela para camisetas y conjuntos **ya no rige**: un pedido pequeño (por ejemplo 6 camisetas) se puede cerrar. Siguen vigentes el mínimo de mangas (25 pares), shorts (20), faldas (20) y medias (25), y el complemento de 2 unidades en otra tela. Los 12 productos siguen siendo el umbral para acordar un regalo.

> **Reemplazado el 2026-11-11 por el acuerdo de pedido (D-56 y D-57 de `DECISIONES.md`).** Lo que este documento dice del **regalo** como paquete de tres cosas que se activa con `pideRegalo`, de la **banderola más grande cobrada por centímetro**, de `banderolaRegaloLargoCm` y `banderolaRegaloAnchoCm`, de la **entrega del regalo con `cintaEntregada` y `banderolaEntregada`** y de las **docenas del regalo** (secciones 4, 9 y 14 en lo que toca al regalo) **ya no rige**. Vigente: el regalo se acuerda por tipo y cantidad con `GET/PUT /api/pedidos/:pedidoId/regalos`, hasta uno por cada 12 productos de venta (cada prenda de venta cuenta uno, conjuntos incluidos); la banderola de regalo mide siempre 180 x 100 cm; la entrega registra cantidades. Leer `MENSAJE_FRONTEND_ACUERDO_PEDIDO.md` (raíz del proyecto). Siguen vigentes los mínimos por tela, las mangas y la tela del pedido.



**Estado (2026-11-06): reglas de negocio confirmadas; backend implementó los datos, la validación al cerrar la Lista y el cálculo de la proforma. Las mangas en Producción no necesitan cambios de modelo (ver la nota de Producción más abajo). Falta aplicar la migración a las bases de Supabase.** Este documento recoge lo que dijo el negocio para que backend, frontend, diseño y producción lo entiendan igual. Reemplaza a D-31, D-35 y R-D12 (mínimo de 12 «por grupo»), que ya no se validan.

Cómo leer este documento: la sección 1 explica las palabras; las secciones 2 a 8 son las reglas; la 9 son ejemplos para comprobar que se entendió; la 10 compara con el sistema actual; la 11 lista lo que sigue sin confirmar; la 12 resume el trabajo de backend; **la 13 dice qué debe hacer el frontend**.

> **Para el frontend:** este es el único documento que necesitan. Las menciones a `DECISIONES.md`, `ESTADO_PROYECTO.md`, archivos `.ts` y funciones SQL son referencias internas de backend: pueden ignorarlas. Todo lo que necesitan saber está aquí, y lo que deben hacer está en la sección 13.

---

## 1. Vocabulario

| Palabra | Qué significa aquí |
| --- | --- |
| **Pedido** | Lo que compra un cliente. Puede tener varios grupos. |
| **Grupo** | Subconjunto del pedido (por ejemplo, un salón o un equipo). Cada grupo puede tener su propio diseño. **El número de grupos no importa.** |
| **Prenda suelta** | Una camiseta (polo) que se vende sola, no como parte de un conjunto. |
| **Conjunto** | Camiseta más short, o camiseta más falda. **Cuenta como 1**, no como 2 piezas. |
| **Tela** | El material de la prenda (Microfibra, Puma, Marathon, Palmeira, Nova…). Se elige **por pedido**. |
| **Producto principal** | El producto que cumple su mínimo en el pedido: las camisetas (12 por tela) o las mangas (25 pares). |
| **Complemento** | El otro producto, cuando va en poca cantidad junto al principal. |
| **Regalo** | El paquete que se da en pedidos de camisetas: camisetas de regalo, cinta de capitán y banderola. |
| **Mangas** | Manga para el sol, se vende por **par**. |

---

## 2. Mínimo del pedido

### 2.1 Camisetas y conjuntos: 12 por tela

- El mínimo es de **12 prendas por tela**, contadas en todo el pedido.
- **No importa cuántos grupos haya ni qué tamaño tenga cada uno.** Un grupo puede tener 3 prendas, otro 2 y otro 7: mientras sumen 12 en la misma tela, el pedido es válido.
- **No importa cuántos diseños haya.** Doce diseños distintos con una prenda cada uno, en la misma tela, es válido.
- **Un conjunto cuenta como 1**, lleve short o lleve falda. No se cuenta por piezas.
- **Los shorts y las faldas short sueltos también suman en la tela** (D-47), siempre que el pedido tenga al menos una camiseta suelta o un conjunto. Llevan la tela de la prenda (excepción, diseño o tela del pedido), igual que las camisetas. Ejemplo: 3 polos, 4 conjuntos y 5 shorts de Puma suman 12 en Puma; si luego el cliente añade polos en Dry Fit, esa tela necesita sus propias 12. Las medias no suman.
- **El arquero cuenta como una de las 12.** Ejemplo: 11 jugadores más el arquero suman 12. El arquero se cobra con su precio (sección 6).
- Si el pedido usa **dos telas, cada una necesita sus 12** como mínimo.

### 2.2 Mangas: 25 pares

- El mínimo de mangas es de **25 pares** por pedido.

### 2.2.1 Short, falda y medias vendidos solos

Cuando se venden solos (sin camiseta) cada producto tiene su propio mínimo, contado en todo el pedido y sin importar la tela:

| Producto | Mínimo |
| --- | --- |
| Short solo | 20 unidades |
| Falda short sola | 20 unidades (confirmado por el dueño el 2026-11-07) |
| Medias | 25 pares |

Cualquiera de ellos puede ser el producto principal del pedido. Por debajo de su mínimo solo se admiten como **complemento** de un producto principal, con al menos 2 unidades, la misma regla que las mangas en otra tela (confirmado por el dueño el 2026-11-07).

**Excepción (D-47, 2026-11-07):** si el pedido tiene al menos una camiseta suelta o un conjunto, los shorts y las faldas short **dejan de ser un producto aparte**: suman en las 12 de su tela y se les exige tela, como a una camiseta. El mínimo propio de 20 solo rige cuando el pedido no tiene camisetas ni conjuntos. Un polo con once shorts de la misma tela alcanza las 12. Las medias nunca suman en la tela, no se les exige tela y siguen con su mínimo de 25 pares o con la regla del complemento.

### 2.3 Mangas y camisetas en el mismo pedido

Las mangas y las camisetas **sí se pueden mezclar** en un pedido. La regla es simétrica:

- Hay un **producto principal** que cumple su propio mínimo: 12 camisetas por tela, o 25 pares de mangas.
- El otro producto es **complemento** y puede ir en **cualquier cantidad** (3 mangas, 4 mangas, 2 camisetas, 6 camisetas…).
- Si el principal no cumple su mínimo, el pedido no es válido.

| Pedido | Producto principal | Complemento |
| --- | --- | --- |
| Camisetas con 12 o más por tela | Camisetas | Mangas, cualquier cantidad |
| 25 pares de mangas o más | Mangas | Camisetas, cualquier cantidad |

**La tela del complemento:**

- Por defecto es **la misma tela** que la del producto principal.
- Si el cliente quiere el complemento en **otra tela**, necesita **al menos 2 unidades** de esa tela. Con 1 sola unidad se rechaza.

Ejemplo: pedido de 25 pares de mangas en Microfibra, más 4 camisetas. Las 4 camisetas van en Microfibra. Si el cliente las quiere en Puma, debe pedir al menos 2 camisetas en Puma (con 4 sirve; con 1 no).

---

## 3. La tela

- **La tela es un dato del pedido.** El cliente la elige una vez, al pedido, y todas las prendas la llevan.
- Casi todos los pedidos usan **una sola tela**; una segunda tela es la excepción.
- Una segunda tela de camisetas necesita sus propias 12 (sección 2.1).
- Las **mangas también llevan tela**, la del pedido (se deduce de la regla 2.3, que habla de «la misma tela que las mangas»).

---

## 4. Regalo

El regalo es un **paquete** de tres cosas, **por pedido**:

1. **Camisetas de regalo:** una por cada docena de prendas que suman (camisetas sueltas, shorts y faldas short). La camiseta de regalo es **opcional**: la cantidad es un tope, no una obligación.
2. **Cinta de capitán:** una.
3. **Banderola:** una, de 1.8 m de largo por 1 m de ancho.

### 4.1 Cuándo corresponde

- **Suman para la docena** (D-47): las camisetas sueltas, los shorts y las faldas short de venta. Hacen falta **12 o más** en el pedido. No hace falta que haya camisetas: 20 shorts solos también llevan regalo (la cinta y la banderola).
- Se cuentan **por pedido**, sumando todas las telas.
- **Los conjuntos y las medias no suman.** Un pedido solo de conjuntos no lleva ningún regalo, y 12 conjuntos más 5 shorts tienen solo 5 que suman, así que tampoco.
- **El regalo se pide.** Es «todo o nada»: o el cliente lleva el paquete completo, o no lleva ninguno de sus tres componentes gratis.
- **Dónde se registra:** en el **pedido** (sí o no) y en la **Lista** (el detalle de la camiseta de regalo: talla y diseño).

### 4.2 Cuántas camisetas de regalo

Una por docena de prendas que suman (camisetas sueltas, shorts y faldas short), contadas en todo el pedido:

| Prendas que suman | Camisetas de regalo |
| --- | --- |
| 12 a 23 | 1 |
| 24 a 35 | 2 |
| 36 a 47 | 3 |

- Con 24 camisetas repartidas en dos telas (12 y 12, o 18 y 6…), el regalo son 2 camisetas.
- La cinta de capitán y la banderola **siguen siendo una sola por pedido**, sin importar cuántas docenas haya.

### 4.3 La camiseta de regalo

- Casi siempre lleva **el mismo diseño** del pedido. El cliente **elige la talla**.
- Es una prenda como cualquier otra (`tipoPrenda: "OBSEQUIO"`): **lleva nombre, número, talla y diseño**, porque se fabrica de verdad.
- **No cuenta** para el mínimo de 12 ni para la **cantidad contratada** del grupo (D-48): la cantidad contratada se compara solo con las prendas de venta, así que 12 contratadas más 1 de regalo no exigen justificación. Las muestras se tratan igual.
- Puede ir con un participante propio (por ejemplo, «Regalo») o asignada a una persona existente; los participantes no se comparan con la cantidad contratada.
- La camiseta es gratis, pero **paga el recargo de talla** si pasa de L, igual que cualquier prenda:

| Talla | Recargo |
| --- | --- |
| S a L | Gratis |
| XL | S/3 |
| XXL | S/6 |
| XXXL | S/10 |

Con más de una camiseta de regalo, **el recargo se cobra por cada una según su talla**.

### 4.4 Excepción comercial

Si un cliente duda en comprar, se le puede dar **una camiseta de regalo aunque no haya pedido el paquete**, como forma de persuadirlo. Es una concesión del vendedor. No lleva cinta ni banderola.

### 4.5 Registro de la entrega del regalo (D-48)

Si el pedido pide regalo (`pideRegalo`), hay que **registrar qué salió** antes de poder marcarlo como entregado. Lo hacen Recepción, Administrador y Despacho con `PUT /api/pedidos/:pedidoId/entrega/regalo`:

- `camisetasEntregadas` (entero, 0 o más; no puede superar las camisetas de regalo registradas en la Lista), `cintaEntregada`, `banderolaEntregada` y `observaciones`.
- Si no salió nada del regalo, se registra igual con 0, sin cinta ni banderola y una observación con el motivo; así siempre queda constancia.
- Se puede corregir mientras el pedido no esté entregado.
- Sin ese registro, `POST /api/pedidos/:pedidoId/entregar` responde 409 («Registre la entrega del regalo antes de marcar el pedido como entregado.»). Si el pedido no pide regalo no se exige nada y registrarlo responde 409.
- `GET /api/pedidos/:pedidoId/entrega/regalo` devuelve lo esperado (camisetas que corresponden, camisetas registradas, largo de la banderola), lo entregado, y `pendiente`.

Antes de la entrega, el avance del regalo se ve en `GET /api/pedidos/:id/resumen-produccion` (bloque `regalo`), y el diagnóstico de cierre de la Lista avisa con `REGALO_PENDIENTE` (campo `avisos`, sin bloquear) cuando faltan camisetas de regalo por registrar.

### 4.6 Banderola más grande

- Con regalo, la banderola incluida mide **1.8 m de largo por 1 m de ancho**.
- Si el cliente la quiere **más larga o más ancha**, **paga la banderola completa**, no solo el excedente. El precio depende **solo del largo**: **S/20 por metro lineal, es decir S/0.20 por centímetro, sin redondear**. El ancho se guarda en `banderolaRegaloAnchoCm` (máximo 10 m, sin mínimo) y también hace que se cobre.
- La camiseta y la cinta de capitán **siguen siendo gratis**; solo se paga la banderola.

| Largo pedido | Precio |
| --- | --- |
| 1.8 m × 1 m (la del regalo) | Gratis |
| 1.8 m × 2 m | S/36 |
| 2 m × 1 m | S/40 |
| 2.5 m × 1 m | S/50 |
| 4 m × 2 m | S/80 |

---

## 5. Si el cliente no pide el regalo

| Producto | Precio |
| --- | --- |
| Cinta de capitán | **S/45** |
| Banderola | **S/20 por metro lineal** (S/0.20 por cm, sin redondear) |
| Camiseta de regalo | No hay (salvo la excepción comercial de 4.4) |

Una banderola de 1.8 m cuesta S/36; una de 2.5 m, S/50.

---

## 6. Arquero

- **Conjunto de arquero:** S/60 (camiseta manga larga más short).
- **Camiseta de arquero:** S/35 (camiseta manga larga).
- El arquero **cuenta como una prenda de las 12** del mínimo.
- **Arquero de manga corta (2026-11-07):** no paga el recargo de arquero y se cobra como el producto normal (por ejemplo, el conjunto a S/45). La manga se toma de la excepción de la prenda y, si no hay, de la configuración del diseño (atributo `MANGA`, valor `CORTA`). Si la manga no está configurada, se cobra el recargo como antes.
- Estos precios ya coinciden con el catálogo actual (conjunto S/50 más recargo de arquero S/10; camiseta S/30 más recargo S/5). **No cambia ningún importe.**

---

## 7. Mangas

| Dato | Regla |
| --- | --- |
| Precio | **S/10 el par** |
| Mínimo | **25 pares** cuando son el producto principal (sección 2.2) |
| Diseño | Pueden llevar diseño |
| Tela | Llevan la tela del pedido |
| Tallas | De **S a L** las comunes. Las grandes llevan el mismo recargo que los polos: XL S/3, XXL S/6, XXXL S/10 |
| Producción | **Entran en el archivo TIF** |
| Piezas | **Cada par son 2 piezas**, izquierda y derecha, para el nesting |
| Medidas | Las define **Diseño** |

---

## 8. Cuándo se valida

- Las reglas de mínimos se validan **al cerrar la Lista**.
- Se asume que **bloquea** el cierre (el negocio dijo «al cerrar la Lista»; no se aclaró si solo avisa).
- La proforma que se envía por chat al comienzo, para que el cliente cotice con su gente, es una **estimación** que hace el equipo comercial por WhatsApp. **No se integra al sistema.** La proforma del sistema se genera después, con la Lista y el Diseño cerrados.

---

## 9. Ejemplos para comprobar la comprensión

| # | Pedido | ¿Válido? | Por qué |
| --- | --- | --- | --- |
| 1 | Grupo 1: 3 conjuntos varón (diseño A); grupo 2: 2 polos (diseño B); grupo 3: 7 conjuntos mujer (diseño H). Misma tela. | Sí (12) | Se cuentan 3 + 2 + 7 = 12; el conjunto vale 1. |
| 2 | 12 diseños distintos, 1 prenda cada uno, misma tela. | Sí | El mínimo es por tela, no por diseño ni por grupo. |
| 3 | 11 jugadores y el arquero, misma tela. | Sí (12) | El arquero cuenta entre las 12. |
| 4 | 15 camisetas Microfibra y 4 camisetas Dry-fit. | **No** | La segunda tela de camisetas necesita 12. |
| 5 | 15 camisetas Microfibra y 12 camisetas Puma. | Sí | Cada tela llega a 12. |
| 6 | 12 camisetas y 3 pares de mangas, misma tela. | Sí | Camisetas principal; mangas complemento. |
| 7 | 12 camisetas Microfibra y 3 pares de mangas Puma. | Sí | El complemento en otra tela necesita 2 unidades como mínimo y aquí hay 3 pares. |
| 8 | 12 camisetas Microfibra y 1 par de mangas Puma. | **No** | Una sola unidad en otra tela se rechaza. |
| 9 | 25 pares de mangas y 6 camisetas, misma tela. | Sí | Mangas principal; camisetas complemento. |
| 10 | 6 camisetas y 2 pares de mangas. | **No** | Ningún producto cumple su mínimo. |
| 11 | 12 conjuntos, sin camisetas sueltas. | Sí, **sin regalo** | Los conjuntos no dan regalo. |
| 12 | 24 camisetas en dos telas (12 y 12), con regalo. | Sí | Regalo: **2 camisetas**, 1 cinta, 1 banderola. |
| 13 | Con regalo, camiseta de regalo talla XL. | Sí | La camiseta es gratis, paga S/3 de recargo de talla. |
| 14 | Con regalo, banderola de 3 m. | Sí | Banderola S/60; la camiseta y la cinta siguen gratis. |
| 15 | Sin regalo, banderola de 2.5 m y cinta. | Sí | Banderola S/50, cinta S/45. |

---

## 10. Qué choca con el sistema actual

Verificado en el código y la documentación al 2026-11-06:

- **Mínimo por grupo.** `MINIMO_PRENDAS_POR_GRUPO = 12` en `Backend/src/core/utils/reglas-comerciales.ts`; D-31, D-35 y R-D12 exigen 12 prendas **por grupo** al crear o editar el grupo. Es lo contrario de esta regla: el ejemplo 1 hoy se rechazaría.
- **Tela.** Hoy es un atributo por prenda (excepciones de prenda). Nada exige una sola tela por pedido ni un mínimo por tela.
- **XXXL.** El catálogo tiene **S/6** («igual que XXL», D-33). El negocio dice **S/10** para todo (polos y mangas). Hay que cerrar la tarifa vieja y cargar la nueva.
- **Arquero.** Ya coincide (ver sección 6).
- **Banderola.** El catálogo ya tiene S/20 por metro lineal. La proforma la trata hoy como una línea manual de cantidad 1 con el total calculado.
- **Obsequio y muestra.** Hoy existen como ítems adicionales en la proforma; no hay lógica de «una camiseta por docena» ni de cinta o banderola de regalo.

Verificado en la lectura del código (2026-11-06):

- **Cinta de capitán y mangas:** no existen en el catálogo. Hay que cargarlas. «Manga» en el catálogo actual es un atributo de la prenda (tipo de manga), no un producto.
- **Tela:** es el atributo `TELA`. Cada prenda la recibe de la configuración de su Diseño o de una excepción por prenda. `Pedido` no tiene campo de tela: la «tela del pedido» es un dato nuevo y hay que definir cómo se relaciona con la configuración de cada Diseño.
- **Mínimo por grupo:** solo está en los DTO de crear y editar grupo (`create-grupo.dto.ts`, `update-grupo.dto.ts`). Quitarlo es sencillo. La validación por tela al cerrar la Lista no existe y es código nuevo.
- **Producto:** cada grupo tiene un solo tipo de producto. Las mangas serían un tipo de producto nuevo con sus tallas, y su unidad es el par.
- **Producción:** la preparación por partes ya funciona con rectángulos que Diseño registra durante EN_DISENO (tela, ancho, largo; tipo `TELA` o `RIB`) y el nesting los coloca. Las mangas se registran como partes `TELA` en la tela de las mangas, una por cada pieza o bloque de piezas que Diseño defina (2 piezas por par). No hay campo nuevo. Decidido el 2026-11-06: las medidas las carga Diseño en la preparación.

---

## 11. Lo que sigue sin confirmar

Confirmado por el dueño el 2026-11-07: la segunda tela de mangas como producto principal necesita sus 25 pares; el cierre de la Lista **bloquea**; las mangas pagan el recargo de tela; short solo 20, falda short sola 20 y medias 25 pares; short, falda o medias sueltos por debajo de su mínimo valen como complemento con 2 o más unidades.

1. **Ancho de la banderola.** Se cobra por largo (metro lineal). No se dijo qué pasa si el cliente pide más de 1 m de ancho.
2. **Cinta y banderola sin regalo.** No se dijo si hay un límite de cuántas puede comprar un cliente.
3. **«Documento de confirmación».** No se aclaró si es la proforma actual del sistema u otro documento distinto. Esto decide si cambia el flujo de la proforma.

---

## 12. Qué haría falta implementar (resumen, sin código)

1. Registrar las decisiones nuevas y reemplazar D-31, D-35 y R-D12.
2. Datos: tela del pedido (con segunda tela), «pide regalo» en el pedido, detalle de la camiseta de regalo en la Lista, y en el catálogo la cinta de capitán, las mangas y el nuevo XXXL.
3. Validación al cerrar la Lista: mínimo por tela, regla de principal y complemento, y quitar el mínimo por grupo.
4. Cálculo de la proforma: camisetas de regalo por docena, cinta y banderola como regalo o cobradas, banderola grande por centímetro, y línea de mangas.
5. Mangas con diseño, tallas y TIF: sus dos piezas por par en la preparación y el nesting.
6. Pruebas, contrato, guía del frontend y migración (la migración no se aplica a ninguna base sin orden expresa).

---

## 13. Qué debe hacer el frontend

### 13.1 Estado de esto hoy

- **Backend ya implementó** (2026-11-06): la tela del pedido, el «pide regalo» con el largo de la banderola, la validación de los mínimos al cerrar la Lista, el quitar el mínimo de 12 por grupo, el producto de mangas en el catálogo y el cálculo de la proforma con regalo y mangas. Los campos y errores exactos están en la **sección 14**.
- **Todavía no está desplegado.** El servidor real no tiene estos cambios hasta que backend despliegue, y las bases de Supabase aún no tienen la migración. Pueden construir contra el `openapi.json` del repositorio, no contra el servidor desplegado.
- **Producción:** las mangas usan la preparación por partes existente. Corregido: las telas del pedido que exige la preparación ahora incluyen la tela por defecto del pedido, así que una Lista de mangas sin tela por diseño también pide su parte `TELA`.
- **Mientras el servidor desplegado siga sin estos cambios**, no se puede probar contra él; construyan contra el `openapi.json`.

### 13.2 Qué pueden hacer ya

1. **Leer este documento completo** y comprobar con los **quince ejemplos de la sección 9** que entienden las reglas igual que backend.
2. **Construir todas las pantallas de la sección 13.3** contra el contrato de la **sección 14** y el `openapi.json` del repositorio (`docs/ia/contrato-api-completo/openapi.json`, 134 rutas). Corran `npm run api:tipos` con ese archivo.
3. **Revisar la sección 11** (puntos sin confirmar). Si alguno afecta a una pantalla, díganselo a backend.

### 13.3 Qué deben construir

Los campos exactos están en la **sección 14**.

| # | Pantalla o cambio | Qué debe permitir | Reglas que debe reflejar |
| --- | --- | --- | --- |
| 1 | **Formulario de grupos** | Crear y editar un grupo **sin mínimo de 12** (basta 1 o más, sección 14.3). | El mínimo ya no es por grupo (sección 2.1). El aviso del mínimo pasa a mostrarse a nivel de pedido. |
| 2 | **Tela del pedido** | Elegir **una tela por pedido** con `telaValorId` (sección 14.1), y opcionalmente **una segunda tela** por diseño o excepción de prenda. | Una segunda tela necesita sus propias 12 prendas (sección 3). Las prendas heredan la tela del pedido. |
| 3 | **Aviso del mínimo al cerrar la Lista** | Mostrar los textos de `incumplimientos` del 409 (sección 14.2). | Mínimo de 12 **por tela**; conjunto cuenta 1; arquero cuenta entre las 12. Con mangas, la regla de principal y complemento (sección 2.3). **Bloquea** el cierre. |
| 4 | **«Pide regalo»** | Un sí o no en el **pedido** (`pideRegalo`). Solo debe estar disponible si hay 12 o más camisetas sueltas. | Todo o nada; un pedido solo de conjuntos no lleva regalo (sección 4.1). |
| 5 | **Camiseta de regalo en la Lista** | Registrar la talla y el diseño de cada camiseta de regalo como prenda `tipoPrenda: "OBSEQUIO"` (sección 14.4). | Una por cada docena de camisetas sueltas (sección 4.2). No cuenta para el mínimo. Paga el recargo de talla si pasa de L (sección 4.3). |
| 6 | **Cinta y banderola** | Con regalo: mostrar que van incluidas y permitir `banderolaRegaloLargoCm` mayor que 180. Sin regalo: poder agregar cinta y banderola con su precio. | Banderola grande se paga completa a S/0.20 por cm; la camiseta y la cinta siguen gratis (sección 4.5). Sin regalo: cinta S/45 y banderola S/20 por metro (sección 5). |
| 7 | **Mangas** | Cargar pares por talla (S a XXXL) con el producto `MANGA_SOL`, con diseño y la tela del pedido. | S/10 el par; mínimo 25 pares si son el producto principal; complemento con la tela del principal o con mínimo 2 unidades en otra tela (sección 2.3). Recargo de talla XL S/3, XXL S/6, XXXL S/10 (sección 7). |
| 8 | **Documento de la proforma** | Mostrar las líneas que traiga `GET /api/proformas/:id/documento`: camisetas de regalo a precio cero, cinta, banderola y mangas. | Los importes los calcula siempre el backend; el frontend no los recalcula. Detalle en `PROFORMA_DOCUMENTO_FRONTEND.md`. |

### 13.4 Lo que **no** deben hacer

- **No calculen precios ni mínimos en el frontend.** Pueden mostrar avisos para ayudar al usuario, pero la decisión final la toma el servidor, que rechaza lo que no cumple.
- **No integren la proforma temprana.** La estimación para que el cliente cotice se hace por WhatsApp y queda fuera del sistema (sección 8).
- **No prueben contra el servidor desplegado** hasta que backend avise: todavía no tiene estos cambios.

### 13.5 Si algo no cuadra

Si algo de este documento les parece contradictorio o incompleto, pregunten a backend antes de construir. Los textos de `incumplimientos` ya vienen redactados; muéstrenlos tal cual.

---

## 14. Contrato disponible en backend (2026-11-06)

Todo esto está en el `openapi.json` del repositorio (`docs/ia/contrato-api-completo/openapi.json`) y probado contra una base PostgreSQL desechable. No está desplegado.

### 14.1 Pedido: tela y regalo

`POST /api/pedidos` y `PATCH /api/pedidos/:id` aceptan estos campos nuevos, todos opcionales:

| Campo | Tipo | Significado |
| --- | --- | --- |
| `telaValorId` | texto; en `PATCH` también `null` | Id del valor del atributo `TELA` (se obtiene de `GET /api/catalogos/atributos`). Es la tela principal del pedido. |
| `pideRegalo` | verdadero o falso | El cliente pide el paquete de regalo. Por defecto falso. |
| `banderolaRegaloLargoCm` | entero de 180 a 1000; en `PATCH` también `null` | Largo en cm de la banderola de regalo. `null` o sin enviar significa la estándar de 180. Solo se acepta si el pedido pide regalo. |
| `banderolaRegaloAnchoCm` | entero de 1 a 1000; en `PATCH` también `null` | Ancho en cm de la banderola de regalo. `null` o sin enviar significa la estándar de 100. Un ancho mayor a 100 o un largo mayor a 180 se cobra completo. Solo con regalo. |
| `indicacionesCliente` | texto de hasta 4000; en `PATCH` también `null` | Indicaciones que se imprimen en la confirmación. Se pueden cambiar hasta que la confirmación esté firmada (después, **409**). |

La respuesta de los pedidos (`GET`, `POST`, `PATCH`, listados y detalle) trae ahora cinco campos más:

| Campo | Tipo |
| --- | --- |
| `tela` | `{ id, codigo, etiqueta }` o `null` |
| `pideRegalo` | verdadero o falso |
| `banderolaRegaloLargoCm` | número o `null` |
| `banderolaRegaloAnchoCm` | número o `null` |
| `indicacionesCliente` | texto o `null` |

Reglas y errores:

- `telaValorId` debe ser un valor activo del atributo `TELA`; si no, **400**.
- El largo de la banderola sin `pideRegalo` verdadero responde **400**. Al poner `pideRegalo` en falso, el largo se borra solo.
- Con la **Lista cerrada** no se pueden cambiar `telaValorId`, `pideRegalo` ni el largo: responde **409** («reábrala»). Los demás datos del pedido se siguen editando.

Cada prenda toma su tela en este orden: la excepción de la prenda, luego la configuración de su diseño y, si no hay ninguna, la tela del pedido.

### 14.2 Cerrar la Lista: los mínimos

`POST /api/pedidos/:pedidoId/bloques/LISTA/cerrar` y `POST /api/publico/lista/:token/confirmar` validan los mínimos del documento (secciones 2 a 4). Si no se cumplen responden **409** con este cuerpo:

```json
{
  "statusCode": 409,
  "message": "La Lista no cumple los mínimos del pedido.",
  "error": "Conflict",
  "incumplimientos": [
    "La tela Dry Fit tiene solo 4 prendas; una segunda tela necesita al menos 12."
  ]
}
```

`incumplimientos` es una lista de textos ya redactados para el usuario; el frontend puede mostrarlos tal cual. Los mensajes posibles:

- El pedido no alcanza el mínimo: 12 prendas en una misma tela (camisetas, conjuntos y, si hay camisetas, shorts y faldas), 25 pares de mangas, 20 shorts, 20 faldas o 25 pares de medias.
- Hay solo N shorts (faldas, pares de medias); un complemento necesita al menos 2.
- La tela X tiene solo N prendas (o pares de mangas); una segunda tela necesita al menos 12 (o 25).
- La tela X tiene solo N prendas (o pares de mangas); un complemento en otra tela necesita al menos 2.
- Hay N prendas sin tela definida; elija la tela del pedido o la del diseño.
- El regalo exige al menos 12 prendas entre camisetas sueltas, shorts y faldas; un pedido solo de conjuntos no lleva regalo.
- El pedido tiene N camisetas de regalo y le corresponden M.

Qué cuenta: solo las prendas de venta. Los obsequios y las muestras no suman. Los shorts y las faldas short suman en la tela cuando el pedido tiene camisetas o conjuntos; si no, tienen su propio mínimo (sección 2.2.1). Las medias nunca suman en la tela. Una camiseta suelta es la camiseta sin short, medias ni falda; todo lo demás con camiseta es conjunto.

### 14.3 Grupos

`POST /api/pedidos/:pedidoId/grupos` y `PATCH /api/grupos/:id` ya no exigen 12 en `cantidadContratada`: basta un entero de 1 o más. El mínimo se valida por tela al cerrar la Lista. Desde D-48 la cantidad contratada se compara solo con las prendas de **venta**: los obsequios y las muestras no exigen justificación (diagnóstico, cierre y `cantidadReal` del snapshot).

### 14.4 Regalo y mangas en la Lista

- **Camiseta de regalo:** es una prenda normal con `tipoPrenda: "OBSEQUIO"` en `POST /api/prendas` (con su talla y diseño). No cuenta para el mínimo. Cuántas corresponden: una por docena de prendas que suman (camisetas sueltas, shorts y faldas short); si hay más, el cierre responde 409. La entrega se registra con `PUT /api/pedidos/:pedidoId/entrega/regalo` (sección 4.5).
- **Mangas:** producto `MANGA_SOL` («Manga para el sol (par)»), con tallas S, M, L, XL, XXL y XXXL. Cada prenda es un par.

### 14.5 Catálogo

Se cargan en `catalogo-sublitex.json` y `.sql` (cargas desde cero): producto `MANGA_SOL`, tarifa de producto `MANGA_SOL` a S/10, tarifa `CINTA_CAPITAN` (S/45, para venderla sin regalo) y la tarifa de talla `XXXL` a S/10. **Una base que ya tiene el catálogo no cambia sola:** hay que cerrar la tarifa vieja del XXXL y crear la nueva (lo hace backend con tu orden).

### 14.6 Proforma automática y documento

La proforma automática (`POST /api/pedidos/:pedidoId/proformas/automatica`) ahora tiene en cuenta:

- **Tela del pedido** como tela por defecto de las prendas.
- **Camisetas de regalo:** salen como líneas «Obsequio» a precio cero, y su recargo de talla (XL S/3, XXL S/6, XXXL S/10) en una línea aparte: «Recargo XL camiseta de regalo».
- **Cinta y banderola de regalo** (si el pedido pide regalo): «Cinta de capitán (regalo)» y «Banderola de regalo (1.8 m)» a precio cero.
- **Banderola más grande:** una sola línea «Banderola de 3 m», cantidad 1, con el precio total a S/0.20 por cm (3 m = S/60). La cinta y la camiseta siguen a precio cero.
- **Mangas:** el producto cuesta S/10 por par, más el recargo de talla. Sí pagan el recargo de la tela, a razón de un par por unidad (por ejemplo, Puma +S/5 por par).
- **Advertencias** (en la respuesta, junto a la proforma): si pide regalo y la Lista no registra camisetas de regalo, o si faltan las tarifas del regalo.

`GET /api/proformas/:id/documento` entrega esas líneas como cualquier otra. El frontend las dibuja tal cual vienen: no recalcula ningún importe.

Sin regalo, la cinta (S/45) y la banderola (S/0.20 por cm) no se agregan solas: Recepción las añade como ítems de la proforma a mano.

### 14.7 Lo que sigue pendiente

- **Producción con mangas:** sin modelo nuevo; Diseño registra las partes `TELA` de las mangas en la preparación. No hay validación de cuántas piezas se registran (2 por par): queda a criterio de Diseño.
- **Migración `20261106000000_reglas_pedido_minimos`** en las bases de Supabase: no aplicada.
- **Puntos sin confirmar** de la sección 11.
