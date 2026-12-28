# Informe de estado del frontend SIPES

## 1. Veredicto

**El frontend NO está terminado al 100%.**

| Aspecto | Estado |
| --- | --- |
| Estructura y migración del código al backend nuevo | Casi completa |
| Código viejo eliminado | Completo |
| Calidad estática (`typecheck`, `lint`, `build`) | Correcta |
| Flujo completo de un pedido de punta a punta | Ya no hay bloqueo de interfaz (Comercial tiene emitir, firmar y pagos), pero **no se ha probado** |
| Pruebas funcionales con backend | **No hechas** |
| Pruebas automáticas | **No existen** |
| Diseño visual | No se cambió ni se revisó en esta migración (ver sección 7) |
| Checklists de las 4 personas | **No están al 100%** (ver sección 3) |

Actualización: el hallazgo principal de la primera versión de este informe (Cotización y pagos sin interfaz de emitir, firmar, PDF y pagos) **ya se corrigió en código** (sección 4). Lo que sigue sin existir es la comprobación de que funcione contra el backend.

---

## 2. Verificaciones técnicas ejecutadas

| Comprobación | Resultado |
| --- | --- |
| `npm run typecheck` | 0 errores (con la carpeta `.next` borrada; una caché vieja produce errores falsos) |
| `npm run lint` | 0 errores y 0 avisos |
| `npm run build` | Compila correctamente |
| `git diff --check` | Sin errores de espacios |
| Importaciones entre features | Ninguna (solo permitidas desde `src/app`) |
| Referencias a rutas viejas del backend (`/api/comercial/pedidos/...`, bitácora, vendedora) | Ninguna en código activo |
| Pruebas automáticas | 0 archivos de prueba |
| Cobertura de CI | `.github/workflows/ci.yml` ejecuta `npm ci`, `npm audit` (solo nivel crítico), lint, typecheck y build |

Tamaño aproximado: 18.300 líneas de TypeScript sin contar los tipos generados, 26 módulos de CSS y 27 páginas.

---

## 3. Estado por persona

### 3.1 Base común: completa
- Next 16.4.3, tipos generados del contrato, cliente HTTP único, manejo de errores, roles y permisos de los cinco roles, sesión con proxy, diez estados del pedido, menús por rol, redirecciones.
- Pendiente solo de verificación manual: el proxy de sesión y el login contra un backend real.

### 3.2 Persona 1: código completo, cierre parcial

| Tarea | Estado en código |
| --- | --- |
| 7.1 Login y sesión | Hecha. Se corrigió además el envío nativo del formulario (ver sección 6) |
| 7.2 Usuarios | Hecha (`/administracion/usuarios`, activar y desactivar) |
| 7.3 Pedidos: listado, filtros, KPIs, nuevo pedido | Hecha |
| 7.4 Resumen, Datos, estados, cancelación | Hecha |
| 7.5 Documentos fuente | Hecha |
| 7.6 Entrega | Hecha |
| 7.7 Historial | Hecha (bloques, comparar versiones, acuses, solicitudes, registros) |
| 7.8 Notificaciones | Hecha. Falta el contador opcional de no leídas en el menú |
| 7.9 Cierre | Parcial |

Pendiente en 7.9:
- Recorrido de punta a punta con un usuario de cada rol (necesita backend).
- Actualizar OpenSpec (ver sección 5).
- Cerrar y archivar el cambio `eliminate-cross-feature-imports`: quedan 4 tareas sin marcar (1.1, 1.2, 5.4, 7.2), todas dependen del backend.
- `actionCambiarPasswordUsuario` existe pero la interfaz usa `actionCambiarPassword`. Una de las dos sobra o hay una duplicidad.

### 3.3 Persona 2: Lista de prendas y Cotización y pagos hechas en código

