## Objetivo

Quiero mejorar visualmente y reorganizar la sección **Lista de prendas**, ya que actualmente concentra demasiada información, controles y acciones en una misma zona y puede resultar confusa.

La intención es hacerla más intuitiva y compacta **sin cambiar la lógica de negocio existente**.

IMPORTANTE: antes de implementar cualquier cambio, analiza el código actual y confirma cómo funcionan realmente los grupos, participantes, prendas, permisos, estados, validaciones, acciones masivas, diagnóstico, cierre y demás funcionalidades.

No asumas que esta descripción representa exactamente el modelo interno. Utilízala únicamente como propuesta de UX y adapta la implementación a la información real del proyecto.

## Concepto principal de la nueva interfaz

La jerarquía visual debería representar mejor la relación:

**Grupo → Participantes / Prendas**

Actualmente los grupos se perciben principalmente como filtros. Quiero que pasen a ser el contexto principal de trabajo.

El usuario debería poder entender fácilmente:

1. En qué grupo está trabajando.
2. Cuántos elementos tiene registrados ese grupo.
3. Si existe algún problema o pendiente.
4. Si está viendo participantes o prendas.
5. Qué acciones puede realizar en el contexto actual.

---

## 1. Cabecera más limpia

Mantener el título **Lista de prendas** y un resumen general del pedido, pero reducir elementos visuales innecesarios.

Mantener las métricas existentes que sean realmente útiles, como totales de prendas y tipos de producto.

Las acciones globales deben diferenciarse de las acciones específicas de un grupo.

Por ejemplo, acciones como diagnóstico/cierre pertenecen al pedido/lista completa, mientras que crear participantes, editar un grupo o realizar ciertas acciones masivas pueden depender del contexto seleccionado.

Reorganizar estas acciones según su función real.

---

## 2. Convertir los grupos en el selector principal

Los grupos no deberían sentirse como simples filtros.

Crear una sección claramente identificada como:

**Grupos**

Mostrar los grupos existentes mediante elementos compactos seleccionables, similares a tabs/cards.

Ejemplo conceptual:

[ Solo conjunto | 1/12 ⚠ ]

[ Solo camisetas | 2/12 ⚠ ]

[ Arqueros | 5/5 ✓ ]

[ + Nuevo grupo ]

Normalmente existirán aproximadamente entre 2 y 4 grupos, por lo que deben poder visualizarse directamente.

La solución también debe soportar correctamente más grupos si llegan a existir. Si no caben horizontalmente, implementar una solución responsive apropiada, por ejemplo desplazamiento horizontal u otra alternativa coherente con el diseño existente.

No limitar funcionalmente el sistema a cuatro grupos.

---

## 3. Grupo seleccionado

Cuando el usuario seleccione un grupo, mostrar debajo un resumen compacto del mismo.

Debe utilizar únicamente información que realmente exista en el sistema.

Conceptualmente podría mostrar:

- Nombre.
- Tipo de producto.
- Política de numeración.
- Cantidad contratada.
- Cantidad registrada.
- Progreso.
- Estado o pendientes relevantes.

Evitar repetir información que ya aparece claramente en otra parte.

Si existe una diferencia entre cantidad contratada y registrada, mostrarla de manera clara pero sin llenar permanentemente la pantalla de mensajes de error demasiado grandes.

Las advertencias deben tener una jerarquía visual proporcional a su importancia.

Las acciones menos frecuentes del grupo, como editar o eliminar, pueden agruparse si eso mejora la interfaz.

---

## 4. Participantes y Prendas

Debajo del grupo seleccionado mantener las dos vistas principales:

**Participantes | Prendas**

Estas funcionan como tabs dentro del grupo seleccionado.

### Participantes

Mostrar los participantes pertenecientes al grupo seleccionado y sus datos relevantes.

Las acciones de esta vista deben estar relacionadas con participantes, por ejemplo crear participante o las acciones existentes equivalentes.

### Prendas

Mostrar únicamente las prendas correspondientes al grupo seleccionado y los datos relevantes que actualmente maneja el sistema.

Mantener las funcionalidades existentes relacionadas con:

- Diseño.
- Tallas.
- Numeración.
- Nombre/apodo.
- Tipo de prenda.
- Excepciones.
- Personalizaciones.
- Valores efectivos.
- Edición.
- Cualquier otra funcionalidad actualmente implementada.

No eliminar campos ni comportamiento basándose únicamente en esta descripción. Confirmar primero qué utiliza realmente el sistema.

---

## 5. Acciones contextuales

