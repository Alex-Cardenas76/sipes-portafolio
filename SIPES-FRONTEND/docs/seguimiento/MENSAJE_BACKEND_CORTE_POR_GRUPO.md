# Mensaje para backend: el corte pasa al grupo y es obligatorio

Fecha: 2026-11-07. De: frontend. Para: equipo de backend.

**Estado: cerrado de nuestro lado.** Backend implementó el cambio y aplicó la migración en la base de pruebas. El frontend ya usa el `openapi.json` nuevo (tipos regenerados, sin tipos provisionales) y **no tiene bandera**: el selector de corte aparece siempre. Lo único que falta es que backend **avise del despliegue** en el servidor de pruebas para probar juntos. Lo que sigue queda como referencia del acuerdo.

---

## 1. Por qué

Hoy el **corte** (atributo `CORTE`: `RECTO`, `ENTALLADO`, `PRINCESA`) solo se define en la **configuración del diseño** (`PATCH /api/disenos/:id/configuracion`) o como **excepción por prenda** (`POST /api/excepciones-prenda`).

En la práctica el corte depende de **quién usa la prenda** (un grupo de varones con corte recto y un grupo de damas con corte entallado, con el mismo diseño). Hoy eso obliga a duplicar el diseño o a crear una excepción por cada prenda.

**Decisión del negocio (confirmada por la persona usuaria):**
1. El corte **se elige en el grupo**, no en el diseño.
2. El corte es **obligatorio**: **un grupo no puede crearse sin corte**.
3. **La Lista no se puede cerrar** si algún grupo no tiene corte.
4. La configuración del diseño **deja de tener** el corte.
5. Las excepciones de prenda **se mantienen** para el caso raro de una sola prenda distinta.

---

## 2. Qué ya hizo el frontend (para que no dupliquen trabajo)

- Selector **"Corte \*"** obligatorio en los modales Nuevo grupo y Editar grupo, con las opciones de `CORTE` (valores activos del catálogo, en su orden).
- Etiqueta en el encabezado del grupo: "Corte Entallado" (el corte nunca es null).
- La tabla "Valores efectivos" de la prenda reconoce el origen `GRUPO` ("Corte del grupo").
- El selector de Corte **desaparece de la configuración técnica del diseño**, y del resumen de esa configuración.
- Ya no hay bandera: la bandera `NEXT_PUBLIC_CORTE_POR_GRUPO` se eliminó porque el contrato nuevo exige `corteValorId` al crear.
- Nombres acordados: **`corteValorId`** en el grupo (envío y respuesta) y **`corte: { id, codigo, etiqueta }`** en `GrupoRespuesta` (esquema `CorteGrupoRespuesta`).
- Mostramos la alerta `GRUPO_SIN_CORTE` del diagnóstico de cierre y ya no mostramos ni editamos el CORTE que haya quedado guardado en los diseños.

---

## 3. Qué necesitamos del backend

### 3.1 Base de datos y migración Prisma (nombre sugerido: `corte_por_grupo`)

1. Agregar a `Grupo` la columna **`corteValorId`** (texto) con clave foránea a `ValorAtributo`.
2. Validación (trigger o regla, como `sipes_validar_excepcion_prenda`): el valor debe pertenecer al atributo `CORTE` y estar **activo**.
3. **Migración en tres pasos**, para las bases que ya tienen grupos (la base de pruebas de Supabase):
   1. Crear la columna **nullable**.
   2. **Rellenar los grupos existentes** (ver 3.2).
   3. Pasarla a **NOT NULL**.
4. En una base **nueva** (producción empieza de cero, D-36) la columna nace `NOT NULL`: no hace falta rellenar nada ahí.

### 3.2 Rellenar los grupos existentes (solo bases con datos de prueba)

Propuesta, para confirmar:
1. Si las prendas del grupo usan un diseño que tiene `CORTE` en su configuración (`ConfiguracionDiseno` / `ValorConfiguracionDiseno`, atributo `CORTE`), **copiar ese valor al grupo**. Si el grupo usa varios diseños con cortes distintos, tomar el del diseño con más prendas.
2. Si no hay ningún corte configurado, usar un **valor por defecto**. **Confirmen cuál** (propongo `RECTO`).
3. Que la migración **informe cuántos grupos** se rellenaron por cada vía (copiado o por defecto).
4. Las **excepciones de prenda** de `CORTE` ya creadas **no se tocan**.

Ejemplo real: el grupo `nose` del pedido `SUB-000021` (diseño `prueba` con `CORTE = RECTO`) recibiría `RECTO`.

### 3.3 API

