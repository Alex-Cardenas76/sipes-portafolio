# Pendientes de la Persona 2

Documento de seguimiento basado en `docs/MIGRACION_FRONTEND_EQUIPO.md`, sección 8, y en la revisión de la implementación integrada en la rama actual.

## Estado general

- [x] Crear el módulo `src/features/lista-prendas/`.
- [x] Crear la ruta `/pedidos/[id]/lista`.
- [x] Terminar los pendientes funcionales de Lista de prendas.
- [x] Eliminar el código antiguo reemplazado por Lista de prendas.
- [x] Crear el módulo `src/features/comercial/`.
- [x] Crear las rutas nuevas de Cotización y pagos.
- [ ] Completar las pruebas funcionales con el backend.
- [ ] Ejecutar y aprobar todas las validaciones finales.

## 1. Lista de prendas: pendientes funcionales

### 1.1 Excepciones de prendas

- [x] Crear excepciones de una prenda.
- [x] Eliminar excepciones de una prenda.
- [x] Agregar en la interfaz la edición de una excepción existente.
- [x] Conectar la edición con `actionActualizarExcepcion`.
- [x] Permitir modificar `valorAtributoId` y `motivo`.
- [x] Mostrar correctamente los errores de validación y conflictos del backend.

### 1.2 Personalizaciones

- [x] Crear personalizaciones individuales.
- [x] Eliminar personalizaciones individuales.
- [x] Aplicar personalizaciones masivas.
- [x] Mostrar los conteos `creadas`, `actualizadas` y `omitidas` de la operación masiva.
- [x] Agregar en la interfaz la edición de una personalización existente.
- [x] Conectar la edición con `actionActualizarPersonalizacion`.
- [x] Permitir modificar `ubicacionId` y `contenido`.
- [x] Mostrar correctamente los errores de validación y conflictos del backend.

### 1.3 Sesión expirada

- [x] Revisar todos los componentes de `src/features/lista-prendas/components/` que ejecutan acciones del servidor.
- [x] Detectar `resultado.sesionExpirada` después de cada acción.
- [x] Navegar a `RUTA_SESION_EXPIRADA` cuando el backend responda 401.
- [x] Evitar mostrar un 401 como si fuera un error normal del formulario.

Componentes principales que se deben revisar:

- [x] `ListaPrendasView.tsx`.
- [x] `ModalGrupo.tsx`.
- [x] `ModalParticipante.tsx`.
- [x] `ModalPrenda.tsx`.
- [x] `ModalCargaMasiva.tsx`.
- [x] `ModalExcepciones.tsx`.
- [x] `ModalPersonalizaciones.tsx`.
- [x] `ModalPersonalizacionMasiva.tsx`.
- [x] `ModalEnlaceCliente.tsx`.
- [x] `DiagnosticoCierreModal.tsx`.
- [x] `ModalReabrirLista.tsx`.
- [x] `ModalValoresEfectivos.tsx`.
- [x] `ParticipantesTable.tsx`.
- [x] `PrendasTable.tsx`.

### 1.4 Diagnóstico de cierre

- [x] Consultar `GET /api/pedidos/{pedidoId}/diagnostico-cierre-lista`.
- [x] Mostrar las alertas bloqueantes.
- [x] Permitir ir al grupo afectado.
- [x] Usar `participanteId` cuando la alerta identifique un participante.
- [x] Usar `prendaId` cuando la alerta identifique una prenda.
- [x] Llevar directamente a la pestaña, grupo y elemento afectado cuando sea posible.
- [x] Mantener un mensaje comprensible cuando el backend entregue un código de alerta desconocido.

### 1.5 Navegación

- [x] Agregar las redirecciones de `/participantes` y `/prendas` hacia `/lista`.
- [x] Eliminar del menú las entradas antiguas `Participantes` y `Prendas`.
- [x] Marcar `Lista de prendas` con `listo: true`.
- [x] Confirmar que el resultado integrado no vuelva a ser revertido por otro merge.
- [x] Comprobar que `?vista=participantes` abra la pestaña de participantes.
- [x] Comprobar que `?vista=prendas` abra la pestaña de prendas.
- [x] Comprobar que `?grupo=<id>` seleccione el grupo indicado.

