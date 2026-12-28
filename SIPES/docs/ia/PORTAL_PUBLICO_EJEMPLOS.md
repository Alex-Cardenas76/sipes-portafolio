# Portal público del cliente: escrituras con el token y ejemplos de respuesta

## 1. ¿Puede el cliente completar ubicaciones y atributos de cada prenda desde el enlace?

**Sí.** Con el token hay escritura, no solo lectura. En el modelo, las dos cosas se llaman distinto:

- **Ubicaciones** (dónde va un nombre, número, escudo…) = **personalizaciones**. Cada una une una prenda con una ubicación del catálogo y un contenido de texto.
- **Atributos** (tela, cuello, manga, corte…) = **excepciones**. La configuración técnica pertenece al **diseño**; la prenda solo guarda una excepción cuando el cliente quiere un valor **distinto** del que tiene el diseño.

### Personalizaciones (ubicación + contenido)

| Ruta | Cuerpo | Respuesta |
| --- | --- | --- |
| `POST /api/publico/lista/:token/personalizaciones` | `{ prendaId, ubicacionId, contenido }` (los tres obligatorios) | `201` `{ id, prendaId, ubicacionId, contenido, ubicacionCodigo?, ubicacionNombre? }` |
| `PATCH /api/publico/lista/:token/personalizaciones/:id` | `{ ubicacionId?, contenido? }` (al menos uno) | `200` la personalización actualizada |
| `DELETE /api/publico/lista/:token/personalizaciones/:id` | — | `200` `{ id, eliminado: true }` |

Reglas: la prenda debe ser del pedido del enlace; la ubicación debe ser **compatible con el producto de la prenda** (`tiposProductoIds` de la ubicación incluye el producto del grupo) y el contenido no puede estar vacío. Una prenda tiene como máximo una personalización por ubicación.

### Excepciones (atributo con un valor distinto del diseño)

| Ruta | Cuerpo | Respuesta |
| --- | --- | --- |
| `POST /api/publico/lista/:token/excepciones` | `{ prendaId, atributoId, valorAtributoId, motivo? }` | `201` `{ id, prendaId, atributoId, valorAtributoId, motivo, atributoCodigo?, atributoNombre?, valorCodigo?, valorEtiqueta? }` |
| `PATCH /api/publico/lista/:token/excepciones/:id` | `{ valorAtributoId?, motivo? }` (al menos uno) | `200` la excepción actualizada |
| `DELETE /api/publico/lista/:token/excepciones/:id` | — | `200` `{ id, eliminado: true }` |

Reglas: la prenda debe tener **diseño asignado**; el valor debe pertenecer al atributo, estar activo y **ser distinto del valor configurado en el diseño** (si es igual, responde `400` «La excepción no difiere del valor configurado.»); una excepción por atributo y prenda.

**Cómo saber qué valor tiene el diseño:** cada diseño de `disenos[]` trae `configuracion` con el valor que ya tiene para cada atributo (`atributoId`, `atributoCodigo`, `atributoNombre`, `valorAtributoId`, `valorCodigo`, `valorEtiqueta`). Una excepción debe elegir un valor **distinto**: el frontend puede ocultar ese valor en la lista o avisar antes de enviar, en vez de esperar al `400`. Un diseño sin configurar devuelve `configuracion: []`.

### Prendas y demás cambios de la Lista con el token

`POST|PATCH|DELETE /api/publico/lista/:token/prendas`, `…/participantes`, `…/grupos/:grupoId/participantes` y `POST …/confirmar` (cierra la Lista). Detalle de campos: `GUIA_BACKEND_PARA_FRONTEND.md`.

### Errores comunes de todas las rutas del portal

| Estado | Cuándo |
| --- | --- |
| `404` | El token no existe, o el recurso no es del pedido del enlace |
| `410` | El enlace está vencido o revocado, el pedido ya no admite edición o la Lista está cerrada |
| `400` | Regla incumplida (ubicación no compatible, contenido vacío, valor igual al del diseño…) |
| `409` | Duplicado (por ejemplo, otra personalización en la misma ubicación) |

