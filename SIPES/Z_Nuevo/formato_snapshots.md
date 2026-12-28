# Contrato de snapshots SIPES v0.3

## Propósito

`VersionBloque.contenido` es una copia histórica autocontenida del bloque al momento de cerrarlo. No debe depender de consultar valores actuales de catálogos, configuraciones, diseños o prendas para interpretar un documento histórico.

Los tres tipos de snapshot son `DISENO`, `LISTA` y `COMERCIAL`. Todos usan `schemaVersion: "1.0"`.

## Reglas generales

- El snapshot se crea dentro de la misma transacción que cierra el bloque.
- `VersionBloque.numero` aumenta de uno en uno dentro de cada bloque.
- El contenido no se actualiza ni elimina.
- Se guardan identificadores y también las etiquetas congeladas necesarias para leer el historial.
- Fechas en JSON usan ISO 8601 UTC.
- Dinero se serializa como texto decimal con dos posiciones, nunca como número binario.
- Los arreglos se ordenan antes de serializar para producir contenido determinista.
- `hashContenido` es SHA-256 del JSON canónico UTF-8.
- La reapertura nunca modifica una versión anterior; el siguiente cierre crea otra.
- `null` significa “no aplica” o “no informado” según el campo. No se inventan cadenas vacías.
- Diseño y Lista se cierran mediante `sipes_cerrar_bloque`; el servicio aporta `datos` ya ordenados y la función reconstruye la cabecera con código, actor y hora del servidor, cierra el bloque y crea `VersionBloque` dentro de la misma transacción.
- La aplicación no inserta directamente en `VersionBloque`.
- Las mutaciones de datos y los cierres toman un candado sobre la misma fila `Pedido`; el servicio debe reintentar la transacción completa si PostgreSQL resuelve una concurrencia mediante un error transitorio.

## Producto de las prendas en Lista

`datos.grupos[].participantes[].prendas[].producto` congela `id`, `codigo` y `nombre`. `datos.grupos[].variosProductos` identifica los grupos mixtos. En los cierres anteriores sin producto individual se usa `grupo.producto`. La cantidad contratada sigue registrada una sola vez por grupo.

## Cabecera común

```json
{
  "schemaVersion": "1.0",
  "tipoBloque": "DISENO | LISTA | COMERCIAL",
  "pedido": {
    "id": "pedido_id",
    "codigo": "SUB-000842"
  },
  "cerradoEn": "2026-10-17T18:30:00.000Z",
  "cierre": {
    "canal": "RECEPCIONISTA | CLIENTE_ENLACE | SISTEMA",
    "usuarioId": null,
    "enlaceId": null,
    "motivo": null
  },
  "datos": {}
}
```

Coherencia del actor:

- `RECEPCIONISTA`: `usuarioId` obligatorio y `enlaceId` nulo.
- `CLIENTE_ENLACE`: `enlaceId` obligatorio y `usuarioId` nulo.
- `SISTEMA`: ambos nulos.

## Snapshot de Diseño

Congela cada mockup activo, su versión visual aprobada, compatibilidad de productos, configuración técnica y paleta completa.

```json
{
  "schemaVersion": "1.0",
  "tipoBloque": "DISENO",
  "pedido": { "id": "ped_1", "codigo": "SUB-000842" },
  "cerradoEn": "2026-10-17T18:30:00.000Z",
  "cierre": {
    "canal": "RECEPCIONISTA",
    "usuarioId": "usr_recepcion",
    "enlaceId": null,
    "motivo": null
  },
  "datos": {
    "disenos": [
      {
        "id": "dis_principal",
        "nombre": "Principal",
        "tipoJugador": "JUGADOR",
        "productosPermitidos": [
          { "id": "tp_camiseta", "codigo": "CAMISETA", "nombre": "Camiseta" }
        ],
        "versionAprobada": {
          "id": "dver_2",
          "numero": 2,
          "imagenUrl": "https://storage/preview.png",
          "aprobadoEn": "2026-10-17T16:00:00.000Z",
          "canalAprobacion": "WHATSAPP"
        },
        "configuracion": [
          {
            "atributoId": "atr_tela",
            "atributoCodigo": "TELA",
            "atributoNombre": "Tela",
            "criticoProduccion": false,
            "valorId": "val_dry",
            "valorCodigo": "DRY_FIT",
            "valorEtiqueta": "Dry fit"
          }
        ],
        "colores": [
          {
            "colorId": "col_azul",
            "nombre": "Azul marino",
            "codigoHex": "#003366",
            "cmyk": { "c": 100, "m": 80, "y": 30, "k": 20 },
            "referenciaFisica": null,
            "rol": "BASE",
            "rolDetalle": null,
            "orden": 1
          }
        ]
      }
    ]
  }
}
```