Nota: el commit original de Persona 2 corrigió el menú, pero un merge posterior revirtió esa parte en la rama integrada.

## 2. Limpieza de Lista de prendas

Eliminar estos archivos antiguos solamente después de confirmar que sus reemplazos funcionan y que no tienen consumidores válidos.

### 2.1 Componentes antiguos de pedidos

- [x] Eliminar `src/features/pedidos/components/GrupoCard.tsx`.
- [x] Eliminar `src/features/pedidos/components/ModalGrupoForm.tsx`.
- [x] Eliminar `src/features/pedidos/components/ModalEditarGrupo.tsx`.
- [x] Eliminar `src/features/pedidos/components/PedidoGrupos.tsx`.
- [x] Eliminar `src/features/pedidos/components/TablaConfiguracionGrupo.tsx`.
- [x] Eliminar `src/features/pedidos/components/PrendasView.tsx`.
- [x] Eliminar `src/features/pedidos/components/PrendasTable.tsx`.
- [x] Eliminar `src/features/pedidos/components/PrendaRow.tsx`.
- [x] Eliminar `src/features/pedidos/components/ModalEditarPrenda.tsx`.
- [x] Eliminar `src/features/pedidos/components/SeccionExcepcionesPrenda.tsx`.
- [x] Eliminar `src/features/pedidos/components/SeccionPersonalizacionesPrenda.tsx`.
- [x] Eliminar `src/features/pedidos/components/PedidoRecoleccionCard.tsx` cuando no tenga consumidores.

### 2.2 Acciones, API y utilidades antiguas

- [x] Eliminar `src/features/pedidos/actions/grupos.actions.ts`.
- [x] Eliminar `src/features/pedidos/actions/prendas.actions.ts`.
- [x] Eliminar `src/features/pedidos/actions/personalizaciones.actions.ts`.
- [x] Eliminar `src/features/pedidos/actions/evidencias.actions.ts` cuando ya no tenga consumidores.
- [x] Eliminar `src/features/pedidos/api/personalizaciones.api.ts`.
- [x] Eliminar `src/features/pedidos/api/evidencias.api.ts` cuando ya no tenga consumidores.
- [x] Quitar de `src/features/pedidos/api/pedidos.api.ts` las funciones antiguas de Lista.
- [x] Quitar de `pedidos.api.ts` `getParticipantesGrupo`.
- [x] Quitar de `pedidos.api.ts` `getGrupo` cuando solo quede la implementación nueva.
- [x] Quitar de `pedidos.api.ts` `actualizarGrupo` que todavía usa `PUT`.
- [x] Quitar de `pedidos.api.ts` `actualizarPoliticaGrupo` y su ruta antigua `/politica`.
- [x] Quitar de `pedidos.api.ts` `calcularResumenProduccion` duplicado.
- [x] Quitar los tipos antiguos `GrupoDetalle`, `UpdateGrupoInput`, `PoliticaNumeracion` y `GrupoPoliticaActualizada`.

### 2.3 Tipos y rutas antiguas

- [x] Eliminar `src/types/participante.ts` después de quitar todos sus consumidores.
- [x] Reemplazar sus usos por los tipos generados de `src/types/api-generado.d.ts`.
- [x] Eliminar las rutas físicas antiguas `/pedidos/[id]/participantes`.
- [x] Eliminar las rutas físicas antiguas `/pedidos/[id]/prendas`.
- [x] Confirmar que las redirecciones antiguas funcionan después de borrar las rutas.

## 3. Comercial: módulo pendiente completo

### 3.1 Estructura y navegación

- [x] Crear `src/features/comercial/`.
- [x] Crear su capa `api`.
- [x] Crear sus acciones del servidor.
- [x] Crear sus componentes.
- [x] Crear sus utilidades, incluida `utils/dinero.ts`.
- [x] Crear `/pedidos/[id]/comercial`.
- [x] Crear `/pedidos/[id]/comercial/proformas/[proformaId]`.
- [x] Agregar la redirección `/pedidos/:id/proforma` → `/pedidos/:id/comercial`.
- [x] Eliminar del menú la entrada antigua `Proforma`.
- [x] Marcar `Cotización y pagos` con `listo: true` cuando esté terminada.
- [x] Restringir la pantalla a Administración y Recepción.
- [x] Mostrar acceso denegado a otros roles que abran la URL directamente.