## 2. Ejemplos de respuesta de las lecturas públicas

Los ejemplos se generaron con los mapeadores reales del backend (`Respuesta.desde(...)`) sobre filas reales del catálogo de la base de pruebas, recortadas (por ejemplo, 4 de las 12 tallas de la camiseta). Los diseños son ilustrativos. Los nombres de campo son exactamente los que devuelve la API; el contrato completo está en `contrato-api-completo/openapi.json`.

### `GET /api/publico/lista/:token/catalogos/tallas`

Tallas **activas** de los productos de los grupos del pedido. Acepta `?tipoProductoId=`; con un producto ajeno devuelve `[]`.

```json
[
  {
    "id": "cat_ta_camiseta_s",
    "tipoProductoId": "cat_tp_camiseta",
    "codigo": "S",
    "etiqueta": "S",
    "orden": 7,
    "activo": true
  },
  {
    "id": "cat_ta_camiseta_m",
    "tipoProductoId": "cat_tp_camiseta",
    "codigo": "M",
    "etiqueta": "M",
    "orden": 8,
    "activo": true
  },
  {
    "id": "cat_ta_camiseta_xl",
    "tipoProductoId": "cat_tp_camiseta",
    "codigo": "XL",
    "etiqueta": "XL",
    "orden": 10,
    "activo": true
  },
  {
    "id": "cat_ta_camiseta_xxxl",
    "tipoProductoId": "cat_tp_camiseta",
    "codigo": "XXXL",
    "etiqueta": "XXXL",
    "orden": 12,
    "activo": true
  }
]
```

### `GET /api/publico/lista/:token/catalogos/ubicaciones`

```json
[
  {
    "id": "cat_ub_pecho_delantero",
    "codigo": "PECHO_DELANTERO",
    "nombre": "Pecho / delantero",
    "orden": 1,
    "activo": true,
    "tiposProductoIds": [
      "cat_tp_camiseta",
      "cat_tp_camiseta_short",
      "cat_tp_kit_completo"
    ]
  },
  {
    "id": "cat_ub_espalda",
    "codigo": "ESPALDA",
    "nombre": "Espalda",
    "orden": 2,
    "activo": true,
    "tiposProductoIds": [
      "cat_tp_camiseta",
      "cat_tp_camiseta_short",
      "cat_tp_kit_completo"
    ]
  },
  {
    "id": "cat_ub_short_delantero",
    "codigo": "SHORT_DELANTERO",
    "nombre": "Short delantero",
    "orden": 7,
    "activo": true,
    "tiposProductoIds": [
      "cat_tp_camiseta_short",
      "cat_tp_kit_completo",
      "cat_tp_short"
    ]
  }
]
```

### `GET /api/publico/lista/:token/catalogos/atributos`

```json
[
  {
    "id": "cmvjtk0kc005rxd1o984az83p",
    "codigo": "TELA",
    "nombre": "Tela",
    "obligatorio": true,
    "criticoProduccion": true,
    "orden": 0,
    "activo": true,
    "valores": [
      {
        "id": "cat_va_tela_dry_fit",
        "atributoId": "cmvjtk0kc005rxd1o984az83p",
        "codigo": "DRY_FIT",
        "etiqueta": "Dry Fit",
        "orden": 1,
        "activo": true
      },
      {
        "id": "cat_va_tela_win_fresh",
        "atributoId": "cmvjtk0kc005rxd1o984az83p",
        "codigo": "WIN_FRESH",
        "etiqueta": "Win Fresh",
        "orden": 2,
        "activo": true
      },
      {
        "id": "cat_va_tela_marathon",
        "atributoId": "cmvjtk0kc005rxd1o984az83p",
        "codigo": "MARATHON",
        "etiqueta": "Marathon",
        "orden": 3,
        "activo": true
      }
    ]
  },
  {
    "id": "cat_at_manga",
    "codigo": "MANGA",
    "nombre": "Manga",
    "obligatorio": false,
    "criticoProduccion": false,
    "orden": 5,
    "activo": true,
    "valores": [
      {
        "id": "cat_va_manga_corta",
        "atributoId": "cat_at_manga",
        "codigo": "CORTA",
        "etiqueta": "Corta",
        "orden": 1,
        "activo": true
      },
      {
        "id": "cat_va_manga_larga",
        "atributoId": "cat_at_manga",
        "codigo": "LARGA",
        "etiqueta": "Larga",
        "orden": 2,
        "activo": true
      }
    ]
  }
]
```

