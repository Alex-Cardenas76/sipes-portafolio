# SIPES — Sistema de Pedidos Sublitex

Backend del **Sistema de Información y Pedidos para la Empresa Sublitex (SIPES)**, de APM Inversiones E.I.R.L.: gestión de pedidos de confección deportiva y escolar por sublimación digital, desde la atención del cliente hasta la entrega.

> **Principio central:** la *prenda* (y no la persona) es la unidad contable del sistema, y ningún total se escribe a mano.

## Estado

El backend del MVP está implementado sobre el modelo `Z_Nuevo` v0.3 y probado contra PostgreSQL y Supabase. El frontend vive en otro repositorio y todavía debe migrarse a esta API. Estado detallado, decisiones y pendientes: [`docs/ia/`](docs/ia/README.md).

## Estructura del repositorio

```text
SIPES/
├── AGENTS.md              # Guía de trabajo para IA (leer primero)
├── Backend/               # API REST: NestJS 10 + Prisma 5 + PostgreSQL (Supabase)
│   ├── prisma/            # schema.prisma, 01_constraints.sql y migraciones
│   ├── src/               # core/ (transversal) y modules/ (cinco dominios)
│   └── test/integracion-bk1/   # pruebas contra PostgreSQL real y contrato HTTP
├── Z_Nuevo/               # Reglas de negocio (catálogo v0.3) y formato de snapshots
├── docs/
│   ├── ia/                # Estado, decisiones, mapas, contratos y pendientes (vigente)
│   └── archivo/           # Documentación del sistema anterior, planes ya ejecutados y el diseño inicial v0.3 en Z_Nuevo_v0.3 (no vigente)
├── clientes.md            # Decisiones del módulo Clientes
├── docker-compose.yml     # Despliegue del backend detrás de Traefik
└── .github/workflows/     # CI: build, pruebas, integración con PostgreSQL 15 y escaneo de secretos
```

## Cómo empezar

1. Leer [`AGENTS.md`](AGENTS.md) y [`docs/ia/ESTADO_PROYECTO.md`](docs/ia/ESTADO_PROYECTO.md).
2. Levantar el backend: ver [`Backend/readme.md`](Backend/readme.md).
3. Estructura de módulos y reparto BK1, BK2 y BK3: [`Backend/src/README.md`](Backend/src/README.md).
4. Qué falta para operar: [`docs/ia/PENDIENTES.md`](docs/ia/PENDIENTES.md).

## Reglas que no se rompen

- Diseño, Lista y Comercial son bloques independientes con snapshots inmutables.
- Las transiciones de estado y los cierres pasan por funciones SQL; la aplicación escribe con el rol no propietario `sipes_app`.
- Cada escritura queda en el historial de cambios con el actor autenticado.
- Usuarios y clientes se desactivan, no se borran.