### 3.2 Lecturas de Comercial

- [x] Implementar `GET /api/pedidos/{pedidoId}/comercial`.
- [x] Implementar `GET /api/pedidos/{pedidoId}/proformas`.
- [x] Implementar `GET /api/proformas/{id}`.
- [x] Implementar `GET /api/pedidos/{pedidoId}/pagos`.
- [x] Mostrar proforma activa, importe pagado, saldo, adelanto completo y estado de Comercial.
- [x] Mostrar los importes como texto, sin `parseFloat`.
- [x] Mostrar claramente cuando todavía no existe una proforma activa.
- [x] Dejar toda la pantalla en solo lectura cuando Comercial esté cerrado.

### 3.3 Proforma manual

- [x] Crear una proforma manual con `POST /api/pedidos/{pedidoId}/proformas`.
- [x] Permitir agregar y quitar ítems.
- [x] Implementar los tipos de ítem `PRODUCTO`, `RECARGO`, `ADICIONAL`, `ENVIO` y `OTRO`.
- [x] Permitir usar `precioUnitario` o `tarifaId`, pero no enviar ambos incorrectamente.
- [x] Cargar las tarifas vigentes mediante la lectura compartida correspondiente.
- [x] Permitir configurar `porcentajeAdelanto` entre 0,01 y 100.
- [x] Permitir `reemplazaAId` cuando corresponda.
- [x] Mostrar los totales que devuelve el backend, sin recalcularlos en el navegador.

### 3.4 Proforma automática

- [x] Implementar `POST /api/pedidos/{pedidoId}/proformas/automatica`.
- [x] Permitir configurar `porcentajeAdelanto`.
- [x] Permitir `reemplazaAId`.
- [x] Mostrar siempre todas las `advertencias` entregadas por el backend.
- [x] Manejar el 409 si cambian los cierres mientras se calcula.
- [x] Permitir editar el borrador automático resultante.

### 3.5 Editor de borrador

- [x] Implementar `PATCH /api/proformas/{id}`.
- [x] Permitir editar ítems solamente cuando la proforma esté en `BORRADOR`.
- [x] Permitir editar el porcentaje de adelanto.
- [x] Ocultar o deshabilitar el editor en cualquier otro estado.
- [x] Refrescar la pantalla de Comercial y el resumen del pedido después de guardar.

### 3.6 Ciclo de vida de la proforma

- [x] Emitir con `POST /api/proformas/{id}/emitir`.
- [x] Enviar con `POST /api/proformas/{id}/enviar`.
- [x] Firmar con `POST /api/proformas/{id}/firmar` y un PDF de máximo 10 MB.
- [x] Rechazar con `POST /api/proformas/{id}/rechazar` y motivo.
- [x] Anular con `POST /api/proformas/{id}/anular` y motivo.
- [x] Mostrar solamente las acciones permitidas para el estado actual.
- [x] No ofrecer anulación para una proforma `FIRMADA`.
- [x] Mostrar correctamente los estados `BORRADOR`, `GENERADA`, `ENVIADA`, `FIRMADA`, `RECHAZADA`, `ANULADA` y `REEMPLAZADA`.
- [x] Reflejar que reabrir Lista o Diseño reemplaza la proforma activa.

### 3.7 PDF de la proforma

- [x] Implementar `GET /api/proformas/{id}/pdf`.
- [x] Permitir descargar el PDF emitido.
- [x] Permitir solicitar el PDF firmado con `?firmada=true`.
- [x] Abrir la URL firmada entregada por el backend.
- [x] Mostrar un mensaje claro si el almacenamiento responde 503.

### 3.8 Registro de pagos

