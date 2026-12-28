# Contexto vigente para IA — SIPES

Leer primero `../../AGENTS.md`. Estos archivos son **mapas de navegación**; no duplican cada campo ni reemplazan los artefactos técnicos.

| Archivo | Responde |
| --- | --- |
| `../../openspec/` | ¿Qué comportamiento debe cumplir cada dominio (requisitos y escenarios) y qué contradicciones siguen abiertas? OpenSpec vigente, actualizado el 2026-12-03. |
| `ESTADO_PROYECTO.md` | ¿Qué está diseñado, implementado, probado o pendiente? |
| `DECISIONES.md` | ¿Qué decidió el negocio y qué sigue abierto? |
| `MAPA_MODULOS.md` | ¿Qué hace cada módulo y qué tablas toca? |
| `MAPA_BASE_DATOS.md` | ¿Dónde están las 44 tablas, relaciones y funciones/triggers? |
| `REGLAS_NEGOCIO.md` | ¿Dónde se encuentra y verifica cada familia de reglas? |
| `MATRIZ_ROLES.md` | ¿Qué roles pueden llamar a cada endpoint y qué responde cada uno? (generado por `Backend/test/integracion-bk1/matriz-roles.ts`) |
| `PROFORMA_DOCUMENTO_FRONTEND.md` | ¿Qué datos entrega el backend para que el frontend dibuje el PDF de la proforma (N°5 y N°6) y cómo se emite con ese PDF? |
| `REGLAS_PEDIDO_MINIMOS_REGALO_MANGAS.md` | ¿Cuáles son las reglas confirmadas por el negocio de mínimo por tela, mangas, regalo y banderola, y qué contrato (sección 14) usa el frontend? Implementadas en el backend. |
| `LIMPIEZA_DATOS_PRUEBA.md` | Informe histórico de la limpieza del 2026-11-11, cuando la base aún era de pruebas. La base ahora es de producción (D-64): el script **no se ejecuta**. |
| `PENDIENTES_CATALOGO_Y_PRECIOS.md` | ¿Qué falta decidir de los precios y qué supuestos se tomaron al cargar el catálogo de Sublitex? |
| `PENDIENTES.md` | ¿Qué falta para operar el sistema? |
| `PLAN_PRODUCCION.md` | ¿Qué pasos, en qué orden y con qué criterio de salida llevan el sistema a producción? |
| `PLAN_CONFIRMACION_PEDIDO.md` | ¿Cómo pasa la firma del cliente de la proforma a la Confirmación de pedido, con qué reglas, rutas, candados y pruebas? (planificado, sin implementar) |
| `GUIA_BACKEND_PARA_FRONTEND.md` | Guía completa para el frontend: convenciones, reglas que condicionan la interfaz y las 214 operaciones con sus campos y errores. Ante cualquier diferencia manda `contrato-api-completo/openapi.json`. |
| `contrato-api-completo/` | `openapi.json` (214 operaciones en 167 rutas, regenerado el 2026-12-03) y `ejemplos.json` del recorrido completo, generados por `flujo-completo.ts` (la carpeta se regenera con una base desechable; se versiona `openapi.json`, y `ejemplos.json` está en `.gitignore` por su tamaño; ver `Backend/test/integracion-bk1/README.md`). |
| `PLAN_CARGA_INICIAL_EXCEL_VENTAS.md` | ¿Cómo se cubre cada columna del Excel de ventas con campos y endpoints del sistema? |
| `ROL_BD_APLICACION.md` | ¿Qué privilegios tiene el rol `sipes_app` de la aplicación y cómo se verifica? |
| `PORTAL_PUBLICO_EJEMPLOS.md` | ¿Qué escrituras tiene el cliente con el token del enlace y qué devuelven exactamente las lecturas públicas del portal? |

Fuentes de detalle: `../../Backend/prisma/schema.prisma`, `../../Backend/prisma/01_constraints.sql`, `../../Z_Nuevo/catalogo_reglas_v0.3.md`, `../archivo/Z_Nuevo_v0.3/E_R.md`, `../../Z_Nuevo/formato_snapshots.md` y `../../clientes.md`. El código operativo está en `../../Backend/`.

Al actualizar estos mapas, registrar la fecha y la evidencia. No convertir una propuesta en «hecho» por estar escrita en Markdown.