### `GET /api/publico/lista/:token/disenos`

Diseños **activos** del pedido, con su `configuracion`. `versionAprobadaId` es `null` si el diseño aún no tiene versión aprobada. `tiposProductoIds` indica en qué productos puede usarse (R-F07: una prenda solo admite un diseño compatible con su producto y con su condición de arquero).

```json
[
  {
    "id": "cmx_diseno_principal",
    "nombre": "Principal",
    "tipoJugador": "JUGADOR",
    "versionAprobadaId": "cmx_version_03",
    "tiposProductoIds": [
      "cat_tp_camiseta"
    ],
    "configuracion": [
      {
        "atributoId": "cmvjtk0kc005rxd1o984az83p",
        "atributoCodigo": "TELA",
        "atributoNombre": "Tela",
        "valorAtributoId": "cat_va_tela_marathon",
        "valorCodigo": "MARATHON",
        "valorEtiqueta": "Marathon"
      },
      {
        "atributoId": "cat_at_manga",
        "atributoCodigo": "MANGA",
        "atributoNombre": "Manga",
        "valorAtributoId": "cat_va_manga_corta",
        "valorCodigo": "CORTA",
        "valorEtiqueta": "Corta"
      }
    ]
  },
  {
    "id": "cmx_diseno_arquero",
    "nombre": "Arquero",
    "tipoJugador": "ARQUERO",
    "versionAprobadaId": null,
    "tiposProductoIds": [
      "cat_tp_camiseta",
      "cat_tp_camiseta_short"
    ],
    "configuracion": []
  }
]
```

### `GET /api/publico/lista/:token` (fragmento nuevo)

Además de `expiraEn`, `pedido` y `grupos[]`, ahora incluye `disenos[]` con el mismo formato de la ruta anterior:

```json
{
  "expiraEn": "2026-11-04T15:30:00.000Z",
  "pedido": {
    "id": "cmx_pedido",
    "codigo": "SUB-000012",
    "estado": "EN_RECOLECCION"
  },
  "grupos": [],
  "disenos": [
    {
      "id": "cmx_diseno_principal",
      "nombre": "Principal",
      "tipoJugador": "JUGADOR",
      "versionAprobadaId": "cmx_version_03",
      "tiposProductoIds": [
        "cat_tp_camiseta"
      ],
      "configuracion": [
        {
          "atributoId": "cmvjtk0kc005rxd1o984az83p",
          "atributoCodigo": "TELA",
          "atributoNombre": "Tela",
          "valorAtributoId": "cat_va_tela_marathon",
          "valorCodigo": "MARATHON",
          "valorEtiqueta": "Marathon"
        },
        {
          "atributoId": "cat_at_manga",
          "atributoCodigo": "MANGA",
          "atributoNombre": "Manga",
          "valorAtributoId": "cat_va_manga_corta",
          "valorCodigo": "CORTA",
          "valorEtiqueta": "Corta"
        }
      ]
    },
    {
      "id": "cmx_diseno_arquero",
      "nombre": "Arquero",
      "tipoJugador": "ARQUERO",
      "versionAprobadaId": null,
      "tiposProductoIds": [
        "cat_tp_camiseta",
        "cat_tp_camiseta_short"
      ],
      "configuracion": []
    }
  ]
}
```