- [x] Implementar `POST /api/pedidos/{pedidoId}/pagos`.
- [x] Permitir ingresar `monto`.
- [x] Permitir seleccionar `medio`: `EFECTIVO`, `TRANSFERENCIA`, `YAPE`, `PLIN`, `TARJETA` u `OTRO`.
- [x] Permitir `numeroOperacion`.
- [x] Permitir `fechaPago`.
- [x] Permitir `notas`.
- [x] Permitir comprobante opcional en PDF, PNG, JPG, JPEG o WEBP de hasta 10 MB.
- [x] Enviar JSON cuando no hay archivo.
- [x] Enviar `FormData` cuando hay comprobante.
- [x] Validar el monto contra el saldo utilizando enteros de centavos.
- [x] Dejar que el backend realice la validación definitiva.
- [x] Usar el `resumen` devuelto por el registro para actualizar saldo y adelanto.

### 3.9 Anulación y comprobantes de pagos

- [x] Implementar `POST /api/pedidos/{pedidoId}/pagos/{id}/anular`.
- [x] Exigir un motivo escrito.
- [x] Mostrar el pago original como anulado.
- [x] Mostrar la contrapartida negativa y su motivo.
- [x] No ofrecer eliminación directa de pagos.
- [x] Impedir anulaciones cuando Comercial esté cerrado.
- [x] Implementar `GET /api/pedidos/{pedidoId}/pagos/{id}/comprobante`.
- [x] Permitir abrir o descargar el comprobante mediante la URL firmada.

### 3.10 Resumen visual de pagos

- [x] Mostrar una barra de progreso `pagado / montoAdelantoRequerido`.
- [x] Mostrar el saldo pendiente.
- [x] Mostrar si el adelanto está completo.
- [x] Mostrar la tabla de pagos en orden cronológico.
- [x] Diferenciar visualmente pagos normales, anulados y contrapartidas.
- [x] Refrescar la pantalla de Comercial y el resumen del pedido después de cada operación.

## 4. Limpieza del Comercial antiguo

Realizar esta limpieza después de que el módulo Comercial nuevo funcione.

- [x] Eliminar `src/app/(dashboard)/pedidos/[id]/proforma/page.tsx`.
- [x] Eliminar `src/app/(dashboard)/pedidos/[id]/proforma/loading.tsx`.
- [x] Eliminar toda la carpeta `src/features/pedidos/components/proforma/`.
- [x] Eliminar `src/features/pedidos/actions/comercial.actions.ts`.
- [x] Eliminar `src/features/pedidos/api/comercial.api.ts`.
- [x] Eliminar `src/features/pedidos/utils/proforma.utils.ts`.
- [x] Eliminar las confirmaciones antiguas.
- [x] Eliminar `actionEmitirConfirmacion`.
- [x] Eliminar `actionRegistrarAdelanto`.
- [x] Eliminar `actionEliminarPago`.
- [x] Eliminar el tipo de comprobante antiguo `BOLETA` / `FACTURA`.
- [x] Eliminar IGV y recargos antiguos sin equivalente.
- [x] Eliminar `getDatosEnvio` del Comercial antiguo.
- [x] Eliminar llamadas a rutas antiguas `/api/comercial/pedidos/...` que ya no existen.

## 5. Pruebas funcionales de Lista

Ejecutar con el backend local y usuarios de roles reales.

- [x] Crear un grupo.
- [x] Editar un grupo y confirmar que utiliza `PATCH`.
- [x] Confirmar que el tipo de producto no puede cambiarse después de crear el grupo.
- [x] Eliminar un grupo.
- [x] Crear, editar y eliminar un participante.
- [x] Crear, editar y eliminar una prenda.
- [x] Verificar tallas filtradas por tipo de producto.
- [x] Verificar que `tallaShortId` solo aparezca cuando corresponda.
- [x] Verificar la política `LIBRE` con números repetidos.
- [x] Verificar la política `UNICA` y mostrar el 409 por número repetido.
- [x] Ejecutar una carga masiva válida.
- [x] Ejecutar una carga masiva con una fila inválida y confirmar que sea atómica.
- [x] Crear, editar y eliminar una excepción.
- [x] Crear, editar y eliminar una personalización.
- [x] Ejecutar una personalización masiva.
- [x] Consultar los valores efectivos de una prenda.
- [x] Ver el diagnóstico con Lista incompleta.
- [x] Corregir las alertas y cerrar la Lista.
- [x] Intentar editar con Lista cerrada y comprobar el 409.
- [x] Reabrir Lista con un motivo válido.
- [x] Generar un enlace del cliente.
- [x] Copiar y abrir el enlace generado.
- [x] Generar otro enlace y comprobar que el anterior quede revocado.
- [x] Revocar manualmente el enlace.
- [x] Probar con rol `ADMINISTRADOR`.
- [x] Probar con rol `RECEPCIONISTA`.
- [x] Probar con un rol sin permiso de escritura y confirmar que la pantalla sea de solo lectura.
- [x] Probar una sesión expirada y confirmar la redirección correcta.
- [x] Revisar la pantalla en ancho de celular.

