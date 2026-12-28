# Pendientes del proyecto

Estado al **2026-12-03**. Lista de lo que falta para operar SIPES con seguridad y para cerrar el sprint de mejoras operativas. El detalle de lo hecho está en `ESTADO_PROYECTO.md`; las decisiones, en `DECISIONES.md`; los endpoints, en `GUIA_BACKEND_PARA_FRONTEND.md` y `contrato-api-completo/openapi.json`.

Prioridades: **bloqueante** (sin esto no se opera con seguridad), **importante** (se opera, con riesgo o con funciones caídas) y **menor**.

## Situación

- La base de Supabase `vwcxibxfjfimpvgztbrv` es **producción** con datos reales (D-64). Tiene las 58 migraciones del repositorio aplicadas y 0 fallidas. No existe otra base «oficial».
- El código del backend compila (`tsc` sin errores) y la integración local pasa completa: integración 48/48, flujo 111/111, catálogos 6/6, matriz de roles de 214 rutas y 447 llamadas contra el contrato. `openapi.json` tiene 214 operaciones en 167 rutas (regenerado el 2026-12-03).
- Hay cambios locales sin commit (cuentas por correo, `tipoEvidencia`, `openspec/`, decisiones D-64 a D-71 y documentos). El usuario hace los commits.

## Bloqueantes

1. **Confirmar qué backend corre en producción.** No está verificado si la versión desplegada incluye los últimos cambios (lote de verificación de correo, corrección de correo en invitaciones, `tipoEvidencia`). Si falta, desplegar según `PLAN_PRODUCCION.md` (fase 4) con `TRUST_PROXY=1`, `CORS_ORIGINS` sin `*` y los secretos del servidor.
2. **Usuarios de prueba activos en producción (8, con correo `test-`, `prueba-` o `qa-`).** Tienen claves de prueba. Decidir y desactivarlos desde la aplicación (no se borran, D-20). Ver `LIMPIEZA_DATOS_PRUEBA.md`.
3. **Bucket público `sublitex-archivos`.** Revisar su contenido y decidir si se retira; el resto de los buckets es privado.

## Importantes

4. **Frontend (otro repositorio).** Falta, según el backend ya listo:
   - Leer y mostrar `tipoEvidencia` (`PDF`, `IMAGEN` o `null`) y distinguir «Ver evidencia de aceptación» de «Descargar PDF».
   - Botón del lote `POST /api/auth/verificacion-correo/lote`, corrección del correo en invitaciones pendientes y aviso cuando `correoEnviado` es `false`.
   - Regenerar los tipos con `npm run api:tipos` a partir del contrato nuevo.
5. **Pruebas en pantalla del sprint** (casillas abiertas de `sprint_marcado.md`):
   - Entrega completa de cuentas: vencimiento y reenvío con Brevo real, y la entrega a spam de Gmail.
   - PDF oficial sin marca, con y sin captura de evidencia.
   - Conservar los datos ante un arrastre o un error de validación en Diseño; probar cada pestaña.
   - Versiones, colores y borrado de diseños (quitar de una versión, eliminar de la paleta, versión paralela, rechazo, reabrir aprobado).
   - Corte «Por prenda» de punta a punta y PDF con cortes mezclados (ningún grupo lo usa todavía con datos reales).
   - Permisos de acceso a los enlaces de Drive con los usuarios que harán la prueba.
   - Prueba por rol (Recepción, Diseño, Producción, Administración) y registro por fase.
6. **Verificación de correo al iniciar sesión.** Hay 28 cuentas activas de 30 sin correo verificado. Enviar el lote, esperar a que verifiquen y solo entonces exigir la verificación en el login.
7. **Decisiones del negocio abiertas:**
   - Precio de `KIT_COMPLETO` (hoy S/45, provisional) y recargo de arquero del kit (S/15, supuesto).
   - Si réplica, buzo, chaleco, básquet y vóley son productos o recargos.
   - Acabados, arquero, obsequios y muestras, y redondeo: ver `PENDIENTES_CATALOGO_Y_PRECIOS.md`.
   - Revisar con el negocio las decisiones D-65 a D-71, que se redactaron a partir de los documentos y las migraciones, no de una decisión nueva.
8. **Prueba de humo en producción con datos identificables.** Como la base ya no se restablece (D-64), la prueba se hace con un cliente y un pedido marcados como «PRUEBA» que luego se cancelan o desactivan; sus pagos y registros de cambio no se pueden borrar. Ver `PLAN_PRODUCCION.md`, fase 5.

## Menores

9. Corregir R-A08 en `Z_Nuevo/catalogo_reglas_v0.3.md`: el catálogo dice que reabrir desde cola vuelve a `EN_DISENO`, pero el código lo rechaza y manda D-58.
10. `sprint_marcado.md` apunta a `spring.md` y `alex_encontro.md`, que no existen.
11. El SQL conserva la transición `COLA_PRODUCCION → EN_DISENO` bajo `sipes.reapertura_autorizada`, pero ninguna reapertura ordinaria llega a ella; verificar si otra función la usa.
12. En producción aparecen dos migraciones `sincronizar_prisma` (`20261104000002` y `20261104000004`) que no están en el repositorio; confirmar que son solo un registro del conector.
13. `Backend/scripts/limpiar-pedidos-prueba.sql` sigue en el repositorio y borraría datos reales si alguien lo ejecuta; decidir si se retira o se protege.
14. Subir las versiones de las acciones de GitHub (aviso de Node 20) y fijar `ubuntu-24.04`; comprobar `docker build ./Backend`.
15. Cobertura baja en `diseno.service`, `proforma-pdf.service`, `enlace-cliente.service` y `prendas.service` (su flujo sí lo cubre la integración).
16. Archivos sueltos fuera del repositorio sin decidir (resúmenes y mensajes viejos, `usuarios-iniciales.sql`, `.posit/`, `package-lock.json` raíz vacío): decidir qué se conserva; no se borra nada sin orden.

## Lo que ya está hecho (resumen)

- **Backend completo** de BK1 (identidad, clientes, catálogos, pedidos, bloques), BK2 (grupos, Lista, prendas, enlace del cliente, Diseño) y BK3 (costos, proforma y confirmación, pagos, entrega, preparación, producción, nesting, auditoría).
- **Acuerdo de pedido** (2026-11-11): costos por versión, confirmación con aceptación y canal, adelanto y saldo, regalos individuales, cantidades, corte por prenda, reapertura desde diseño, banderolas de regalo.
- **Cuentas del personal** (D-65): invitación, recuperación, cambio de correo, verificación en lote; migraciones aplicadas.
- **Sprint de mejoras operativas** (D-66 a D-71): enlaces de Preparación, corte «Por prenda», grupos con varios productos, protección de la Lista cerrada y borrado ordenado, documento opcional para `PARTICULAR`, versiones y borrado de diseños. Todas las migraciones aplicadas en producción.
- **Contrato** regenerado el 2026-12-03 (214 operaciones) y **OpenSpec vigente** en `openspec/`.
- **Credenciales:** según el registro anterior se rotaron `sipes_app`, `service_role`, `postgres` y la del administrador el 2026-10-23; no se ha verificado desde entonces.
- **CI de GitHub** en verde sobre `main` (2026-10-29); falta ver su corrida con los cambios actuales.
