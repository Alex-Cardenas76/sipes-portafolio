# MVP del Dashboard operativo de SIPES

Fecha: 2026-11-30. Rama: `feature/dashboard-operativo-demo`.

## Resultado

Se implementó `/resumen-operativo` para identificar pedidos que requieren atención, su motivo y la pantalla existente donde resolverlos. La vista inicial usa datos reales; el escenario DEMO se selecciona de forma explícita, sin mezclar cifras ni sustituir silenciosamente una consulta fallida por datos ficticios.

Recepción tiene tres KPIs clicables: Por revisar, Pagos pendientes y Envíos por confirmar. Por revisar reúne revisión comercial, aceptación y aprobación técnica; cuenta pedidos únicos aunque tengan varios motivos. La tabla permite seleccionar por separado las listas de revisión, confirmaciones sin aceptar, adelantos pendientes, preparaciones por aprobar y envíos por confirmar.

Administración tiene Pedidos por etapa, Entregas vencidas y Preparaciones sin diseñador. Conserva el resumen visual por etapa, ahora con todos los estados del contrato, incluidos entregados y cancelados por separado. Cada etapa filtra su lista. La lista inicial de Administración también incluye los pendientes de Recepción.

Ambas vistas tienen búsqueda por código o cliente y filtros por motivo y etapa. Pulsar un KPI limpia los filtros anteriores y aplica su selección. Las tablas muestran código, cliente, fecha de entrega, motivo y acción. Un pedido puede ocupar varias filas, una por motivo. Se ordenan vencidos primero, luego fechas próximas y finalmente pedidos sin fecha. En móvil se conservan las tarjetas con la misma información y acción. Los controles tienen etiquetas, estados de selección y foco visible.

## Inspección y preservación del trabajo anterior

- Se confirmó que la Fase 1 DEMO estaba aplicada: commits `fd32b1d` y `12f1b3b`, datos en `pedidosDemo.ts`, componentes y ruta existentes.
- Antes de editar, Git solo mostraba `informes codex/` como no versionado. Se conserva su informe anterior sin cambios.
- Se leyeron las instrucciones de AGENTS.md y las guías locales de Next.js sobre Server/Client Components y Fetching Data antes de escribir código.
- Se inspeccionaron los GET, los tipos generados desde OpenAPI, el flujo de etapas, las pantallas de Comercial, Preparación, Datos y Entrega, y la documentación de flujo reciente.
- La documentación de migración contiene referencias históricas a proformas firmadas. Para el MVP se priorizaron el contrato actual y el flujo vigente: la confirmación es el documento aceptado; la proforma es opcional.

## Datos reales integrados

| Servicio existente | Uso en el Dashboard |
| --- | --- |
| `getPedidos()` → `GET /api/pedidos` | Código, cliente, estado, fecha de compromiso, diseñador principal; revisión comercial, etapas y vencimientos. |
| `getResumenComercial(id)` → `GET /api/pedidos/{id}/comercial` | Confirmación activa, aceptación, adelanto completo y monto de adelanto pendiente informado por el backend. |
| `getPreparaciones(id)` → `GET /api/pedidos/{id}/preparaciones` | Preparación vigente, revisión para aprobar y descarte de preparaciones aprobadas para la alerta de falta de diseñador. |
| `getEntrega(id)` → `GET /api/pedidos/{id}/entrega` | Modalidad de entrega y despacho a la agencia registrado. |

Las consultas se ejecutan en servidor reutilizando los servicios y la sesión existentes. Solo se pasan a la interfaz los campos necesarios; no se exponen credenciales. `loadData` conserva el tratamiento existente de sesiones expiradas. El botón Actualizar vuelve a consultar con `router.refresh()` y el HTTP compartido conserva `cache: no-store`.

No se verificaron cifras contra un backend con una sesión real autenticada durante esta ejecución. La integración se validó contra contratos y con GET simulados en pruebas; no se afirma que se hayan inspeccionado pedidos reales ni confirmado el volumen o latencia de producción.

## Reglas de negocio aplicadas

1. **Por revisar:** pedido `EN_REVISION`; incluye adicionalmente preparaciones pendientes de aprobación. Estar en revisión no implica por sí mismo una deuda ni una aceptación faltante.
2. **Confirmaciones sin aceptar:** en pedidos `EN_REVISION`, confirmación activa en `GENERADA` o `ENVIADA`. Se excluyen ausencia, borrador, firmada, rechazada, reemplazada y anulada.
3. **Pagos pendientes:** solo adelantos de pedidos `EN_REVISION`, con confirmación activa `FIRMADA`, `adelantoCompleto === false` y `adelantoPendiente > 0`. El monto proviene del backend; no se recalcula desde subtotal, porcentaje, pagos históricos ni proforma.
4. **Preparaciones por aprobar:** pedido `EN_DISENO` cuya preparación vigente esté `PARA_REVISION`. Se ignoran las invalidadas y se toma el mayor número de preparación no invalidada. Borradores y observadas no se presentan como listos para aprobar.
5. **Envíos por confirmar:** pedido `LISTO_PARA_ENTREGA`, modalidad de envío y `entregadoAgenciaEn` registrado. Se excluyen recojos en local, paquetes sin despachar y pedidos terminales.
6. **Entregas vencidas:** fecha de compromiso de calendario anterior al día actual en Perú y estado distinto de `ENTREGADO` o `CANCELADO`. Hoy no está vencido; fechas ausentes o inválidas no generan esta alerta. Se conserva el día de la fecha de compromiso, como en los formularios existentes.
7. **Preparaciones sin diseñador:** pedido `EN_DISENO`, sin diseñador principal y sin preparación vigente `APROBADA`. Incluye pedidos que aún no tienen preparación. No se considera suficiente un diseñador de apoyo; el contrato de edición exige principal para asignar apoyo.

