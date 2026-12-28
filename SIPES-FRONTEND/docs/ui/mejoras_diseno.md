## Objetivo

Mejorar la interfaz de la vista de detalle de un diseño para reducir el scroll vertical y organizar mejor la información existente.

No se debe cambiar la lógica de negocio, datos, validaciones, permisos, endpoints ni funcionamiento actual. La mejora debe centrarse principalmente en la organización y experiencia de usuario del frontend, reutilizando la implementación existente siempre que sea posible.

## Nueva organización

Actualmente las diferentes configuraciones del diseño aparecen una debajo de otra en una sola página, generando demasiado scroll.

Reorganizar el contenido en **3 pestañas principales (tabs)**:

### 1. General

Agrupar aquí la información general del diseño:

- Nombre del diseño.
- Estado/disponibilidad del diseño.
- Prendas compatibles.
- Cualquier información general que actualmente pertenezca a esta sección.

Evitar múltiples bloques innecesarios y mantener una distribución compacta.

Siempre que la lógica actual lo permita, utilizar una acción principal de guardado para los cambios de esta pestaña, sin modificar el comportamiento real del sistema.

---

### 2. Configuración técnica

Mover aquí todos los atributos técnicos utilizados posteriormente en producción, por ejemplo:

- Tela.
- Tela del short.
- Cuello.
- Acabado.
- Manga.
- Corte.
- Rib en cuello.
- Rib en mangas.
- Los demás atributos técnicos existentes.

Organizar los campos en un formulario compacto y responsive, evitando extender innecesariamente la página.

Mantener las validaciones actuales y destacar los campos críticos para producción si actualmente existe esa información.

---

### 3. Versiones y colores

Agrupar en esta pestaña toda la gestión relacionada con:

- Versiones del diseño.
- Mockups.
- Estado de aprobación.
- Información de aprobación.
- Imagen de cada versión.
- Paleta de colores asociada a cada versión.

Si existen varias versiones, permitir seleccionar una versión y mostrar únicamente el detalle de la versión seleccionada, en lugar de mostrar todos los mockups completos verticalmente.

La versión seleccionada debería mostrar de forma clara su mockup, estado e información correspondiente, junto con su paleta de colores.

## Gestión de colores

La creación o asignación de colores actualmente ocupa demasiado espacio dentro de la página.

Cambiar esta interacción para que la paleta muestre principalmente los colores ya asignados.

Agregar una acción como:

**+ Asignar color**

Al utilizarla, abrir un **modal/dialog**.

Dentro del modal permitir las dos operaciones que ya existen:

- Usar un color existente del pedido.
- Crear un nuevo color del pedido y asignarlo.

Mostrar los campos correspondientes dependiendo de la opción seleccionada.

Por ejemplo, al crear un color nuevo se mostrarán los datos existentes como nombre, HEX, referencia física, CMYK, rol y detalle del rol, según lo que realmente maneje el sistema.

No eliminar funcionalidad existente.

## Criterios de diseño

Mantener el estilo visual actual de SubliteX y reutilizar los componentes, estilos y patrones que ya utiliza el proyecto.

La estructura aproximada debe quedar:

`Diseño → General | Configuración técnica | Versiones y colores`

El cambio entre pestañas debe ocurrir dentro de la misma vista del diseño y no requiere crear páginas independientes.

En escritorio se debe aprovechar mejor el espacio horizontal y reducir considerablemente el scroll.

En pantallas pequeñas, los formularios deben reorganizarse correctamente de forma responsive.

Evitar:

- Cards dentro de cards innecesariamente.
- Encabezados y descripciones repetitivas.
- Espacios verticales excesivos.
- Mostrar formularios secundarios permanentemente.
- Mostrar todas las versiones completas una debajo de otra.

## Importante

Antes de modificar, revisar la implementación actual y reutilizar los datos, componentes, servicios, hooks, tipos, validaciones y acciones existentes.

**No inventar estructuras de datos ni cambiar el backend para adaptar el frontend.**

La prioridad es reorganizar visualmente la funcionalidad que ya existe, conservando el comportamiento actual.

El resultado debe hacer que cada una de las tres áreas principales pueda utilizarse con poco o ningún scroll en una pantalla de escritorio normal, especialmente General y Configuración técnica.