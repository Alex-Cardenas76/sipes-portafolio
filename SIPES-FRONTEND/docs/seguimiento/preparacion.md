# Preparación de producción por partes TIF

Diseño trabaja después de la proforma firmada y el adelanto. Consulta las prendas acordadas, prepara los archivos en su programa y registra en SIPES una parte por cada hoja TIF. La imagen cargada es una vista previa liviana, no el archivo original.

## Recorrido del pedido

1. Recepción pasa el pedido a `EN_DISENO` cuando se cumplen los requisitos comerciales.
2. Diseño crea una preparación basada en los cierres vigentes de Lista y Diseño.
3. El sistema muestra las telas efectivas de las prendas. Diseño agrega a cada tela sus partes con número, ancho, largo y vista previa. RIB tiene una sección independiente, sin selección obligatoria de material.
4. Diseño puede guardar avances incompletos. Para enviar a revisión se exige al menos una parte por tela y una vista previa por cada parte registrada.
5. Recepción aprueba u observa el conjunto de partes. Diseño corrige una preparación observada y la vuelve a enviar.
6. Con la preparación aprobada, Diseño usa el control de estado del pedido para pasar a `COLA_PRODUCCION`. Nesting no es requisito para este cambio.

Las preparaciones anteriores por diseño se conservan como historial consultable. Reabrir Lista o Diseño invalida la preparación asociada a los cierres anteriores.

## Nesting

Nesting permanece en la sección externa de Taller. Sirve para registrar distribuciones y consumo de tela entre pedidos. Si se usa con una preparación nueva, selecciona una parte TIF ya aprobada y toma sus medidas; RIB queda fuera del cálculo. No se repiten las medidas en Preparación para avanzar el pedido.

## Implementación

- Backend: `PreparacionParte`, formato `PARTES` para intentos nuevos, rutas de creación, edición, eliminación y vista previa; validaciones al enviar y al aprobar; migración compatible con datos anteriores.
- Frontend: secciones por tela y RIB, vistas previas, totales de largo, prendas de referencia y controles según rol y estado.
- Contrato: regenerar `docs/api/openapi.json` y `src/types/api-generado.d.ts` tras modificar la API.

## Verificación necesaria

- Una y dos telas, incluyendo tela de short y excepciones por prenda.
- Varias partes TIF y RIB, números repetidos, vistas previas ausentes, observación y nuevo envío.
- Aprobación, reapertura e ingreso a Cola de producción sin crear Nesting.
- Consulta de preparaciones y distribuciones antiguas; asignación opcional de una parte TIF aprobada a Nesting.
