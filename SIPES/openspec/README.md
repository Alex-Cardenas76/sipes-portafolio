# OpenSpec vigente de SIPES

Especificación de comportamiento del backend actual (modelo `Z_Nuevo`). Reemplaza como referencia a `docs/archivo/openspec` y `docs/archivo/openspec-backend`, que describen el sistema anterior y se conservan solo como historia.

**Actualizada:** 2026-12-03, contra el código de `Backend/`, las 58 migraciones del repositorio, `docs/ia/DECISIONES.md` (hasta D-64) y `Z_Nuevo/catalogo_reglas_v0.3.md`.

## Cómo leerla

Cada `specs/<dominio>/spec.md` tiene `Purpose`, `Requirements` con escenarios `WHEN/THEN` y, al final, una sección `Trazabilidad` con las decisiones, migraciones, rutas y pruebas que respaldan lo escrito. Una regla que no figura en esa trazabilidad no debe darse por vigente.

| Dominio | Qué cubre |
| --- | --- |
| `base-datos-y-despliegue` | Producción, rol `sipes_app`, migraciones, triggers, salud |
| `core-architecture` | Convención de API, errores, roles, almacenamiento privado |
| `auth` | Login, invitaciones, recuperación, cambio y verificación de correo |
| `clientes` | Clientes, contactos, documento |
| `catalogos` | Productos, tallas, atributos, ubicaciones, tarifas |
| `pedidos` | Estados, cancelación, entrega final, ficha |
| `bloques` | Cierre y reapertura de Lista, Diseño y Comercial, snapshots |
| `grupos-lista` | Grupos, participantes, prendas, excepciones, personalizaciones, corte |
| `enlace-cliente` | Portal público por token y documentos fuente |
| `diseno` | Diseños, versiones, paleta, borrado |
| `reglas-pedido` | Mínimos, tela, regalo, mangas |
| `costos` | Versiones de costos del pedido |
| `documentos-comerciales` | Proforma y confirmación |
| `pagos-y-entrega` | Pagos, saldo, entrega, regalo entregado |
| `preparacion` | Preparación técnica, partes, enlaces, banderolas |
| `nesting-produccion` | Nesting, cola e inicio y fin de producción |
| `auditoria` | Registro de cambios, notificaciones, solicitudes |

## Contradicciones y huecos detectados al escribirla

1. **Catálogo desactualizado (R-A08).** El catálogo dice que reabrir desde `COLA_PRODUCCION` devuelve a `EN_DISENO`; el código (`sipes_reabrir_bloque`, migración `20261111000007_reapertura_desde_diseno`) lo rechaza y manda D-58. No es una duda del negocio: hay que corregir R-A08 en `Z_Nuevo/catalogo_reglas_v0.3.md`. El SQL conserva la transición `COLA_PRODUCCION → EN_DISENO` bajo `sipes.reapertura_autorizada`, pero ninguna reapertura ordinaria llega a ella (no se verificó si otra función la usa).
2. **Mínimo por grupo y por tela.** D-31, D-35 y D-40 están reemplazadas; manda D-62 (se quitó el mínimo de 12 por tela). El catálogo todavía menciona R-D12.
3. **Documentos que aún dicen «base de pruebas/oficial».** Manda D-64: `vwcxibxfjfimpvgztbrv` es producción.
4. **Decisiones del sprint de noviembre y diciembre de 2026 registradas el 2026-12-03** como D-65 a D-71 en `DECISIONES.md`: cuentas por invitación, enlaces de Preparación, corte «Por prenda», grupos con varios productos, protección de la Lista cerrada y borrado ordenado, documento opcional para `PARTICULAR` y flujo de versiones y borrado de Diseño. Se redactaron a partir de `ESTADO_PROYECTO.md`, `sprint_marcado.md` y las migraciones; el negocio debe revisarlas.
5. **Migraciones:** las 58 del repositorio están aplicadas en producción; `20261127000000_dni_opcional_cliente` se aplicó el 2026-12-03 (antes eran 57 de 58).

## Mantenimiento

Al cambiar una regla: actualizar primero `docs/ia/DECISIONES.md`, luego la spec del dominio y su trazabilidad. No marcar nada como vigente solo por estar escrito aquí; el código y las pruebas mandan (`AGENTS.md`).