## Rendimiento, cobertura y límites

- Una consulta general de pedidos; como máximo 24 consultas comerciales, 24 de preparación y 24 de entrega: hasta 73 GET por carga, con cuatro consultas de detalle simultáneas como máximo.
- Cada grupo prioriza pedidos vencidos y fechas próximas. Los pedidos fuera del límite o con un error de detalle no se consideran verificados.
- Los KPIs afectados por cobertura incompleta muestran `≥` y “Parcial”. Se informa cuántos pedidos se verificaron de cada grupo. Un fallo de consulta general muestra indicadores no disponibles, sin ceros falsos y sin activar DEMO automáticamente.
- La cobertura de etapas y vencimientos corresponde al listado completo que devuelve el servicio actual, cuyo contrato es un array sin paginación. Un cambio futuro del backend a respuesta paginada requerirá adaptar el consumo.
- Los indicadores comerciales se limitan a `EN_REVISION`; no representan cuentas por cobrar de todo el ciclo ni saldos finales. No se infiere deuda sin confirmación aceptada. Se documenta ese alcance también en pantalla.
- La confirmación de envío usa el hito real de entrega a agencia disponible en el contrato. No intenta inferir recepción desde guía, clave o fechas, ni cubre recolecciones locales.
- Las alertas orientan a revisar. El backend sigue validando la operación al resolverla; el Dashboard no intenta autorizar pagos, aprobar preparaciones ni cambiar etapas.
- El enlace de pagos abre Comercial, donde hay que elegir la pestaña Pagos: la pantalla existente no ofrece un parámetro para abrir esa pestaña directamente y está fuera del alcance autorizado.
- No se midió rendimiento con volumen real ni se realizó validación visual/interactiva en un navegador autenticado. Se mantuvieron los puntos de quiebre responsive y componentes compartidos existentes.

## Qué sigue siendo DEMO

El selector “Escenario DEMO” utiliza los ocho pedidos ficticios originales, conservados en `pedidosDemo.ts`, y dos casos adicionales locales para adelanto pendiente y falta de diseñador. Los pendientes son explícitos y ficticios. La fecha de referencia es fija: 06/12/2026, para mostrar escenarios vencidos y próximos de forma reproducible.

Los nombres de cliente de la demostración también son ficticios. Toda la vista lleva identificación DEMO. Las acciones DEMO son texto sin enlace, con aviso de que son ilustrativas. Además, la función de navegación bloquea por bandera DEMO, código o ID `DEMO-*`, y el origen real descarta esos códigos e IDs antes de contar o consultar detalles. No se crearon entidades ni IDs reales para la demostración.

## Validación

- `git diff --check`: correcto; solo advertencias locales de conversión LF/CRLF de Git.
- `npx.cmd tsc --noEmit`: correcto, repetido tras los cambios de interfaz.
- `npm.cmd run lint`: correcto después de corregir una variable reservada por la regla de Next.js en el archivo de pruebas.
- `node --test src/features/dashboard/data/operativo.test.mjs`: siete pruebas correctas. Cubren fechas y ordenamiento, enlaces DEMO, estados comerciales, exclusión de DEMO del origen real, preparación vigente, envíos y límites/concurrencia/errores de GET. No requieren backend ni escrituras.
- `npm.cmd run build`: correcto en el reintento final, código de salida 0. Compilación, TypeScript, generación de páginas y optimización completadas; `/resumen-operativo` figura como ruta dinámica. Primera ejecución bloqueada por descarga de Inter desde Google Fonts; se repitió con acceso de red autorizado. La siguiente ejecución se detuvo al final con `SecurityFatalError`; el reintento final continuó y conservó un aviso de vulnerabilidad de la versión instalada de Next.js. Se recomienda actualizar esa dependencia en una tarea separada; no se cambió la versión dentro de este MVP.
- Los comandos se ejecutaron mediante `npm.cmd` y `npx.cmd` porque la política local de PowerShell bloquea los lanzadores `.ps1`. No se modificó la política del sistema.

## Archivos y restricciones

Se modificaron `src/features/dashboard/components/ResumenOperativo.tsx`, su CSS y la página `/resumen-operativo`. Se añadieron la tabla responsive, el modelo operativo, el cargador de GET, la extensión DEMO y las pruebas bajo `src/features/dashboard/`. Este informe se añade a `informes codex/`.

No se modificaron backend, base de datos, Prisma, autenticación, permisos, roles, servicios HTTP compartidos, contratos generados ni otras pantallas. No se crearon endpoints ni se ejecutaron migraciones, operaciones de escritura de negocio, commit o push. No se actualizó Next.js: cualquier actualización de dependencias requiere un alcance separado.
