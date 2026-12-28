# Proforma como documento: guía para el frontend

Estado al 2026-11-05. El frontend genera el PDF con el diseño de las proformas N°5 y N°6; el backend entrega los datos ya armados y recibe el archivo al emitir (D-37, D-38 y D-39 en `DECISIONES.md`).

**Estado del despliegue:** la migración `20261105000000_proforma_documento` y los datos de la empresa están aplicados en la base de pruebas de Supabase. El backend con estos cambios **aún no está desplegado** y la base oficial no tiene nada de esto. El contrato (`contrato-*`) no está regenerado: para los tipos, usar el Swagger del servidor desplegado.

## 1. Lo que cambia respecto a supuestos anteriores

- El catálogo ya se cargó en la base de pruebas con los precios de `PRECIOS.md`: camiseta 30, conjunto completo 50 (es `KIT_COMPLETO`), falda 30, termosellado 7, DTF y vinil 10, tela Nova 5.
- Camiseta + short se queda en S/45: la lista nueva no lo trae.
- Arquero es un recargo sobre el producto base, no un producto. Réplica, buzo, chaleco, basket y vóley no están cargados.
- El IGV no sale de los parámetros del catálogo sino de la configuración de la empresa: 18 %, no incluido. No se suma nunca: `total` es siempre igual a `subtotal`.
- La banderola va como una línea manual de cantidad 1 con el total ya calculado (N°6: 1 × S/60). La cantidad sigue siendo entera.
- Los porcentajes son texto con dos decimales (`"50.00"`), no números.

## 2. `GET /api/proformas/:id/documento`

- Roles: administrador y recepcionista.
- En BORRADOR devuelve los datos vigentes de la empresa y `numeroCotizacion: null`.
- Desde GENERADA devuelve lo congelado al emitir, aunque la empresa cambie sus datos después.
- Errores: 401, 403, 404 (proforma inexistente) y 409 (la empresa no tiene datos configurados).

Ejemplo con la estructura de N°5 a los precios actuales:

```json
{
  "numeroCotizacion": "05",
  "numeroCotizacionPropuesto": null,
  "codigoPedido": "SUB-000019",
  "version": 1,
  "fecha": "2026-09-11",
  "cliente": { "nombre": "Primera cuadrilla del señor de los Milagros de San Vicente de Cañete", "documento": "20123456789" },
  "servicio": "Diseño y confección de camisetas personalizadas",
  "diseno": { "texto": "Diseño según modelo aprobado por Whatsapp", "canalAprobacion": "WHATSAPP" },
  "lineas": [
    { "tipo": "PRODUCTO", "descripcion": "Camisetas", "cantidad": 18, "precioUnitario": "30.00", "subtotal": "540.00",
      "desglose": [ { "etiqueta": "S", "cantidad": 1 }, { "etiqueta": "L", "cantidad": 6 }, { "etiqueta": "XL", "cantidad": 7 }, { "etiqueta": "XXL", "cantidad": 4 } ] },
    { "tipo": "RECARGO", "descripcion": "Tela Puma", "cantidad": 18, "precioUnitario": "5.00", "subtotal": "90.00", "desglose": [] },
    { "tipo": "ADICIONAL", "descripcion": "Bordado", "cantidad": 18, "precioUnitario": "5.00", "subtotal": "90.00", "desglose": [] },
    { "tipo": "RECARGO", "descripcion": "Recargo XL", "cantidad": 7, "precioUnitario": "3.00", "subtotal": "21.00", "desglose": [] },
    { "tipo": "RECARGO", "descripcion": "Recargo XXL", "cantidad": 4, "precioUnitario": "6.00", "subtotal": "24.00", "desglose": [] }
  ],
  "totales": { "subtotal": "765.00", "igv": { "incluido": false, "porcentaje": "18.00" }, "total": "765.00" },
  "condiciones": { "porcentajeAdelanto": "50.00", "porcentajeSaldo": "50.00", "montoAdelanto": "382.50", "montoSaldo": "382.50" },
  "metodosPago": [ { "titular": "GRAN CARTEL SAC", "numeroCuenta": "044-8814517", "cci": "009 230 200448814517 48" } ],
  "entrega": { "tiempo": "7 días hábiles", "inicio": "Una vez confirmado el anticipo" },
  "contacto": { "telefono": "+51 945 229 850", "instagram": "@sublitex.pe" },
  "estado": "GENERADA",
  "emitidaEn": "2026-09-11T15:00:00.000Z"
}
```

### Cómo leer los campos