Orden canónico:

- `disenos`: por `id`.
- `productosPermitidos`: por `codigo`, luego `id`.
- `configuracion`: por `atributoCodigo`, luego `atributoId`.
- `colores`: por `orden`, `rol`, `colorId`.

Condiciones antes del cierre:

- Todo diseño activo tiene `versionAprobada`.
- La aprobación visual no exige códigos de color.
- El cierre sí exige al menos un color por versión aprobada y HEX más los cuatro componentes CMYK.
- Todos los atributos marcados `obligatorio` tienen valor.
- Nombre, HEX, CMYK y referencia física se leen de los campos congelados de `DisenoVersionColor`, no de la fila mutable `ColorPedido`.
- En el mismo cierre se marca `DisenoVersion.congeladaEn`; la imagen y la paleta dejan de admitir cambios.

## Snapshot de Lista

Congela grupos, producto heredado, participantes, prendas, diseño seleccionado, tallas, excepciones y personalizaciones.

```json
{
  "schemaVersion": "1.0",
  "tipoBloque": "LISTA",
  "pedido": { "id": "ped_1", "codigo": "SUB-000842" },
  "cerradoEn": "2026-10-17T18:40:00.000Z",
  "cierre": {
    "canal": "CLIENTE_ENLACE",
    "usuarioId": null,
    "enlaceId": "enlace_1",
    "motivo": null
  },
  "datos": {
    "grupos": [
      {
        "id": "grupo_1",
        "nombre": "Camisetas",
        "producto": {
          "id": "tp_camiseta",
          "codigo": "CAMISETA",
          "nombre": "Camiseta"
        },
        "corte": { "id": "val_corte_varon", "codigo": "VARON", "etiqueta": "Varón" },
        "cantidadContratada": 20,
        "cantidadReal": 20,
        "justificacionDiferenciaCantidad": null,
        "politicaNumeracion": "LIBRE",
        "participantes": [
          {
            "id": "part_1",
            "nombrePersona": "Juan Pérez",
            "prendas": [
              {
                "id": "prenda_1",
                "nombreEnPrenda": "JUAN",
                "numero": "10",
                "genero": "HOMBRE",
                "tipoPrenda": "VENTA",
                "esArquero": false,
                "observaciones": null,
                "talla": { "id": "talla_m", "codigo": "M", "etiqueta": "M" },
                "tallaShort": null,
                "diseno": {
                  "id": "dis_principal",
                  "nombre": "Principal",
                  "tipoJugador": "JUGADOR"
                },
                "excepciones": [
                  {
                    "atributoId": "atr_corte",
                    "atributoCodigo": "CORTE",
                    "atributoNombre": "Corte",
                    "valorId": "val_femenino",
                    "valorCodigo": "FEMENINO",
                    "valorEtiqueta": "Femenino",
                    "motivo": null
                  }
                ],
                "personalizaciones": [
                  {
                    "ubicacionId": "ubi_manga_izq",
                    "ubicacionCodigo": "MANGA_IZQUIERDA",
                    "ubicacionNombre": "Manga izquierda",
                    "contenido": "J.P."
                  }
                ]
              }
            ]
          }
        ]
      }
    ]
  }
}
```

Orden canónico:

- `grupos`: por `id`.
- `participantes`: por `id`.
- `prendas`: por `id`.
- `excepciones`: por `atributoCodigo`, luego `atributoId`.
- `personalizaciones`: por `ubicacionCodigo`, luego `ubicacionId`.

El snapshot de Lista incluye `banderolaRegaloAnchoCm` (junto a `pideRegalo` y `banderolaRegaloLargoCm`) desde el 2026-11-07; los cierres anteriores no lo traen y se interpretan como ancho estándar de 100 cm.

`cantidadReal` cuenta solo las prendas de venta (`tipoPrenda` `VENTA`): los obsequios y las muestras no se comparan con `cantidadContratada` (D-48). Los snapshots cerrados antes del 2026-11-07 contaban todas las prendas del grupo.

El snapshot no copia toda la configuración del diseño dentro de cada prenda. La combinación histórica se obtiene usando esta versión de Lista junto con la versión de Diseño que referencia la proforma.

## Snapshot Comercial

El cierre es automático, pero nunca antes de `EN_PRODUCCION`. Desde ese estado ocurre cuando existe una proforma firmada vigente, el total pagado coincide con su subtotal y los datos de entrega aplicables están completos. Después del cierre no se permiten cambios en proforma, ítems, pagos o entrega.

