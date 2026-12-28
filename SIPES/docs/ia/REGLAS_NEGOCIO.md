# Índice de reglas del modelo objetivo

La **redacción canónica y numeración R-XXX** está en `../../Z_Nuevo/catalogo_reglas_v0.3.md`. Este archivo solo indica dónde buscar su modelo, su protección y sus pruebas.

| Familia del catálogo | Tema | Modelos / garantía técnica principal |
| --- | --- | --- |
| R-A | Pedido y estados | `Pedido`; `sipes_validar_transicion_pedido`, `sipes_cancelar_pedido` |
| R-B | Roles y permisos | `Usuario.rol`; guard/backend y `sipes_validar_rol`; verificar identidad autenticada |
| R-C | Cliente y enlace | `Cliente`, `ClienteContacto`, `Pedido.contactoClienteId`, `EnlaceClientePedido`; CHECK, FK compuesta, principal diferido, índice de enlace único |
| R-D | Grupo, producto y cantidad | `Grupo`, `TipoProducto`, `Prenda`; herencia del grupo y conteo de prendas |
| R-E | Numeración, participantes y prendas | `Participante`, `Prenda`; índice normalizado de número, requisitos al cerrar Lista |
| R-F | Mockups, configuración y colores | `Diseno` y sus seis tablas relacionadas; triggers de versión visual, paleta y compatibilidad |
| R-G | Excepciones y personalizaciones | `ExcepcionPrenda`, `Personalizacion`, `UbicacionTipoProducto`; validadores SQL |
| R-H | Bloques, cierres y snapshots | `BloquePedido`, `VersionBloque`, `AcuseVersionBloque`; cierre/reapertura transaccional y `formato_snapshots.md` |
| R-I | Proforma, tarifas y pagos | `Proforma`, `ProformaItem`, `Tarifa`, `Pago`; total de ítems, saldo, append-only y cierre Comercial |
| R-J | Preparación, Producción y nesting | `PreparacionProduccion`, su detalle, `ControlProduccion`, `NestingParte`; tela correcta y etapas |
| R-K | Entrega y cancelación | `Pedido`, `DatosEntrega`; roles, cierre Comercial, terminalidad |
| R-L | Auditoría e inmutabilidad | `RegistroCambio`, `DocumentoFuentePedido`, históricos; protección append-only |
| R-M | Solicitudes de cambio | `SolicitudCambio`; transición ABIERTA → ATENDIDA, sin borrado |

## Lectura mínima antes de implementar una regla

1. Leer el párrafo `R-XXX` en el catálogo y la decisión relacionada en `DECISIONES.md`.
2. Abrir los modelos/campos exactos en `../../Backend/prisma/schema.prisma` y localizar la función/trigger en `../../Backend/prisma/01_constraints.sql` usando `MAPA_BASE_DATOS.md`.
3. Comprobar qué módulo consume o modifica los datos en `MAPA_MODULOS.md` y cómo opera hoy en `Backend/`.
4. Añadir pruebas de servicio y, si hay CHECK/trigger/transacción, una prueba en PostgreSQL real. Las pruebas contractuales Jest de `docs/archivo/Z_Nuevo_v0.3/tests/` solo comprueban el diseño, no el SQL ejecutándose.
5. Si la regla cambia, actualizar catálogo, esquema, SQL, ER, pruebas y esta guía cuando corresponda. No conservar dos variantes vigentes sin señalar el conflicto.

## Reglas transversales que no se pueden saltar

- No usar estados/roles del backend antiguo en el flujo nuevo. El pedido tiene 10 estados y 5 roles iniciales (`R-A05`, `R-B01`).
- Prenda es la unidad de conteo del pedido; un participante puede tener varias (`R-D07`, `R-E04`).
- `Genero` mantiene `NINO` y `NINA` entre sus cinco opciones; no se exige una excepción `CORTE=INFANTIL` por elegirlas (`R-E13`).
- La configuración vive en `Diseno`, mientras los colores históricos viven en cada `DisenoVersionColor` (`R-F`).
- Cerrar un bloque requiere sus condiciones y crea el snapshot de forma atómica; la reapertura no reescribe historia (`R-H`).
- Pagos no se editan ni borran; un adelanto no equivale a Comercial cerrado (`R-I`).
- Nunca afirmar que una restricción es efectiva en producción solo porque aparece en `01_constraints.sql`; comprobar migración, permisos y prueba real.