Actualmente existen varias acciones distribuidas por la pantalla.

Reorganizarlas para que aparezcan donde tengan sentido.

Por ejemplo:

**Acciones globales de la lista/pedido**
- Enlace cliente.
- Diagnóstico/cierre.
- Otras acciones realmente globales.

**Acciones del grupo**
- Editar grupo.
- Eliminar grupo.
- Acciones que realmente afecten al grupo seleccionado.

**Acciones de Participantes**
- Nuevo participante.
- Acciones masivas relacionadas con participantes, si corresponde.

**Acciones de Prendas**
- Personalización masiva.
- Carga masiva, si realmente corresponde a esta vista.
- Otras acciones existentes relacionadas con prendas.

Esta clasificación es conceptual. Revisar el funcionamiento real antes de decidir la ubicación definitiva.

---

## 6. Creación y edición de grupos

Mantener el modal de creación/edición de grupos, pero mejorar su jerarquía visual y simplificarlo cuando sea posible.

No mostrar campos que no sean necesarios en ese momento si la lógica permite mostrarlos de forma contextual.

Por ejemplo, revisar si la justificación por diferencia de cantidad realmente necesita aparecer durante la creación de un grupo nuevo o si tiene más sentido mostrarla posteriormente cuando exista una diferencia real.

Esto debe decidirse después de revisar las reglas de negocio actuales.

No modificar las validaciones simplemente por razones visuales.

---

## 7. Diagnóstico y cierre

Mantener completamente la lógica actual de diagnóstico y cierre.

Visualmente, intentar separar el proceso de **trabajar con la lista** del proceso de **revisar si está lista para cerrarse**.

La pantalla principal debe priorizar la gestión de grupos, participantes y prendas.

Al entrar en diagnóstico/cierre, mostrar de forma clara:

- Problemas encontrados.
- Grupos incompletos.
- Diferencias de cantidades.
- Datos faltantes.
- Justificaciones necesarias.
- Condiciones que bloquean el cierre.
- Condiciones que ya están correctas.

Utilizar únicamente las validaciones reales existentes.

---

## 8. Reducir saturación visual

Buscar especialmente reducir:

- Cards dentro de cards innecesarias.
- Bordes excesivos.
- Textos explicativos repetidos.
- Botones visibles que se usan muy poco.
- Información duplicada.
- Alertas demasiado grandes para problemas secundarios.
- Espacios verticales innecesarios.
- Acciones sin relación directa con el contexto actual.

Mantener una interfaz limpia y consistente con el diseño actual de SubliteX.

No realizar un rediseño visual completamente diferente al resto del sistema.

---

## 9. Responsive

La interfaz debe funcionar correctamente en desktop y pantallas pequeñas.

En desktop, aprovechar el espacio horizontal disponible.

Los grupos deberían permanecer fácilmente accesibles y, cuando haya más de los que caben, utilizar un comportamiento responsive adecuado sin perder funcionalidad.

Las tablas existentes también deben conservar una experiencia usable en resoluciones menores.

---

## Resultado esperado

La experiencia debería sentirse aproximadamente así:

**Lista de prendas**

↓  
**Resumen general**

↓

**Grupos**

`[Grupo A] [Grupo B] [Grupo C] [+ Nuevo grupo]`

↓

**Resumen compacto del grupo seleccionado**

↓

`Participantes | Prendas`

↓

**Contenido y acciones correspondientes a la pestaña seleccionada**

↓

Cuando sea necesario:

**Diagnóstico y cierre**

La prioridad es que un usuario pueda entender visualmente que primero selecciona un **grupo** y después administra sus **participantes o prendas**.

## Restricciones importantes

- No cambiar la lógica de negocio solo para adaptar la interfaz.
- No inventar propiedades, estados, relaciones o datos.
- No inventar endpoints.
- No modificar el backend salvo que exista una necesidad real y se justifique previamente.
- No eliminar funcionalidades existentes.
- No romper permisos o restricciones por rol.
- No alterar las reglas de diagnóstico/cierre.
- No asumir que los ejemplos de este prompt coinciden exactamente con los datos reales.
- Reutilizar componentes, estilos, servicios, hooks, tipos y patrones existentes cuando sea posible.
- Mantener consistencia visual con el resto de SubliteX.

Antes de implementar, inspecciona la implementación actual y usa el código como fuente de verdad. Si alguna propuesta de este prompt contradice la lógica real del sistema, conserva la lógica real y adapta la propuesta visual.

El objetivo principal es **reorganizar la experiencia de usuario, no reconstruir el módulo**.