| Endpoint | Cambio |
| --- | --- |
| `POST /api/pedidos/:pedidoId/grupos` (`CreateGrupoDto`) | Agregar **`corteValorId`**, **obligatorio**. 400 si falta o si no es un valor activo de `CORTE`, con un mensaje en español claro. |
| `PATCH /api/grupos/:id` (`UpdateGrupoDto`) | Aceptar **`corteValorId`** (opcional al editar, pero **nunca `null`**). Con la Lista cerrada, respetar la regla actual de bloqueo. |
| `GrupoRespuesta` (listados y detalle) | Agregar **`corteValorId`** y **`corte: { id, codigo, etiqueta }`**. |
| `GET /api/prendas/:id/valores-efectivos` | Nuevo orden de prioridad: **excepción de prenda → corte del grupo → diseño**. `fuente` pasa a ser `DISENO / EXCEPCION / GRUPO`. El atributo `CORTE` siempre sale con origen `GRUPO` (o `EXCEPCION` si la prenda tiene excepción). |
| `PATCH /api/disenos/:id/configuracion` | **Dejar de aceptar `CORTE`**: ignorarlo o responder 400 con un mensaje claro. `ConfiguracionDisenoRespuesta` ya no debe devolverlo. |
| `POST /api/excepciones-prenda` | Sin cambios: la excepción de `CORTE` por prenda sigue permitida. |

### 3.4 Limpieza del corte guardado en los diseños

Después del relleno (3.2), **eliminar los valores de `CORTE` de `ValorConfiguracionDiseno`**, o bien dejarlos guardados pero **ignorados** en todos los cálculos. Decídanlo ustedes; el frontend ya no los muestra ni los edita. Lo importante es que no queden cortes "fantasma" que sigan afectando algo sin que nadie los vea.

### 3.5 Cierre de la Lista

- `POST /api/pedidos/:pedidoId/bloques/LISTA/cerrar` y `POST /api/publico/lista/:token/confirmar`: si algún grupo no tiene corte, responder **409** con `incumplimientos` (texto ya redactado, que mostramos tal cual), por ejemplo: `El grupo «Damas» no tiene corte; elija el corte del grupo.`
- `GET .../diagnostico-cierre-lista`: agregar la alerta bloqueante **`GRUPO_SIN_CORTE`** (con `grupoId`), para que el diagnóstico la liste igual que `SIN_GRUPOS` o `PRENDA_INCOMPLETA`.
- Con la columna `NOT NULL` esto solo ocurriría en bases viejas, pero conviene dejar la validación por seguridad.

### 3.6 Preparación y producción

Si algún cálculo, preparación o TIF usa el corte, que lo lea del **valor efectivo** (excepción → grupo → diseño) y no solo del diseño.

### 3.7 Contrato y documentación

1. Regenerar y publicar **`openapi.json`** con: `GrupoRespuesta`, `CreateGrupoDto`, `UpdateGrupoDto`, `ValorEfectivoPrendaRespuesta.fuente` y la nueva alerta del diagnóstico. Nosotros corremos `npm run api:tipos` y quitamos nuestros tipos provisionales.
2. Actualizar `GUIA_BACKEND_PARA_FRONTEND.md`, `MATRIZ_ROLES.md`, `ESTADO_PROYECTO.md` y registrar una **nueva decisión** en `DECISIONES.md` (siguiente número libre): "El corte es un dato del grupo, obligatorio".
3. Pruebas: crear grupo sin corte (400), crear con corte de otro atributo (400), editar corte, valores efectivos con las tres fuentes, cierre de Lista con un grupo sin corte (409 con `incumplimientos`), y la migración sobre una base con grupos existentes.

---

## 4. Orden de trabajo

1. **Backend (hecho):** migración en la base de pruebas, API, valores efectivos, cierre de Lista y `openapi.json`.
2. **Frontend (hecho):** tipos regenerados, bandera eliminada, selector obligatorio, etiqueta del grupo, origen `GRUPO` y alerta `GRUPO_SIN_CORTE`.
3. **Pendiente:** backend avisa cuando el servidor de pruebas esté desplegado con el código nuevo. Hasta entonces crear o editar grupos falla, porque la columna ya es obligatoria. Después probamos juntos: crear grupo con corte, editar el corte, valores efectivos con origen `GRUPO` y excepción.
4. **Producción:** nace con la columna `NOT NULL`, sin relleno. La base oficial no se toca.

---

## 5. Preguntas (respondidas por backend)

1. Nombres `corteValorId` y `corte`: **aceptados**.
2. Valor por defecto del relleno: **`RECTO`**. En la base de pruebas, 26 grupos: 4 desde el diseño y 22 con `RECTO`; todos quedaron en `RECTO` y se corrigen desde "Editar grupo".
3. CORTE guardados en diseños: **se ignoran**, no se borran (pueden seguir en la respuesta del diseño; el frontend no los usa).
4. Portal público: **no muestra el corte**.
5. Cambiar el corte con una preparación aprobada: la preparación guarda sus propias partes. **Falta que producción lo confirme.**

---

## 6. Qué NO cambia

- Las **excepciones** de prenda de `CORTE` siguen funcionando igual.
- El **género** de la prenda sigue siendo un dato aparte del corte (D-15): elegir Niño o Niña no fuerza un corte.
- El corte **no tiene precio** (no hay tarifa de corte) ni afecta la proforma.