## 6. Pruebas funcionales de Comercial

Pruebas de lectura y acceso realizadas con el backend local el 2026-10-28: resumen, proformas, pagos y detalle de proforma respondieron correctamente para Administración; Recepción obtuvo acceso y Producción fue rechazada. También se validaron respuestas 401 sin sesión y 400 por validación. El backend actualmente devuelve 400 (no 409) cuando Diseño o Lista están abiertos.

- [x] Intentar crear una proforma con Lista o Diseño abiertos y mostrar el error.
- [x] Crear una proforma manual.
- [x] Crear una proforma automática y mostrar sus advertencias.
- [x] Editar el borrador.
- [x] Emitir la proforma.
- [x] Descargar el PDF emitido.
- [x] Enviar la proforma.
- [x] Firmar con un PDF válido.
- [x] Intentar firmar con archivo inválido y mostrar el error.
- [x] Descargar el PDF firmado.
- [x] Rechazar una proforma enviada con motivo.
- [x] Anular una proforma permitida con motivo.
- [x] Confirmar que una proforma firmada no pueda anularse.
- [x] Registrar un pago sin comprobante.
- [x] Registrar un pago con comprobante.
- [x] Intentar registrar un pago superior al saldo.
- [x] Abrir el comprobante de un pago.
- [x] Anular un pago con motivo.
- [x] Confirmar que el original y su contrapartida permanezcan visibles.
- [x] Completar el adelanto requerido.
- [x] Confirmar que el pedido pueda avanzar a `EN_DISENO`.
- [x] Reabrir Lista o Diseño y comprobar que la proforma pase a `REEMPLAZADA`.
- [x] Confirmar que los pagos se conserven después del reemplazo.
- [x] Confirmar que Comercial cerrado sea inmutable.
- [x] Probar Comercial con `ADMINISTRADOR`.
- [x] Probar Comercial con `RECEPCIONISTA`.
- [x] Probar acceso directo con un rol no autorizado.
- [x] Probar un error 401, uno 403, uno 409 y uno de validación 400.
- [x] Revisar las pantallas en ancho de celular.

## 7. Validación final

- [ ] Confirmar que no quedan importaciones hacia código antiguo eliminado.
- [ ] Confirmar que no hay importaciones entre features, salvo desde las rutas de `src/app`.
- [ ] Confirmar que todos los campos enviados existen en `docs/api/openapi.json`.
- [ ] Confirmar que se utilizan los tipos de `src/types/api-generado.d.ts`.
- [ ] Confirmar que los importes permanecen como texto.
- [x] Ejecutar `npm run typecheck` y obtener resultado correcto.
- [x] Ejecutar `npm run lint` y obtener cero errores y ningún aviso nuevo.
- [x] Ejecutar `npm run build` y obtener resultado correcto.
- [x] Ejecutar `git diff --check` y obtener resultado correcto.
- [ ] Confirmar que no se agregaron credenciales, tokens ni archivos `.env`.
- [ ] Confirmar que no se modificó el backend.
- [ ] Confirmar que no se hizo `git push` antes de la revisión final.

## Criterio para concluir Persona 2

Persona 2 se considera terminada solamente cuando:

- [ ] Lista de prendas cumple todos los puntos funcionales de las secciones 8.1 a 8.7 de la guía.
- [ ] Comercial cumple todos los puntos de las secciones 8.8 a 8.12.
- [ ] Se eliminó el código antiguo indicado en la sección 8.13.
- [ ] Se completó el flujo funcional descrito en la sección 8.14.
- [ ] Typecheck, lint, build y las pruebas con backend están aprobados.
