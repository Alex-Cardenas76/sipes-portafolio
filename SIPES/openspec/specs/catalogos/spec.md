# catalogos Specification

## Purpose

Catálogos de Sublitex: productos, tallas, atributos y valores, ubicaciones compatibles y tarifas con las que se calculan los precios.

## Requirements

### Requirement: Catalog Administration
Los catálogos SHALL poder leerlos todos los roles; crearlos y editarlos corresponde solo a Administración (`ROLES_ADMIN`). El código de un registro no se edita, solo se desactiva.

#### Scenario: Recepción crea un producto
- **WHEN** Recepción llama a `POST /api/catalogos/tipos-producto`
- **THEN** la respuesta es 403

### Requirement: Garment Types And Sizes
Cada tipo de producto SHALL tener sus tallas. El catálogo cargado incluye seis productos, 66 tallas, 8 atributos con 37 valores y 8 ubicaciones con 24 compatibilidades; `MANGA_SOL` es un producto con tallas S a L, y `XXXL` paga el mismo recargo que `XXL` (S/10, D-41).

#### Scenario: Producto compatible con una ubicación
- **WHEN** se agrega una personalización en una ubicación no compatible con el producto de la prenda
- **THEN** la base la rechaza (`UbicacionTipoProducto`)

### Requirement: Tariffs Are Versioned, Never Edited In Place
Una tarifa SHALL ser un registro con fecha de inicio; un cambio de precio es una tarifa nueva y las vigentes se cierran, no se editan. Cada tarifa tiene un tipo (`PRODUCTO`, `TALLA`, `TELA`, `CUELLO`, `ACABADO`, `ADICIONAL`) y una base de cálculo `PRENDA` o `CAMISETA` (D-24). A lo sumo una tarifa activa por concepto.

#### Scenario: Dos tarifas activas del mismo concepto
- **WHEN** se activa una segunda tarifa para un concepto que ya tiene una activa
- **THEN** la base rechaza la escritura

#### Scenario: Valor de tipo inválido
- **WHEN** se consulta una tarifa con un `tipo` que no pertenece a `TipoTarifa`
- **THEN** la respuesta es 400 con el valor inválido

### Requirement: Pricing Assumptions Declared
Los precios del kit completo (S/45) y el recargo de arquero del kit (S/15) SHALL considerarse provisionales hasta que el negocio los confirme; se cambian con una tarifa nueva (D-33).

#### Scenario: Producto sin tarifa de arquero
- **WHEN** un producto no tiene tarifa de arquero
- **THEN** se cobra el precio base y se avisa

## Trazabilidad

D-08 a D-10, D-24, D-33, D-41; `docs/ia/PENDIENTES_CATALOGO_Y_PRECIOS.md`; `Backend/prisma/datos/catalogo-sublitex.json`; `Backend/src/modules/1-nucleo-comercial/catalogos/`. Producción (2026-12-03): 11 productos y 45 tarifas.
