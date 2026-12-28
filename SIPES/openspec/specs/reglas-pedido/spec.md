# reglas-pedido Specification

## Purpose

Mínimos por producto, tela, regalos y mangas que valida el sistema al cerrar la Lista.

## Requirements

### Requirement: No Minimum For Shirts And Sets
Camisetas y conjuntos NO SHALL tener mínimo por tela: un pedido de 6 es válido y Recepción revisa el precio (D-62, que reemplaza a D-31, D-35 y D-40). Un conjunto cuenta como una prenda.

#### Scenario: Pedido pequeño
- **WHEN** se cierra una Lista con 6 camisetas
- **THEN** el cierre no se bloquea por mínimo

### Requirement: Own Minimums For Other Products
Mangas SHALL tener mínimo de 25 pares; short y falda short vendidos solos, 20 unidades; medias, 25 pares (D-41, D-44, D-62). Por debajo de su mínimo valen como complemento de otro producto principal con 2 o más unidades; en otra tela el complemento necesita al menos 2 unidades. Si hay al menos una camiseta o un conjunto, shorts y faldas short suman en la tela de la prenda (D-47).

#### Scenario: Mangas insuficientes
- **WHEN** se cierra la Lista con 10 pares de mangas como único producto
- **THEN** el cierre se rechaza con 409 e `incumplimientos`

### Requirement: Fabric Is An Order Datum
La tela SHALL ser un dato del pedido (`telaValorId`); la prenda la resuelve en este orden: excepción, diseño, pedido (D-41).

#### Scenario: Prenda sin tela propia
- **WHEN** una prenda no tiene excepción ni diseño con tela
- **THEN** usa la tela del pedido

### Requirement: Individual Gifts
El regalo SHALL ser una elección individual: se acuerdan regalos por tipo (`CAMISETA`, `CINTA_CAPITAN`, `BANDEROLA`) y cantidad, hasta uno por cada 12 productos de venta; el pedido empieza sin regalos (D-56). La docena cuenta camisetas sueltas, shorts y faldas short; conjuntos y medias no suman (D-47). La banderola de regalo mide siempre 180 x 100 cm; otra medida se cobra como adicional; una banderola más larga de 180 cm o más ancha de 100 cm se paga completa por su largo (D-49).

#### Scenario: Más regalos que docenas
- **WHEN** se acuerdan más regalos que uno por cada 12 productos de venta
- **THEN** se rechaza

### Requirement: Gifts Outside Blocks
Cambiar la cinta o la banderola de regalo con la Lista cerrada NO SHALL exigir reabrir ni una confirmación nueva; la camiseta de regalo sí, porque es una prenda de la Lista. La banderola no cambia desde que se aprueba la preparación (D-61, migración `20261111000008_regalos_accesorios_con_lista_cerrada`).

#### Scenario: Cinta con Lista cerrada
- **WHEN** Recepción cambia la cinta con la Lista cerrada
- **THEN** el cambio se acepta

### Requirement: Gift Delivery Registration
Un pedido que pide regalo NO SHALL marcarse `ENTREGADO` hasta registrar qué salió en `EntregaRegalo` (camisetas, cinta, banderola u observación si no salió nada), a cargo de Recepción, Administrador o Despacho (D-48).

#### Scenario: Sin registro
- **WHEN** se entrega un pedido con regalo sin registro
- **THEN** la base lo rechaza

## Trazabilidad

D-41, D-44, D-47, D-48, D-49, D-56, D-61, D-62; `docs/ia/REGLAS_PEDIDO_MINIMOS_REGALO_MANGAS.md`; `Backend/src/modules/1-nucleo-comercial/bloques/minimos-pedido.ts`, `regalos/`; migraciones `20261107000002_entrega_regalo`, `20261111000006_regalos_acordados`, `20261111000008`. Abierto: si réplica, buzo, chaleco, básquet y vóley son productos o recargos (`PENDIENTES.md`).