Lista de prendas (`/pedidos/[id]/lista`, módulo `features/lista-prendas`):
- Hecha en código: grupos, participantes, prendas, carga masiva, excepciones (con edición), personalizaciones (con edición y masivas), valores efectivos, diagnóstico y cierre, reabrir, enlace del cliente, manejo de sesión expirada.
- Pendiente: todas las pruebas funcionales de su lista (sección 5 de `person2.md`).

Cotización y pagos (`/pedidos/[id]/comercial`, módulo `features/comercial`):
- Hecho: resumen comercial, listado de proformas, crear proforma manual y automática, editar borrador, detalle de proforma.
- Hecho recientemente: emitir, marcar como enviada, subir PDF firmado (máximo 10 MB), rechazar y anular con motivo, descarga de PDF emitido y firmado, registro de pagos con o sin comprobante (JSON o `FormData`), validación del monto contra el saldo en centavos, anulación de pagos con motivo, apertura del comprobante, barra de avance del adelanto y distinción visual entre pagos registrados, anulados y contrapartidas.
- Las acciones permitidas se muestran según el estado de la proforma y se ocultan si Comercial está cerrado. Una proforma `FIRMADA` no ofrece anulación.
- Pendiente: probar todo con el backend (checklist sección 6 de `person2.md`) y usar el `resumen` que devuelve el registro de pago (hoy se vuelve a consultar la pantalla completa).

Estado del checklist `person2.md`: las casillas de funcionalidad y limpieza están marcadas. Quedan sin marcar las pruebas con backend, la validación final y un punto menor del resumen del pago. Marcar significa "código escrito", no "probado".

### 3.4 Persona 3: pantallas hechas, sin pruebas

- Diseños (`/pedidos/[id]/disenos` y detalle): hecho, con configuración, versiones, imágenes y colores.
- Preparación (`/pedidos/[id]/preparacion` y detalle): hecha.
- Limpieza (guía 9.9): completa.
- Ruta `export-diseno`: eliminada, como pedía la guía.
- No existe un checklist propio de Persona 3 en el repositorio. No se puede afirmar que su "Hecho cuando" (9.10) esté cumplido sin probar con backend.
- Observación de calidad: parte del código está escrito en líneas muy largas y densas (por ejemplo `ColoresVersion.tsx`), difícil de mantener.

### 3.5 Persona 4: módulos hechos, sin pruebas

- Clientes: migrado al contrato nuevo, con contactos y verificación de representación. Sin eliminar clientes.
- Catálogos y tarifas: migrados a `/administracion/catalogos` y `/administracion/tarifas`.
- Nesting: `/taller/nestings`, creación y detalle.
- Producción: `/pedidos/[id]/produccion` (iniciar y finalizar).
- Portal del cliente: `/lista/[token]` con confirmar lista, participantes y prendas.
- Limpieza (guía 10.6): completa.
- Limitación conocida: el portal depende de la pregunta 1 del anexo F (ver sección 5). Mientras no se resuelva, el cliente no puede elegir tallas, ubicaciones ni atributos con los catálogos que exigen sesión.
- No existe un checklist propio de Persona 4 en el repositorio.

---

## 4. Flujo comercial (antes bloqueado, ahora implementado en código)

La primera versión de este informe señalaba que el pedido no podía avanzar a `EN_DISENO` desde la interfaz, porque Cotización y pagos no tenía botones de emitir, firmar ni pagos, y la pantalla vieja con pagos ya se había eliminado.

Corregido: `AccionesProforma.tsx` y `PagosComercial.tsx` implementan todas esas operaciones, apoyadas en un hook común (`useAccionComercial`) que maneja errores, sesión expirada y la apertura de archivos.

Lo que falta es verificar con el backend que:
1. Una proforma pase de `BORRADOR` a `GENERADA`, `ENVIADA` y `FIRMADA` con los permisos correctos.
2. Los pagos con y sin comprobante se registren y actualicen saldo y adelanto.
3. El pedido pueda avanzar a `EN_DISENO` con el adelanto completo.
4. Los mensajes de error 400, 401, 403, 409 y 503 se vean bien.
5. La descarga de PDF y comprobantes funcione aunque el navegador bloquee ventanas emergentes (hay un mensaje para ese caso).

