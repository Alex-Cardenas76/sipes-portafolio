# Backend SIPES: estructura de `src`

**Estado (2026-10-23):** implementado. BK1, BK2 y BK3 están integrados en un único backend Nest y una sola base de datos, sobre el modelo `Z_Nuevo` v0.3. Evidencia y pruebas: `../../docs/ia/ESTADO_PROYECTO.md`; qué falta: `../../docs/ia/PENDIENTES.md`.

El reparto original del trabajo (BK1, BK2 y BK3) se conserva como mapa de responsabilidades: cada módulo y cada tabla tiene un solo dueño de escritura. Leer datos de otro módulo está permitido; escribirlos directamente no.

## Árbol

```text
src/
├── main.ts                    # configuración transversal: helmet, CORS, pipes, filtros, Swagger
├── app.module.ts              # composición de los cinco dominios, throttling e interceptor global
├── core/                      # infraestructura compartida
│   ├── prisma/                # conexión
│   ├── guards/ y decorators/  # JWT, roles y actor autenticado
│   ├── filters/               # traduce errores de Prisma y de reglas de la base a 400/403/404/409
│   ├── interceptors/          # oculta campos internos (actualizadoEn, hashes)
│   ├── storage/               # almacén privado de Supabase (BK3)
│   ├── dto/                   # respuestas comunes
│   └── utils/                 # transacción por pedido, cierres vigentes, entorno, proxy, texto, firmas de archivo
└── modules/
    ├── 1-nucleo-comercial/    # auth, clientes, catalogos, pedidos, bloques (BK1); comercial, entrega (BK3)
    ├── 2-operacion-prendas/   # grupos, participantes, prendas, excepciones, personalizaciones,
    │                          # enlace-cliente, documentos-fuente, contenido-snapshots (BK2)
    ├── 3-diseno/              # diseno (BK2)
    ├── 4-taller-produccion/   # preparacion, produccion, nesting (BK3)
    └── 5-auditoria/           # auditoria, notificaciones, solicitudes-cambio (BK3)
```

Cada módulo tiene su `*.module.ts`, controlador, servicio, DTO y pruebas `*.spec.ts` junto al código.

## Quién escribe cada tabla

| Bloque | Módulos | Tablas que gobierna |
| --- | --- | --- |
| **BK1** | `auth`, `clientes`, `catalogos`, `pedidos`, `bloques` | `Usuario`, `Cliente`, `ClienteContacto`, `TipoProducto`, `TallaCatalogo`, `Atributo`, `ValorAtributo`, `UbicacionPersonalizacion`, `UbicacionTipoProducto`, `Tarifa`, `Pedido`, `BloquePedido`, `VersionBloque`, `AcuseVersionBloque` |
| **BK2** | `grupos`, `participantes`, `prendas`, `excepciones`, `personalizaciones`, `enlace-cliente`, `documentos-fuente`, `diseno` | `Grupo`, `Participante`, `Prenda`, `ExcepcionPrenda`, `Personalizacion`, `EnlaceClientePedido`, `DocumentoFuentePedido`, `Diseno`, `ConfiguracionDiseno`, `ValorConfiguracionDiseno`, `DisenoVersion`, `DisenoTipoProducto`, `ColorPedido`, `DisenoVersionColor` |
| **BK3** | `comercial`, `entrega`, `preparacion`, `produccion`, `nesting`, `notificaciones`, `solicitudes-cambio`, `auditoria` | `Proforma`, `ProformaItem`, `Pago`, `DatosEntrega`, `PreparacionProduccion`, `PreparacionProduccionDetalle`, `ControlProduccion`, `Nesting`, `NestingParte`, `Notificacion`, `SolicitudCambio`, `RegistroCambio` |

Las 40 tablas de `../prisma/schema.prisma` tienen una única responsabilidad de escritura. Los enums, las reglas SQL y los snapshots son contratos compartidos, no propiedad de un bloque.

## Reglas de integración

1. `pedidos/` gobierna las transiciones de estado; `bloques/` gobierna los cierres y reaperturas; `comercial/` gobierna los pagos; `diseno/` gobierna los mockups. Un módulo ajeno invoca la operación acordada y no hace `prisma.<tabla>.update()` sobre una tabla ajena. Producción avanza el estado del pedido con `PedidoService.avanzarEnTransaccion`.
2. Las escrituras de un pedido se serializan con el candado de fila de `core/utils/transaccion-pedido.ts`, que también reintenta ante un deadlock transitorio.
3. Toda escritura de un pedido se registra en `RegistroCambio` dentro de la misma transacción, con el actor tomado de la sesión (`USUARIO`) o del enlace validado (`CLIENTE_ENLACE`), nunca de un dato enviado por el cliente.
4. La aplicación se conecta como `sipes_app` (no propietario). Los cierres, la cancelación y los avances de estado llaman a funciones SQL (`sipes_cerrar_bloque`, `sipes_reabrir_bloque`, `sipes_cancelar_pedido`, `sipes_avanzar_estado_pedido`, `sipes_intentar_cierre_comercial`). Las reglas que viola la base se traducen en `core/filters`.
5. Los archivos viven en buckets privados de Supabase y se entregan con URLs firmadas; no hay ruta estática. Las firmas de contenido se validan en `core/utils/validar-magic-bytes.ts`.
6. Cambios de esquema: migración nueva en `../prisma/migrations/` y `01_constraints.sql` actualizado. Nunca editar una migración aplicada.
7. Quien cambia una regla aporta pruebas y actualiza `docs/ia/ESTADO_PROYECTO.md` con evidencia.

## Fuentes de verdad

- `../../AGENTS.md` y `../../docs/ia/`: decisiones, estado, mapas y pendientes.
- `../prisma/schema.prisma` y `../prisma/01_constraints.sql`: modelo y reglas SQL vigentes. Son la fuente vigente del modelo.
- `../../Z_Nuevo/catalogo_reglas_v0.3.md`: reglas de negocio numeradas.
- `../../Z_Nuevo/formato_snapshots.md`: JSON histórico de los tres bloques.
- `../../clientes.md`: decisiones de Clientes y contactos.
- `../../docs/archivo/`: documentación del sistema anterior y planes ya ejecutados (por ejemplo `planbk2/`). No son vigentes.