```json
{
  "schemaVersion": "1.0",
  "tipoBloque": "COMERCIAL",
  "pedido": { "id": "ped_1", "codigo": "SUB-000842" },
  "cerradoEn": "2026-10-25T15:00:00.000Z",
  "cierre": {
    "canal": "SISTEMA",
    "usuarioId": null,
    "enlaceId": null,
    "motivo": "Saldo del subtotal completado y entrega válida"
  },
  "datos": {
    "proforma": {
      "id": "prof_2",
      "version": 2,
      "estado": "FIRMADA",
      "versionBloqueDisenoId": "vb_diseno_2",
      "versionBloqueListaId": "vb_lista_2",
      "subtotal": "1000.00",
      "porcentajeAdelanto": "50.00",
      "montoAdelantoRequerido": "500.00",
      "pdfGeneradoUrl": "https://storage/proforma-v2.pdf",
      "pdfFirmadoUrl": "https://storage/proforma-v2-firmada.pdf",
      "confirmadaEn": "2026-10-18T10:00:00.000Z",
      "items": [
        {
          "id": "item_1",
          "tipo": "PRODUCTO",
          "descripcion": "20 camisetas sublimadas",
          "cantidad": 20,
          "precioUnitario": "50.00",
          "subtotal": "1000.00",
          "tarifaId": "tarifa_1",
          "valorTarifaCongelado": "50.00"
        }
      ]
    },
    "pagos": [
      {
        "id": "pago_1",
        "proformaOrigenId": "prof_1",
        "monto": "500.00",
        "medio": "TRANSFERENCIA",
        "numeroOperacion": "OP-001",
        "comprobanteUrl": null,
        "fechaPago": "2026-10-18T11:00:00.000Z",
        "anulaAPagoId": null,
        "motivoAnulacion": null
      },
      {
        "id": "pago_2",
        "proformaOrigenId": "prof_2",
        "monto": "500.00",
        "medio": "YAPE",
        "numeroOperacion": "OP-002",
        "comprobanteUrl": "https://storage/pago-2.jpg",
        "fechaPago": "2026-10-25T14:50:00.000Z",
        "anulaAPagoId": null,
        "motivoAnulacion": null
      }
    ],
    "totales": {
      "subtotal": "1000.00",
      "pagado": "1000.00",
      "saldo": "0.00"
    },
    "entrega": {
      "modalidad": "ENVIO_PROVINCIA",
      "nombreCompleto": "Juan Pérez",
      "dni": "12345678",
      "celular": "999999999",
      "ciudad": "Cusco",
      "agencia": "Agencia Central",
      "referencia": "Frente a la plaza",
      "correo": "cliente@example.com",
      "codigoRecojo": null
    }
  }
}
```

Orden canónico:

- `items`: por `orden`, luego `id`.
- `pagos`: por `fechaPago`, luego `id`. Incluye las anulaciones (R-I26) como filas con `monto` negativo, `anulaAPagoId` y `motivoAnulacion`; los demás pagos llevan ambos campos en `null`. `totales.pagado` es la suma de todas las filas.

Para `RECOJO_EN_LOCAL`, los siete campos de despacho deben ser `null`. Para `ENVIO_LOCAL` y `ENVIO_PROVINCIA`, los siete son obligatorios.

## Consumo de snapshots

- La proforma referencia exactamente la última versión cerrada de Diseño y la última de Lista; una versión histórica anterior no puede activarse.
- Producción usa esas mismas versiones vigentes, no las filas vivas.
- `PreparacionProduccion.versionBloqueDisenoId` y `PreparacionProduccion.versionBloqueListaId` registran de forma explícita las versiones consumidas; no se depende solamente de metadatos de auditoría.
- `PreparacionProduccionDetalle` separa preview, tela y medidas por diseño usado. `NestingParte` apunta a ese detalle para que un pedido pueda producir Principal y Alterna con telas distintas.
- Una proforma histórica nunca se recalcula con tarifas o catálogos actuales.
- La UI puede construir comparaciones entre dos versiones, pero nunca guarda el diff como sustituto del snapshot completo.

## Evolución

`datos.grupos[].corte` (corte del grupo, D-46) se añadió el 2026-11-10 como campo aditivo, sin cambiar `schemaVersion`: los cierres anteriores no lo traen y los lectores deben tratarlo como ausente (`null`).

Si cambia el formato se incrementa `schemaVersion`. Los lectores deben conservar soporte para versiones históricas; no se reescriben snapshots viejos para adaptarlos al formato nuevo.
