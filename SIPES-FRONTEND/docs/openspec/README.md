# Especificaciones — movidas a OpenSpec

Esta carpeta ya no es la fuente de verdad de las especificaciones.

Las especificaciones viven ahora en **`openspec/`** en la raíz del repositorio, con el
formato que valida la herramienta OpenSpec (`openspec validate --specs`).

```
openspec/
├── config.yaml          # Idioma de los artefactos: es
├── specs/               # Especificaciones vigentes (una por capacidad)
└── changes/             # Cambios propuestos (propuesta, delta de spec, diseño, tareas)
```

## Capidades

| Especificación | Reemplaza a |
|---|---|
| `openspec/specs/core-architecture/spec.md` | `core.md` §2, §3, §7, §8 |
| `openspec/specs/networking/spec.md` | `core.md` §4 |
| `openspec/specs/session-security/spec.md` | `core.md` §5 |
| `openspec/specs/ui-lifecycle/spec.md` | `core.md` §6 |
| `openspec/specs/pedidos/spec.md` | contrato de consumo del dominio Pedidos |
| `openspec/specs/participantes/spec.md` | contrato de consumo del dominio Participantes |
| `openspec/specs/catalogos/spec.md` | contrato de consumo del dominio Catálogos |
| `openspec/specs/clientes/spec.md` | contrato de consumo del dominio Clientes |
| `openspec/specs/auth/spec.md` | contrato de sesión y autenticación |
| `openspec/specs/usuarios/spec.md` | dominio Usuarios (no estaba en el índice anterior) |
| `openspec/specs/nesting/spec.md` | dominio Nesting / taller (no estaba en el índice anterior) |

## Flujo de trabajo

1. `/opsx-propose "<descripción>"` genera una propuesta con su delta de spec.
2. `/opsx-apply` implementa el cambio siguiendo las tareas de la propuesta.
3. `/opsx-sync` o `/opsx-archive` incorpora el delta a `openspec/specs/`.

Los requisitos de `core.md` que hoy el código incumple quedan registrados como
requisito en las specs. Cerrarlos requiere un cambio propuesto en `openspec/changes/`,
no una edición directa de `openspec/specs/`.