| Campo | Significado |
| --- | --- |
| `numeroCotizacion` | Correlativo global, texto con dos dígitos (`"05"`), o `null` en borrador. Se asigna al emitir. |
| `numeroCotizacionPropuesto` | Solo en BORRADOR: el número que recibiría la próxima emisión, sin reservarlo (`"06"`). El PDF debe llevarlo. En una proforma emitida es `null`. |
| `fecha` | `YYYY-MM-DD` en hora de Lima. En borrador es la de hoy. |
| `lineas[].tipo` | `PRODUCTO`: el producto. `RECARGO`: tela, cuello, talla o arquero. `ADICIONAL`: acabados (bordado, termosellado, DTF, vinil), obsequio y muestra. |
| `lineas[].descripcion` | Ya viene como se muestra ("Tela Puma", "Recargo XL"). No reescribirla. |
| `lineas[].desglose` | Siempre un arreglo; vacío si no hay detalle. Si trae elementos, se pintan bajo la línea. En un producto son tallas (primero las numéricas, luego S a XXXL). En un recargo de talla con más de un producto son los productos (`Talla XL: Conjunto 6, Camiseta 1`). |
| `totales.igv.incluido` | Si es `false`: «IGV (18%)  NO INCLUYE». `total` es igual a `subtotal`. |
| `diseno.texto` | Viene armado; si los diseños se aprobaron por WhatsApp dice «…aprobado por Whatsapp». |
| `condiciones` | Porcentajes de anticipo y saldo, y sus montos ya calculados. |
| Dinero | Texto con dos decimales y sin símbolo; el frontend agrega «S/». |
| `estado`, `emitidaEn` | Cambian después de emitir (ENVIADA, FIRMADA...). El resto del contenido no. |

Orden de `lineas`: producto, tela, cuello, acabado, recargo de talla, arquero, obsequio y muestra; los productos van en el orden de la Lista. Pintar las líneas en ese orden.

## 3. Emitir con el PDF del frontend

1. Llamar a `/documento` y armar la vista previa.
2. Generar el PDF.
3. `POST /api/proformas/:id/emitir` con `multipart/form-data`, el campo **`pdf`** (solo PDF, máximo 10 MB) y el campo **`numeroCotizacion`** con el número que lleva el PDF (el de `numeroCotizacionPropuesto`, como entero). Es una sola operación.
4. Respuestas: **201** deja la proforma GENERADA con ese número y el documento congelado; **400** el archivo no era PDF o el número no es válido (sigue en BORRADOR, se puede reintentar); **409** de tres tipos: faltan los datos de la empresa, la proforma ya no está en BORRADOR, o el número ya lo tomó otra proforma.
5. Si el 409 es por el número, el cuerpo trae `numeroEsperado` (`"07"`): hay que volver a generar el PDF con ese número y reintentar con `numeroCotizacion: 7`. Un intento fallido no consume número, así que no quedan huecos.

Si se omite `numeroCotizacion`, el backend asigna el siguiente, pero entonces el PDF no puede llevarlo: enviarlo siempre.

**El campo `pdf` es obligatorio.** Sin él, `emitir` responde 400 y la proforma sigue en borrador: el PDF de respaldo con pdfkit ya no existe. `GET /api/proformas/:id/pdf` entrega el PDF que se adjuntó al emitir; el flujo del PDF firmado no cambia. Las proformas emitidas antes de este cambio conservan su PDF antiguo (son inmutables y no se regeneran).

La respuesta de las proformas (`GET /api/proformas/:id`, listados y emitir) incluye ahora `numeroCotizacion` (número o `null`) e `items[].desglose` (arreglo o `null`). Los ítems manuales (`POST /api/pedidos/:id/proformas`) aceptan `desglose` opcional: `[{ "etiqueta": "XL", "cantidad": 6 }]`.

## 4. Datos de la empresa

`GET` y `PUT /api/configuracion/empresa`, solo administrador. En la base de pruebas ya están cargados (GRAN CARTEL SAC, cuenta y CCI de N°5 y N°6, teléfono, Instagram, plazos, IGV 18 % no incluido). Los cambios no afectan a las proformas ya emitidas.

Campos del `PUT`: `razonSocial`, `numeroCuenta`, `cci`, `telefono`, `instagram`, `servicioPorDefecto`, `tiempoEntrega`, `inicioProyecto` (todos obligatorios) e `igvPorcentaje` (0 a 100, por defecto 18) e `igvIncluido` (por defecto `false`) opcionales. La respuesta agrega `modificadaEn`.

## 5. Qué validar

Estructura y desglose, no los importes de N°5 y N°6: con los precios nuevos las cifras cambian (esa estructura de N°5 daría S/765, no S/675). Los importes deben salir del backend.

## 6. Pendiente del lado del backend

- Desplegar el backend con estos cambios (sin eso el servidor real no tiene `/documento`).
- Aplicar la migración y cargar los datos de la empresa en la base oficial.
- Regenerar el contrato y la matriz de roles cuando el flujo de pruebas vuelva a pasar completo (hay 13 fallas ajenas a proformas).