---

## 5. Pendientes por categoría

### 5.1 Funcionalidad pendiente
1. Contador de notificaciones no leídas en el menú. Es opcional en la guía y se decidió no hacerlo: añade una consulta al backend en cada navegación y cambia el aspecto del menú.
2. Usar el `resumen` que devuelve el registro de un pago para refrescar saldo y adelanto sin releer la pantalla.

### 5.2 Pruebas
1. No hay pruebas automáticas de ningún tipo. Un cambio futuro puede romper pantallas sin que nada lo avise.
2. Pruebas funcionales con backend:
   - Lista de prendas (checklist sección 5 de `person2.md`).
   - Cotización y pagos (checklist sección 6).
   - Diseños y Preparación (guía 9.10).
   - Clientes, catálogos, tarifas, nesting, producción y portal (guía sección 10).
   - Recorrido completo de un pedido, de `BORRADOR` a `ENTREGADO`, con un usuario de cada rol (guía 5.4).
3. Revisión en ancho de celular de las pantallas nuevas.

### 5.3 Documentación y OpenSpec
1. Tareas abiertas de `eliminate-cross-feature-imports`: 1.1, 1.2, 5.4 y 7.2. Dependen del backend.
2. Las especificaciones de `openspec/specs/` (pedidos, nesting, participantes, core-architecture) describen el modelo anterior: proformas con IGV, bitácoras, `/taller` y enlaces por participante. Hay que reescribirlas cuando el flujo esté probado.
3. El `README.md` y los documentos `PLAN_PEDIDOS_SPRINT_1.md` y `ESTRUCTURA_SPRINT_1.md` no se revisaron y pueden estar desactualizados.
4. `person2.md` es un archivo de seguimiento; ya está en `docs/seguimiento/` junto con este informe.

### 5.4 Limpieza menor

Hecho:
- Eliminada la página vieja `/catalogos` (la ruta redirige a `/administracion/catalogos`).
- Eliminada la carpeta vacía `pedidos/[id]/estado`.
- Eliminada la acción duplicada de cambio de contraseña (`actionCambiarPasswordUsuario` y su función de API).

Pendiente:
1. Dependencias con vulnerabilidades conocidas según `npm audit --omit=dev`: `xlsx` 0.18.5 (la versión corregida no se publica en npm, solo en el sitio del fabricante) y `zod` 3.x (la corrección exige pasar a zod 4, que es un cambio mayor). `xlsx` se usa solo para leer en el navegador el archivo de carga masiva. El CI solo falla con nivel crítico, por lo que no se detecta.
2. Comentarios y estilos en línea heredados (ver 5.5).

### 5.5 Calidad de código
1. Los componentes de Comercial se reescribieron en formato legible. Siguen escritos con JSX en una sola línea muy larga algunos componentes de Diseños y de edición de proformas (`ColoresVersion.tsx`, `EditarProformaForm.tsx` en parte). Funciona, pero es difícil de leer y revisar.
2. Hay 179 usos de estilos en línea (`style={{ ... }}`) repartidos por las pantallas, en lugar de módulos de CSS.

---

## 6. Problemas detectados y resueltos en esta sesión

| Problema | Causa | Solución |
| --- | --- | --- |
| La contraseña aparecía en la URL (`/login?email=...&password=...`) | El formulario sin `method` se enviaba por GET de forma nativa si se pulsaba antes de que React terminara de cargar | `method="post"` en el formulario y botón deshabilitado hasta que la página hidrata |
| `typecheck` fallaba con errores de `.next/types/validator.ts` | Caché de compilación vieja apuntando a páginas eliminadas | Borrar la carpeta `.next` |
| `git pull` rechazado por cambios locales | Archivo modificado localmente y en el remoto | `git stash`, `git pull`, `git stash pop` |
| Componentes de bloques sin uso y acuse duplicado | Código muerto tras la migración | Eliminados |

