# nesting-produccion Specification

## Purpose

Nesting por tela, cola de producción e inicio y fin de producción por el operario.

## Requirements

### Requirement: Nesting Per Fabric
Un nesting SHALL agrupar partes aprobadas de una misma tela, con ancho, largo y vista previa liviana opcional (`POST /api/nestings`, `POST .../partes`). Las partes deben venir de preparaciones aprobadas, de la misma tela y de medidas aprobadas. Sin TIF/CDR dentro de SIPES (D-14).

#### Scenario: Parte de otra tela
- **WHEN** se agrega al nesting una parte de otra tela
- **THEN** se rechaza

### Requirement: Fabric Consumption Split
El consumo de tela SHALL repartirse entre los pedidos que comparte el nesting en proporción al área de sus partes: `largoProporcionalCm = round(largoTotalCm × áreaDelPedido / áreaTotal)`, redondeado al centímetro entero (D-27).

#### Scenario: Dos pedidos en un nesting
- **WHEN** un nesting de 200 cm reparte 30 % y 70 % del área
- **THEN** se asignan 60 y 140 cm

### Requirement: Production Queue
Pasar a `COLA_PRODUCCION` SHALL exigir la preparación aprobada y lo pide Diseño. Iniciar producción (`POST /api/pedidos/:pedidoId/produccion/iniciar`) y finalizarla (`.../finalizar`) corresponde solo al `OPERARIO_PRODUCCION`, desde la cola; iniciar cierra Comercial con el snapshot del sistema.

#### Scenario: Iniciar sin ser operario
- **WHEN** un Recepcionista llama a `.../produccion/iniciar`
- **THEN** la respuesta es 403

#### Scenario: Sin preparación aprobada
- **WHEN** se pide `COLA_PRODUCCION` sin preparación aprobada
- **THEN** se rechaza

### Requirement: Finish Production
Finalizar producción SHALL dejar el pedido `LISTO_PARA_ENTREGA` y crea el aviso `PRODUCCION_FINALIZADA`. Pagos simultáneos e inicios simultáneos de producción SHALL resolverse de modo que solo uno prospere.

#### Scenario: Dos inicios simultáneos
- **WHEN** dos operarios inician producción a la vez
- **THEN** solo uno lo logra

## Trazabilidad

D-13, D-14, D-27; R-J; `Backend/src/modules/4-taller-produccion/nesting/`, `produccion/`; pruebas `pruebas-produccion-entrega.ts`, `taller.spec.ts`.