Acción pendiente del usuario: borrar del historial del navegador la URL con la contraseña y no usar `Admin123*` en ningún entorno real.

---

## 7. Diseño visual

- Esta migración fue de funcionalidad: no se cambiaron estilos, colores ni diseño de las pantallas existentes.
- Lo único visible: aparece "Cotización y pagos" con estilos propios y desaparece "Proforma".
- **No se hizo revisión visual**: no se abrió la aplicación en un navegador, no se comparó con maquetas y no se probó en celular.
- Solo 12 de los 27 archivos de CSS tienen reglas para pantallas pequeñas, así que la adaptación a celular es incierta.
- Las pantallas nuevas escritas por distintas personas pueden tener estilos poco uniformes entre sí.
- Recomendación: una revisión visual de cada ruta nueva en escritorio y celular antes de entregar.

---

## 8. Preguntas abiertas para el backend (anexo F de la guía)

| N.º | Pregunta | Impacto |
| --- | --- | --- |
| 1 | Lecturas públicas de catálogos con el token del enlace para el portal del cliente | **Bloqueante** del portal |
| 2 | Listado reducido de usuarios para que Recepción elija diseñadores | Recepción no ve el selector de diseñadores |
| 3 | Si el administrador debe enviar `currentPassword` al cambiar la clave de otra persona | Posible error en el formulario |
| 4 | Si `POST /documentos-fuente` acepta un campo `nota` | Solo se sube el archivo por ahora |
| 5 | Marcar como aproximado el HEX calculado desde CMYK | Se muestra solo en pantalla |
| 6 | Lista de diseños del pedido en el portal para agregar prendas | El portal solo permite editar prendas existentes |
| 7 | Respuesta de `GET /entrega` cuando aún no hay datos (404 o vacío) | Se tratan ambos como formulario vacío |
| 8 | Equivalencia de estados del Excel de ventas con los diez estados | No se importan estados |
| 9 | Notificación de enlace expirado sin temporizador | Se genera al consultar notificaciones |

Además: confirmar que la ruta de tipos de producto es `/api/catalogos/tipos-producto` (tarea 1.1 de OpenSpec).

Sobre el Excel de precios y recargos por talla: sirve como fuente de datos, no como catálogo. El frontend no importa Excel para tarifas. Debe cargarse en el backend o capturarse en la pantalla de Tarifas, y conviene verificar que el backend nuevo modele cada concepto del Excel.

---

## 9. Plan para llegar al 100%

Orden recomendado:

1. **Todos:** levantar el backend con usuarios de prueba de los cinco roles y datos de ejemplo.
2. **Cada persona:** probar su módulo con sus checklists y corregir los errores de integración. Persona 2 empieza por el ciclo de proforma y pagos.
3. **Persona 1:** recorrido completo del pedido de `BORRADOR` a `ENTREGADO` con un usuario de cada rol.
4. **Todos:** revisión visual en escritorio y celular.
5. **Persona 1:** cierre de OpenSpec y archivado del cambio `eliminate-cross-feature-imports`.
6. **Opcional pero recomendado:** pruebas automáticas mínimas del flujo crítico (login, crear pedido, cambiar estado, ciclo de proforma).
7. **Backend:** responder las preguntas del anexo F, empezando por la 1.
8. **Equipo:** decidir qué hacer con `xlsx` y `zod`.

---

## 10. Resumen de una línea por persona

| Persona | Código | Checklist | Listo para entregar |
| --- | --- | --- | --- |
| Base | Completo | Completo | Falta verificarlo con backend |
| Persona 1 | Completo | Parcial (7.9) | No, falta recorrido y OpenSpec |
| Persona 2 | Completo (Lista y Comercial) | Funcionalidad marcada; pruebas sin marcar | No, falta probar |
| Persona 3 | Completo | Sin checklist propio | No, falta probar |
| Persona 4 | Completo | Sin checklist propio | No, falta probar y resolver pregunta 1 |
