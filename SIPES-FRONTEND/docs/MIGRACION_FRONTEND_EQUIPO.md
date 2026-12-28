
# Migración del frontend SIPES al backend nuevo

Guía de trabajo para cuatro personas. Fecha de redacción: 26 de octubre de 2026.

Este documento está escrito para personas que no conocen el proyecto. No hace falta haber leído nada antes. Cada persona debe leer las secciones 0 a 6 (comunes) y después solo la sección de su persona (7, 8, 9 o 10). Los anexos (sección 11) sirven de consulta.

---

## 0. Léelo primero

### 0.1 Qué se pide

El backend de SIPES se reescribió. El frontend (esta carpeta) fue construido para el backend anterior y por eso muchas pantallas ya no funcionan con el nuevo. Hay que adaptar el frontend: cambiar los campos que se envían y se reciben, cambiar las rutas del backend que se llaman, y agregar las pantallas que faltan.

El frontend actual compila, pero compilar no significa que funcione: casi todo lo que llama al backend usa nombres de campos y rutas que ya no existen.

### 0.2 Cómo está organizado este documento

| Sección | Para quién | Contenido |
| --- | --- | --- |
| 1 | Todas las personas | Qué es SIPES y el vocabulario |
| 2 | Todas | Lo que ya está hecho y listo para usar (la base común) |
| 3 | Todas | Quién hace qué, y en qué orden |
| 4 | Todas | Reglas para no pisarse el trabajo |
| 5 | Todas | Cómo preparar tu computadora |
| 6 | Todas | Cómo se escribe una pantalla en este proyecto |
| 7 | Persona 1 | Tareas de la Persona 1 |
| 8 | Persona 2 | Tareas de la Persona 2 |
| 9 | Persona 3 | Tareas de la Persona 3 |
| 10 | Persona 4 | Tareas de la Persona 4 |
| 11 | Consulta | Anexos: permisos, estados, errores, lista de verificación, preguntas abiertas |

### 0.3 Documentos del backend (la fuente de verdad)

Todo lo que dice este documento sobre el backend sale de estos archivos. Si algo no coincide, mandan ellos.

| Archivo | Para qué sirve |
| --- | --- |
| `docs/api/openapi.json` (en este repositorio) | El contrato completo de la API: 164 operaciones. Es de donde salen los tipos de TypeScript. |
| `docs/api/MATRIZ_ROLES.md` (en este repositorio) | Qué rol puede llamar cada ruta. |
| `SIPES/docs/ia/GUIA_BACKEND_PARA_FRONTEND.md` (repositorio del backend) | Guía principal. Cada operación con sus campos, errores y roles. Para buscar una operación, busca su ruta, por ejemplo `POST /api/prendas`. |
| `SIPES/docs/ia/CONTRATO_API_BK1.md` | Autenticación, clientes, catálogos, pedidos y bloques, con ejemplos reales. |
| `SIPES/docs/ia/CONTRATO_API_BK2.md` y `ENDPOINTS_BK2.md` | Lista de prendas y diseño. |
| `SIPES/docs/ia/ENDPOINTS_BK3.md` | Comercial, entrega, taller y trazabilidad. |
| `SIPES/docs/ia/MATRIZ_ROLES.md` | Igual que la copia de este repositorio. |
| `rutas_frontend.md` | Propuesta de rutas y menús del frontend nuevo. |

Regla de oro: **nunca adivines el nombre de un campo.** Búscalo en `docs/api/openapi.json` o en la guía, o usa los tipos generados (sección 2.3), que no te dejan equivocarte.

---

## 1. Contexto mínimo

### 1.1 Qué es SIPES

SIPES es el Sistema de Información y Pedidos de Sublitex, una empresa que fabrica ropa deportiva y escolar por sublimación digital (la tinta se imprime sobre papel y de ahí pasa a la tela con calor). El sistema acompaña un pedido desde que el cliente lo pide hasta que se entrega.

Idea central: **la prenda es la unidad que se cuenta**, no la persona. Un pedido tiene grupos, cada grupo tiene participantes (personas) y cada participante tiene una o más prendas (camiseta, short, etc.). Ningún total se escribe a mano: todo se calcula.

### 1.2 Cómo se divide el sistema

El proyecto tiene dos programas:

- **Backend** (NestJS, API REST): guarda y valida todo. No está en esta carpeta. Escucha en `http://localhost:3001`.
- **Frontend** (esta carpeta, Next.js 16 con React 19): las pantallas. Nunca habla con la base de datos; solo llama al backend.

### 1.3 Vocabulario

| Término | Qué significa |
| --- | --- |
| Pedido | Una orden de trabajo para un cliente. Tiene un código como `SUB-000842` y un estado. |
| Cliente | Colegio, promoción, club, empresa o persona particular que hace pedidos. Tiene contactos. |
| Grupo | Parte de un pedido con un mismo producto y una cantidad contratada. Ejemplo: "Primaria, 40 kits de fútbol". |
| Participante | Persona que recibirá prendas dentro de un grupo. |
| Prenda | Una pieza concreta de un participante: talla, número, nombre en la prenda. |
| Lista | El conjunto de grupos, participantes y prendas de un pedido. |
| Diseño | Un arte gráfico (por ejemplo "camiseta de jugador") con versiones, colores y configuración. |
| Mockup | La imagen de cómo quedará la prenda. Cada versión de un diseño lleva una imagen. |
| Bloque | Cada pedido tiene tres: DISENO, LISTA y COMERCIAL. Pueden estar abiertos o cerrados. |
| Cerrar un bloque | Congelar su contenido con una foto inmutable (snapshot). Después no se puede editar sin reabrir. |
| Reabrir un bloque | Volver a editar un bloque cerrado. Exige un motivo escrito. |
| Acuse de recibo | Confirmación de Diseño o Producción de que vieron la nueva versión tras una reapertura. |
| Proforma | La cotización formal al cliente. Se emite en PDF, se envía y el cliente la firma. |
| Pago / adelanto | Dinero que paga el cliente. Se liga a la proforma firmada. |
| Preparación | Ficha técnica que Diseño prepara para producción (medidas del arte por diseño, con vista previa). |
| Nesting | Distribución de impresión: acomodo de partes de uno o varios pedidos sobre un rollo de tela. |
| Producción | Etapa en el taller: se registra cuándo empieza y cuándo termina. |
| Entrega | Datos para entregar el pedido: recojo en local o envío, guía y clave de recojo. |
| Enlace del cliente | Dirección web con un código secreto (token) que permite al cliente completar su lista sin tener usuario. |
| Token | Código secreto en un enlace. Se muestra una sola vez al crearlo. |
| JWT | La credencial que recibe quien inicia sesión. Dura 24 horas. No se renueva. |
| Rol | Permiso general de un usuario: ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO. |
| 403 / 409 / 401 | Códigos de error (ver anexo C). |

### 1.4 Ciclo de vida del pedido

Un pedido pasa por estos estados, siempre en este orden. `ENTREGADO` y `CANCELADO` son finales y no admiten ningún cambio.

| Estado | Qué ocurre | Cómo se pasa al siguiente | Quién |
| --- | --- | --- | --- |
| BORRADOR | Pedido recién creado | `PATCH /api/pedidos/:id/estado` con `EN_CONFIGURACION` | Recepción, Administración |
| EN_CONFIGURACION | Se arman grupos y diseños | Igual, con `EN_RECOLECCION` | Recepción, Administración |
| EN_RECOLECCION | Se carga la lista de participantes y prendas | Igual, con `EN_REVISION`. Exige Lista y Diseño cerrados | Recepción, Administración |
| EN_REVISION | Se cotiza y se cobra el adelanto | Igual, con `EN_DISENO`. Exige proforma firmada y adelanto completo | Recepción, Administración |
| EN_DISENO | Diseño completa la preparación técnica | Igual, con `COLA_PRODUCCION`. Exige preparación aprobada | Diseño, Administración |
| COLA_PRODUCCION | Espera su turno en el taller | `POST /api/pedidos/:pedidoId/produccion/iniciar` | Operario de producción |
| EN_PRODUCCION | Se fabrica | `POST /api/pedidos/:pedidoId/produccion/finalizar` | Operario de producción |
| LISTO_PARA_ENTREGA | Terminado, esperando entrega | `POST /api/pedidos/:id/entregar` (exige Comercial cerrado) | Despacho |
| ENTREGADO | Fin | No admite cambios | — |
| CANCELADO | Fin | `POST /api/pedidos/:id/cancelar` con motivo (mínimo 5 caracteres). Solo hasta EN_REVISION | Recepción, Administración |

Reglas que condicionan las pantallas:

- Desde `EN_PRODUCCION` en adelante, Lista y Diseño no admiten escrituras.
- Comercial (proformas y pagos) se cierra automáticamente cuando la proforma firmada está saldada y el pedido está en `EN_PRODUCCION` o `LISTO_PARA_ENTREGA`. Los datos de entrega se gestionan por separado y no son requisito para ese cierre. No existe un botón de "cerrar Comercial".
- Retroceder un estado solo ocurre reabriendo un bloque.
- `PATCH .../estado` no acepta `CANCELADO` ni `ENTREGADO`, y no acepta ningún campo aparte de `estado` (si envías `motivo` ahí, el backend responde 400).

---

## 2. Qué ya está hecho: la base común

La base ya está implementada en el árbol de trabajo (la persona dueña de la base la sube al repositorio antes de que las demás empiecen; ver sección 3.3). No la rehagas ni la copies: úsala.

Estado verificado al terminar la base: `npm run typecheck` sin errores, `npm run lint` con 0 errores y 17 avisos (antes 20), `npm run build` correcto, y una prueba manual del control de sesión.

### 2.1 Lista de lo que existe

| Archivo o carpeta | Qué hace |
| --- | --- |
| `package.json` | Next actualizado a 16.4.3. Nuevo script `npm run api:tipos`. |
| `next.config.ts` | Fija la raíz del proyecto (`turbopack.root`), permite subir archivos de hasta 25 MB a las acciones del servidor y lee las redirecciones de `src/lib/navigation/redirecciones.ts`. |
| `docs/api/openapi.json` | Copia del contrato del backend. |
| `docs/api/MATRIZ_ROLES.md` | Copia de la matriz de roles. |
| `src/types/api-generado.d.ts` | Tipos generados desde el contrato (10.795 líneas). **No se edita a mano.** |
| `src/types/api.ts` | Ayuda para usar los tipos: `Esquema<"NombreDelTipo">`. |
| `src/lib/api/http.ts` | Cliente HTTP único: `apiGet`, `apiPost`, `apiPatch`, `apiPut`, `apiDelete`. |
| `src/lib/api/errores.ts` | `resultadoDeError()` y el tipo `ResultadoAccion` para las acciones del servidor. |
| `src/lib/api/loadData.ts` | `loadData()` para cargar datos en una página y mostrar el error en línea. |
| `src/lib/auth/roles.ts` | Los cinco roles reales, sus etiquetas y `puedeVerInformacionFinanciera`. |
| `src/lib/auth/permisos.ts` | `puede(rol, "accion")` y `puedeCambiarEstadoA(rol, estado)`. |
| `src/lib/auth/token.ts` | Lee el JWT (nombre, rol, expiración). |
| `src/lib/auth/session.ts` | `getSessionToken()` y `getUserFromToken()`. Devuelven nulo si el token venció. |
| `src/proxy.ts` | Primera barrera de acceso: sin sesión o con sesión vencida, manda al login. |
| `src/app/sesion/expirada/route.ts` | Borra la cookie y lleva al login (`?expirada=1&volver=...`). |
| `src/lib/pedidos/estados.ts` | Los diez estados, sus etiquetas y funciones (`esEstadoTerminal`, `sePuedeCancelar`, `listaYDisenoEditables`). |
| `src/types/pedido.ts` | `EstadoPedido` con los diez estados. |
| `src/components/ui/EstadoPedidoBadge` | Etiqueta de color para cada estado. |
| `src/lib/navigation/menus.ts` | Los menús laterales, filtrados por rol. Único lugar donde se declaran enlaces. |
| `src/lib/navigation/redirecciones.ts` | Redirecciones de rutas viejas a nuevas. |
| `src/components/layout/SidebarShell.tsx`, `MainSidebar.tsx`, `PedidoSidebar.tsx`, `AppShell.tsx` | Barras laterales con el nombre y el rol de quien inició sesión. |
| `src/lib/bloques/api.ts` y `actions.ts` | Cerrar y reabrir Lista o Diseño (compartido por varias pantallas). |
| `src/lib/catalogos/types.ts` y `api.ts` | Lectura de catálogos ya convertida al formato del backend nuevo. |
| `src/features/pedidos/utils/etapasConfig.ts` | Guía de etapas reescrita para los diez estados. |

### 2.2 Cómo se usa cada pieza

**Cliente HTTP.** Se usa solo desde el servidor (páginas y acciones del servidor). Envía el token automáticamente. Si algo falla lanza `SipesApiError`, que tiene `status`, `message` (texto listo para mostrar) y `messages` (un texto por campo cuando es un error de validación).

```ts
import { apiGet, apiPost } from "@/lib/api/http";
import type { Esquema } from "@/types/api";

type Cliente = Esquema<"ClienteRespuesta">;

export function getClientes() {
  return apiGet<Cliente[]>("/api/clientes");
}
```

`apiPost` acepta un objeto (se envía como JSON) o un `FormData` (se envía como multipart, para archivos). No pongas `Content-Type` a mano con `FormData`.

**Acciones del servidor con manejo de errores.**

```ts
"use server";
import { revalidatePath } from "next/cache";
import { resultadoDeError, type ResultadoAccion } from "@/lib/api/errores";

export async function actionCancelarPedido(pedidoId: string, motivo: string): Promise<ResultadoAccion> {
  try {
    await apiPost(`/api/pedidos/${encodeURIComponent(pedidoId)}/cancelar`, { motivo });
    revalidatePath(`/pedidos/${pedidoId}`, "layout");
    return { ok: true };
  } catch (error) {
    return resultadoDeError(error, "No se pudo cancelar el pedido.");
  }
}
```

Los componentes de cliente importan `ResultadoAccion` y `RUTA_SESION_EXPIRADA` desde `@/lib/api/resultado` (no desde `errores`, que trae código de servidor). Si el resultado trae `sesionExpirada: true` (el backend respondió 401), la pantalla debe navegar a `RUTA_SESION_EXPIRADA` (`/sesion/expirada`).

**Cargar datos en una página.**

```ts
const [pedidoRes, gruposRes] = await Promise.all([
  loadData(() => getPedido(id)),
  loadData(() => getGrupos(id)),
]);
```

`loadData` devuelve `{ data, error }`. Si el backend responde 401 redirige solo al login. Para cualquier otro error devuelve el texto en `error` y la página lo muestra en línea (`inlineWarning`).

**Permisos en pantalla.** Sirven para ocultar botones. El backend vuelve a validar siempre.

```ts
import { puede } from "@/lib/auth/permisos";

const usuario = await getUserFromToken();
const puedeEscribirLista = puede(usuario?.rol, "lista.escribir");
```

Las acciones disponibles están en `src/lib/auth/permisos.ts` (por ejemplo `pedido.crear`, `lista.escribir`, `diseno.escribir`, `comercial.escribir`, `entrega.guiaYClave`, `produccion.operar`). Si te falta una, pídele a la Persona 1 que la agregue (es una línea).

**Menús.** Cuando termines una pantalla nueva, abre `src/lib/navigation/menus.ts`, busca su línea (tiene `listo: false`) y cámbiala a `listo: true`. Si había una pantalla vieja equivalente (marcada `legado: true`), borra esa línea. No toques los componentes del sidebar.

### 2.3 Tipos de la API

Los tipos salen del contrato. Para usar uno:

```ts
import type { Esquema } from "@/types/api";
type Pedido = Esquema<"PedidoDetalleRespuesta">;
type CrearPrenda = Esquema<"CreatePrendaDto">;
```

Para ver todos los nombres disponibles abre `src/types/api-generado.d.ts` y busca dentro de `components["schemas"]`. Los nombres terminan en `Respuesta` (lo que devuelve el backend) o en `Dto` (lo que se envía).

Solo la Persona 1 ejecuta `npm run api:tipos` (regenera el archivo si el backend cambia el contrato). Los demás no.

### 2.4 Qué NO hace la base (lo hace cada persona en su módulo)

- No cambia pantallas de módulos (listado de pedidos, ficha, lista de prendas, diseño, comercial...). Solo hizo que compilen con los roles y estados nuevos.
- Las pantallas viejas siguen existiendo y siguen en el menú marcadas como `legado`. Siguen llamando a rutas que el backend ya no tiene, así que van a fallar al abrirlas. Se irán reemplazando.

---

## 3. Reparto del trabajo

### 3.1 Resumen

| Persona | Tipo | Módulos |
| --- | --- | --- |
| Persona 1 | Principal, dueña o dueño de la base | Login y sesión, Usuarios, Pedidos (listado, nuevo, resumen, datos, estados, cancelar), Documentos fuente, Entrega, Historial (bloques, solicitudes de cambio, registro de cambios), Notificaciones |
| Persona 2 | Principal | Lista de prendas completa (grupos, participantes, prendas, carga masiva, excepciones, personalizaciones, enlace del cliente), Cotización y pagos (proformas y pagos) |
| Persona 3 | Secundaria | Diseños (versiones, colores, configuración, aprobación), Preparación de producción |
| Persona 4 | Secundaria | Clientes, Catálogos y Tarifas, Producción, Distribuciones de impresión (nesting), Portal del cliente |

### 3.2 Por qué así

Cada persona tiene carpetas propias, así que no editan los mismos archivos. Los módulos que dependen unos de otros están separados en el orden en que se necesitan: Lista antes que Cotización, Diseño antes que Preparación. Los archivos que usan todos pertenecen a una sola persona (la Persona 1).

### 3.3 Orden de trabajo

1. **Antes de empezar (Persona 1).** Revisa y sube la base común al repositorio (rama `main`). Hasta que eso pase, nadie debe empezar a cambiar archivos. Mientras tanto, todas pueden leer el documento, preparar su computadora (sección 5) y estudiar el contrato de su módulo.
2. **Cada persona crea su rama** a partir de `main` ya actualizada (sección 4.2).
3. **Primeros pasos recomendados de cada una**: archivo `api`, luego `actions`, luego la pantalla. Dentro de cada módulo las tareas están numeradas en el orden en que conviene hacerlas.
4. **Dependencias entre personas** (qué necesita cada una de otra):

| Quién | Necesita | De quién | Qué hacer mientras espera |
| --- | --- | --- | --- |
| Persona 2 (Cotización y pagos) | Un pedido con Lista y Diseño cerrados para probar | Persona 2 (Lista) y Persona 3 (Diseño) | Primero termina Lista; arma la pantalla de cotización mientras Diseño se completa. Para probar el flujo real hacen falta ambos bloques cerrados. |
| Persona 3 (Preparación) | Un pedido en `EN_DISENO` | Persona 1 (cambio de estado) y Persona 2 (proforma firmada y adelanto) | Empezar por Diseños, que va primero |
| Persona 4 (Nesting) | Preparaciones aprobadas | Persona 3 | Construir primero la lista y la creación de nestings |
| Persona 4 (Portal del cliente) | Un enlace de cliente emitido | Persona 2 (enlace) | Emitir el enlace desde Swagger (`POST /api/pedidos/{pedidoId}/enlace-cliente`) para probar |
| Persona 4 (Portal del cliente) | Una decisión del backend sobre los catálogos públicos | Equipo del backend | Ver la pregunta 1 del anexo F; construir el resto del portal |
| Todas | Cerrar y reabrir Lista o Diseño | Ya está en `src/lib/bloques` | Usar `actionCerrarBloque` y `actionReabrirBloque` directamente |
| Persona 1 (Resumen y estados) | Que los módulos de las demás existan para enlazarlos | Personas 2, 3 y 4 | Los enlaces del menú aparecen cuando cada quien marca `listo: true` |

### 3.4 Dónde se prueba todo junto

Hay un flujo completo de punta a punta que sirve de prueba de integración manual (sección 5.4). Cuando todas terminen, la Persona 1 lo recorre una vez con un usuario de cada rol.

---

## 4. Reglas para no pisarse

### 4.1 Quién es dueño de qué carpeta

**Regla central: solo la persona dueña edita su carpeta.** Si necesitas cambiar un archivo de otra persona, pídeselo por mensaje. No lo cambies tú.

| Carpeta o archivo | Dueña o dueño |
| --- | --- |
| `src/lib/api/`, `src/lib/auth/`, `src/proxy.ts`, `src/app/sesion/`, `src/types/` (todo), `src/lib/pedidos/`, `src/lib/bloques/`, `src/lib/navigation/menus.ts` (estructura), `src/components/layout/`, `src/components/ui/` (salvo componentes nuevos de un módulo), `src/app/globals.css`, `next.config.ts`, `package.json`, `package-lock.json`, `eslint.config.mjs`, `tsconfig.json`, `docs/api/` | Persona 1 |
| `src/features/auth/`, `src/features/usuarios/`, `src/features/pedidos/` (todo), `src/features/entrega/` (nueva), `src/features/historial/` (nueva), `src/features/notificaciones/` (nueva) | Persona 1 |
| `src/app/(dashboard)/pedidos/page.tsx`, `src/app/(dashboard)/pedidos/[id]/layout.tsx`, `.../[id]/page.tsx`, `.../[id]/datos/`, `.../[id]/entrega/`, `.../[id]/historial/`, `src/app/(dashboard)/usuarios/` y `administracion/usuarios/`, `src/app/(dashboard)/auditoria/` y `registro-cambios/`, `src/app/(dashboard)/notificaciones/`, `src/app/(auth)/` | Persona 1 |
| `src/features/lista-prendas/` (nueva, reemplaza a `features/participantes`), `src/features/comercial/` (nueva) | Persona 2 |
| `src/app/(dashboard)/pedidos/[id]/lista/`, `.../[id]/comercial/` | Persona 2 |
| `src/features/disenos/` (nueva), `src/features/preparacion/` (nueva) | Persona 3 |
| `src/app/(dashboard)/pedidos/[id]/disenos/`, `.../[id]/preparacion/` | Persona 3 |
| `src/features/clientes/`, `src/lib/clientes/`, `src/features/catalogos/`, `src/lib/catalogos/`, `src/features/nesting/`, `src/features/produccion/` (nueva), `src/features/portal-cliente/` (nueva) | Persona 4 |
| `src/app/(dashboard)/clientes/`, `src/app/(dashboard)/administracion/catalogos/`, `.../administracion/tarifas/`, `src/app/(dashboard)/taller/`, `.../pedidos/[id]/produccion/`, `src/app/lista/[token]/` | Persona 4 |

### 4.2 Archivos compartidos con reglas especiales

Solo dos archivos los tocan varias personas. En ambos, **cada quien edita únicamente sus propias líneas**:

1. `src/lib/navigation/menus.ts`: cada persona cambia `listo: false` a `listo: true` en sus pantallas y borra sus líneas `legado`. No cambies etiquetas, iconos ni roles de otra persona.
2. `src/lib/navigation/redirecciones.ts`: cada persona agrega sus líneas debajo de su comentario.

Antes de editar cualquiera de los dos, ejecuta `git pull` y haz que el cambio sea un commit aparte, solo con eso.

### 4.3 Ramas y cambios en Git

Nadie sube cambios sin revisar estas reglas.

- Una rama por persona y por tarea, creada desde `main` actualizada. Nombre sugerido: `persona-1/login`, `persona-2/lista-grupos`, `persona-3/disenos`, etc.
- Commits pequeños: uno por cosa (por ejemplo, "crear api de grupos", "pantalla de grupos"). Mensajes en español, que expliquen qué cambia.
- Antes de empezar cada día: `git pull origin main` y traer los cambios a tu rama.
- Antes de subir: pasar la lista de verificación (anexo D). **Nunca subas con errores de lint, de tipos o de build.**
- No subas contraseñas, tokens ni archivos `.env`.
- Para integrar a `main`: pull request y aprobación de otra persona. Si dos pull requests tocan lo mismo, el que llegó segundo resuelve el conflicto.
- Si necesitas cambiar un archivo de otra persona: escríbele, espera su respuesta, y si ella lo prefiere te lo hará o te dará permiso explícito para hacerlo en un commit aparte.
- No renombres ni muevas carpetas que no son tuyas.
- No uses `git push --force` en ramas compartidas.

### 4.4 Una regla de arquitectura que no se rompe

Una feature **no importa de otra feature**. Ejemplo: `features/comercial` no puede importar de `features/lista-prendas`. Lo que se comparte entre módulos va en `src/lib/`, `src/types/` o `src/components/ui/`. Esto ya se cumplía y debe seguir así. Para verificarlo, ejecuta:

```bash
grep -rn "@/features/" src --include=*.ts --include=*.tsx
```

Solo debe aparecer dentro de `src/app/` (las páginas sí importan features) y dentro de la propia feature.

Si dos módulos necesitan leer lo mismo del backend (por ejemplo la lista de diseños), cada uno tiene su propia función de lectura en su carpeta `api/`. Repetir una lectura de dos líneas es mejor que acoplar módulos.

### 4.5 Qué NO se debe construir

La guía del backend lo dice explícitamente. No construyas:

- Bandeja global "Mi trabajo", bandejas globales de solicitudes, métricas o paneles de indicadores globales. El backend no los ofrece.
- Filtro de pedidos por responsable (el backend no lo ofrece).
- Recuperación de contraseña, edición de perfil ni renovación automática del token (no existen en el backend).
- Un botón de "cerrar Comercial".
- Subida de la lista completa de un pedido por archivo (solo existe la carga masiva de personas por grupo).
- Tiempo real: las notificaciones se consultan, no llegan solas.

---

## 5. Preparar tu computadora

### 5.1 Programas

- Node.js 22 o superior (el repositorio usa 20 en integración continua; 22 funciona) y npm.
- Git.
- Acceso al repositorio del frontend y al del backend.

### 5.2 Frontend

```bash
cd SIPES-FRONTEND
npm install
```

Crea el archivo `.env.local` en la raíz del frontend (no se sube a Git):

```
SIPES_API_URL=http://localhost:3001
```

Comandos que usarás:

| Comando | Para qué |
| --- | --- |
| `npm run dev` | Servidor de desarrollo en `http://localhost:3000` |
| `npm run lint` | Revisa el estilo. Debe dar 0 errores. |
| `npm run typecheck` | Revisa los tipos. Debe dar 0 errores. |
| `npm run build` | Compila para producción. Debe terminar bien. |

### 5.3 Backend

El backend vive en otro repositorio (`SIPES/Backend`). Para levantarlo:

```bash
cd Backend
npm install --legacy-peer-deps
cp .env.example .env          # en PowerShell: Copy-Item .env.example .env
npx prisma generate
npm run start:dev
```

El archivo `.env` del backend necesita la conexión a la base de datos, el secreto del JWT y las claves de almacenamiento. **Esos valores no están en este documento ni en el repositorio.** Pídeselos a la Persona 1. Variables importantes para el frontend:

| Variable del backend | Valor para desarrollo |
| --- | --- |
| `PORT` | `3001` |
| `CORS_ORIGINS` | `http://localhost:3000` |
| `FRONTEND_URL` | `http://localhost:3000` (con eso, el enlace del cliente queda como `http://localhost:3000/lista/<token>`) |

Si no puedes levantar el backend, abre `http://localhost:3001/api/docs` en el backend de otra persona (Swagger) para ver las operaciones, y usa los ejemplos de `docs/api/openapi.json`. Pero para probar de verdad necesitas el backend corriendo.

### 5.4 Usuarios de prueba y flujo de prueba

El backend no tiene datos semilla. Hay un administrador inicial. Con ese administrador se crean los demás con `POST /api/auth/register` (o desde la pantalla de Usuarios cuando la Persona 1 la termine). Crea al menos un usuario por rol:

| Rol | Para probar |
| --- | --- |
| ADMINISTRADOR | Todo lo de administración |
| RECEPCIONISTA | Pedidos, lista, cotización, pagos |
| DISENO | Diseños y preparación |
| OPERARIO_PRODUCCION | Producción y nesting |
| DESPACHO | Entrega |

Los catálogos y las tarifas del negocio ya están cargados en la base de trabajo. Si la base fuera nueva, se cargan con `npm run catalogos:cargar` en el backend.

Flujo completo de punta a punta (úsalo para probar en equipo):

1. Recepción crea un cliente con un contacto y un pedido.
2. Recepción crea un grupo, agrega participantes y prendas.
3. Diseño crea un diseño, sube una versión con imagen, define colores y la propone; Recepción la aprueba.
4. Recepción cierra Diseño y Lista; pasa el pedido a `EN_REVISION`.
5. Recepción crea la proforma (manual o automática), la emite, la envía y la firma con un PDF; registra el adelanto.
6. Recepción pasa el pedido a `EN_DISENO`; Diseño crea la preparación, la envía; Recepción la aprueba; Diseño pasa el pedido a `COLA_PRODUCCION`.
7. El operario inicia la producción y luego la finaliza.
8. Recepción guarda los datos de entrega; se paga el saldo; Despacho entrega el pedido.

---

## 6. Cómo se escribe una pantalla en este proyecto

### 6.1 Estructura de una feature

```
src/features/<nombre>/
├── api/          funciones que llaman al backend (solo lectura y escritura HTTP)
├── actions/      acciones del servidor ("use server"): validan, llaman a api/, revalidan
├── components/   pantallas y modales (React)
├── types/        tipos propios que no vengan de la API (opcional)
└── utils/        funciones puras (opcional)
```

Las páginas viven en `src/app/(dashboard)/...` y son pequeñas: cargan datos y muestran un componente de la feature.

### 6.2 El camino de un dato

```
Página (servidor)  ->  api/ (apiGet)  ->  Backend
        |
        v
Componente (cliente)  ->  action (servidor)  ->  api/ (apiPost)  ->  Backend
```

El token de sesión solo se lee en el servidor. Un componente de cliente nunca llama al backend directamente.

### 6.3 Reglas de implementación

1. **Usa los tipos generados**, no escribas interfaces a mano para lo que viene del backend.
2. **Valida en el formulario antes de enviar**, con `zod` (ya está instalado). El backend valida también, pero la persona debe ver el error junto al campo.
3. **No envíes campos que el backend no declara.** El backend rechaza con 400 cualquier campo extra (`forbidNonWhitelisted`).
4. **Importes**: el backend los devuelve como texto con dos decimales (`"105.75"`). No uses `parseFloat` para sumar o comparar. Muestra el texto tal cual, o formatea sin convertirlo a número flotante. Al enviar un importe sí va como número.
5. **Fechas**: el backend responde en formato ISO en UTC. Una `fechaCompromiso` sin hora se toma como el final del día en Lima; `fechaPedido` sin hora, como el inicio del día en Lima. Formatea con `src/lib/format/date.ts`.
6. **Errores**: muestra el texto que devuelve el backend en los casos 400, 404 y 409 (están en español y son seguros). Para 401, 403, 429 y 503 el cliente HTTP ya pone un texto propio. Nunca muestres errores internos de base de datos.
7. **Después de escribir**, llama a `revalidatePath` de las rutas afectadas para que la pantalla se refresque.
8. **Archivos**: sube con `FormData` y respeta los límites del anexo B. Las descargas nunca son una ruta fija: el backend devuelve una URL firmada de vida corta (`{ url, expiraEnSegundos }`); pídela justo al hacer clic y ábrela.
9. **Estados terminales y bloques cerrados**: si una escritura responde 409 porque el bloque está cerrado, ofrece reabrirlo (con motivo) en vez de reintentar.
10. **Roles**: oculta lo que el rol no puede hacer, usando `puede(...)`. Pero nunca confíes solo en eso.
11. **Conflictos por carrera**: si dos personas escriben a la vez, el backend responde 409. Muestra el mensaje y refresca la pantalla.
12. **Estilos**: cada feature usa sus archivos `.module.css`. No edites `globals.css` ni `pedidos.module.css` (son de la Persona 1). Si necesitas un estilo nuevo, crea el tuyo.
13. **Idioma**: textos, nombres de funciones del dominio y comentarios en español, igual que el resto del proyecto.
14. **Comentarios**: solo donde el porqué no sea evidente. Explica la regla de negocio, no lo que hace la línea.

### 6.4 Cómo probar tu trabajo

No hay pruebas automáticas en el frontend. La prueba es manual con el backend corriendo:

1. Inicia sesión con el rol que corresponde.
2. Recorre el camino feliz de tu pantalla.
3. Prueba al menos un error de validación (campo vacío o inválido), un 409 (por ejemplo, editar con el bloque cerrado) y un 403 (entrar con un rol que no puede).
4. Prueba con un rol que no debe ver tu pantalla: el enlace no debe aparecer en el menú.
5. Recarga la página y comprueba que todo sigue bien.
6. Revisa la pantalla en ancho de móvil (la mayoría de los clientes usan el celular).
7. Ejecuta la lista de verificación del anexo D.


---

## 7. Persona 1 (principal, dueña o dueño de la base)

**Tu trabajo en una frase:** que la entrada al sistema, la gestión de usuarios y todo lo que cuelga directamente del pedido (listado, creación, resumen, datos, estados, entrega, historial, notificaciones) funcione con el backend nuevo.

Además, eres la persona responsable de los archivos compartidos (sección 4.1) y de revisar que lo que las demás suben cumpla las reglas.

### Avance de la Persona 1

| Tarea | Estado |
| --- | --- |
| 7.0 Base subida | Hecha |
| 7.1 Login y sesión | Hecha |
| 7.2 Usuarios | Hecha |
| 7.3 Pedidos: tipos, listado y nuevo pedido | Hecha |
| 7.4 Resumen, Datos, estados, cancelación | Hecha |
| 7.5 Documentos fuente | Hecha, en `/pedidos/[id]/datos` |
| 7.6 Entrega | Hecha |
| 7.7 Historial | Hecha. Los componentes viejos de bloques y acuses se eliminaron; el acuse vive solo en `features/historial` |
| 7.8 Notificaciones | Hecha |
| 7.9 Cierre | Hecho en código: sin `getPedidoCompleto`, sin líneas `legado` y sin importaciones entre features. Falta el recorrido por rol y las verificaciones que requieren el backend |

### Avance de las demás personas

| Persona | Estado |
| --- | --- |
| Persona 2 | Lista de prendas y Cotización y pagos hechas; código viejo eliminado. Faltan las pruebas con el backend |
| Persona 3 | Diseños y Preparación hechos; código viejo y `export-diseno` eliminados. Faltan las pruebas con el backend |
| Persona 4 | Clientes, catálogos, tarifas, nesting, producción y portal del cliente hechos; código viejo eliminado. Faltan las pruebas con el backend |

### 7.0 Antes de las tareas: subir la base

La base ya está hecha en el árbol de trabajo. Antes de que las demás empiecen:

1. Revisa los cambios con `git status` y `git diff`. Los archivos nuevos y modificados están listados en la sección 2.1.
2. Ejecuta `npm install`, `npm run lint`, `npm run typecheck` y `npm run build`. Los tres comandos deben pasar.
3. Súbelos en commits ordenados. Orden sugerido (un commit cada uno):
   1. `chore: actualizar Next a 16.4.3 y agregar openapi-typescript` (`package.json`, `package-lock.json`).
   2. `chore: fijar turbopack.root, límite de subida de archivos y redirecciones` (`next.config.ts`, `src/lib/navigation/redirecciones.ts`).
   3. `feat: contrato OpenAPI y tipos generados` (`docs/api/`, `src/types/api-generado.d.ts`, `src/types/api.ts`, `eslint.config.mjs`).
   4. `feat: roles, permisos, sesión y proxy de acceso` (`src/lib/auth/`, `src/proxy.ts`, `src/app/sesion/`, `src/features/auth/`).
   5. `refactor: cliente HTTP único y manejo de errores` (`src/lib/api/`).
   6. `feat: diez estados del pedido` (`src/types/pedido.ts`, `src/lib/pedidos/`, badge, stepper, etapasConfig, filtros y KPIs).
   7. `feat: menús por rol y barras laterales` (`src/lib/navigation/menus.ts`, `src/components/layout/`, `src/app/(dashboard)/layout.tsx`).
   8. `refactor: catálogos y bloques compartidos al contrato nuevo` (`src/lib/catalogos/`, `src/lib/bloques/`).
   9. `refactor: ajustar componentes existentes a roles y estados nuevos` (los demás archivos tocados).
   10. `docs: guía de migración del frontend para el equipo` (este archivo).
4. Avisa al equipo que `main` está listo.

Comprobaciones manuales de la base que ya se hicieron y puedes repetir: sin cookie, `/pedidos` redirige a `/login?volver=%2Fpedidos`; con cookie vencida redirige a `/sesion/expirada` y se borra la cookie; `?volver=//sitio-externo` se ignora.

### 7.1 Login y sesión (módulo `features/auth`)

**Qué hay hoy.** `LoginForm` ya envía correo y contraseña a `POST /api/auth/login` y ya valida con zod. La base ya guarda el token en una cookie que dura lo mismo que el token (24 horas) y ya controla el acceso con el proxy.

**Qué falta y por qué.**

| Qué | Por qué |
| --- | --- |
| Navegar con `useRouter().replace(...)` en vez de `window.location.assign` (aviso de lint en `LoginForm.tsx`) | Es la forma correcta de navegar dentro de Next. |
| Leer `?volver=` y llevar a esa ruta después de entrar; si no hay, ir a `/pedidos`. Solo aceptar rutas internas: empiezan con `/` y no con `//` | El proxy y `/sesion/expirada` guardan la ruta original para que la persona vuelva donde estaba. |
| Mostrar un aviso cuando `?expirada=1`: "Tu sesión expiró. Vuelve a iniciar sesión." | Es lo que ve alguien cuyo token venció o cuya cuenta fue desactivada. |
| Si ya hay sesión válida y alguien abre `/login`, redirigir a `/pedidos` | Evita ver el formulario estando adentro. Usa `getUserFromToken()` en la página. |
| Mensajes claros por código de error: 401 "Correo o contraseña incorrectos", 429 "Demasiados intentos, espera un minuto", sin conexión "No se pudo conectar con el servidor" | El backend permite 5 intentos de login por minuto por dirección IP. El mensaje del backend para 401 ya viene en español. |

**Endpoint.** `POST /api/auth/login` (público, sin token).

| Campo enviado | Tipo | Obligatorio |
| --- | --- | --- |
| `email` | texto | sí |
| `password` | texto | sí |

Respuesta 201: `accessToken` (el JWT) y `user` con `id`, `email`, `nombre`, `rol`. Errores: 400, 401, 429.

**Archivos.** `src/features/auth/components/LoginForm.tsx`, `src/app/(auth)/login/page.tsx`. No tocar: `auth.actions.ts` y `auth.api.ts` ya están adaptados (cookie con duración del token, mensajes de error).

**Cómo probar.** Entrar con un usuario válido; con contraseña mala; entrar a `/pedidos` sin sesión y comprobar que, después de iniciar sesión, vuelve a `/pedidos`; borrar la cookie a mano y recargar; hacer seis intentos seguidos y ver el aviso de espera.

**Hecho cuando.** Entrar, salir y volver a una ruta guardada funciona; no queda ningún aviso de lint en `LoginForm.tsx`.

### 7.2 Usuarios (módulo `features/usuarios`, pantalla de administración)

**Qué hay hoy.** Pantalla `/usuarios` con tabla, modales de crear, editar, detalle y cambiar contraseña. Ya usa los cinco roles porque la base cambió `roles.ts`. Pero:

- Todavía llama `DELETE /api/auth/:id`, que **ya no existe**: el backend no borra usuarios, los desactiva.
- Tiene código muerto sin usar en `UsuariosView.tsx` (los avisos de lint).
- Las contraseñas deben tener entre 10 y 72 caracteres.

**Qué hacer.**

1. Ruta nueva `/administracion/usuarios` (carpeta `src/app/(dashboard)/administracion/usuarios/page.tsx`). Mueve ahí la pantalla. Agrega en `redirecciones.ts`: `{ source: "/usuarios", destination: "/administracion/usuarios" }`. En `menus.ts` pon `listo: true` a la línea nueva y borra la línea `legado`.
2. Cambiar eliminar por activar y desactivar. Quita `deleteUsuario`, `actionEliminarUsuario` y el modal de eliminación. En su lugar, un interruptor activar/desactivar que llame a las rutas dedicadas.
3. Formulario de crear: correo, nombre, rol, contraseña (10 a 72 caracteres, con zod) y `activo` opcional.
4. Formulario de editar: solo nombre, rol y activo. El correo no se puede cambiar.
5. Mostrar los errores 409 tal cual: no puedes desactivarte a ti misma o a ti mismo; `sistema@sublitex.com` no se desactiva ni cambia de rol; siempre debe quedar al menos un administrador activo.
6. Limpiar los seis avisos de lint de `UsuariosView.tsx`.
7. Usar `GET /api/auth?rol=...` para el filtro por rol (solo administrador).

**Endpoints.**

| Método y ruta | Quién | Campos enviados |
| --- | --- | --- |
| `GET /api/auth` | Administrador | opcional `?rol=` |
| `GET /api/auth/{id}` | Administrador o el propio usuario | — |
| `GET /api/auth/me` | Cualquier usuario | — |
| `POST /api/auth/register` | Administrador | `email`*, `password`* (hasta 72), `nombre`*, `rol`*, `activo` |
| `PATCH /api/auth/{id}` | Administrador | `nombre`, `rol`, `activo` |
| `PATCH /api/auth/{id}/desactivar` | Administrador | — |
| `PATCH /api/auth/{id}/activar` | Administrador | — |
| `PATCH /api/auth/{id}/password` | El propio usuario o administrador | `currentPassword`*, `newPassword`* (10 a 72) |

(* = obligatorio.) Respuesta de usuario: `id`, `email`, `nombre`, `rol`, `activo`, `creadoEn`. Tipo: `Esquema<"UsuarioRespuesta">`.

**Duda abierta.** El contrato marca `currentPassword` como obligatorio también cuando un administrador cambia la clave de otra persona. Pruébalo con el backend. Si lo exige, el formulario debe pedirla; si no, anótalo en el anexo F y consúltalo con el equipo del backend.

**Archivos.** Todos los de `src/features/usuarios/` y `src/app/(dashboard)/usuarios/`.

**Hecho cuando.** Crear, editar, activar y desactivar funcionan con un administrador; un recepcionista no ve la opción en el menú; ya no hay llamadas a `DELETE /api/auth`.

### 7.3 Pedidos: tipos, listado y nuevo pedido (módulo `features/pedidos`)

**Qué hay hoy.** Listado en `/pedidos` con tabla, KPIs, filtro por estado y modal "Nuevo pedido". Todo escrito para el modelo anterior.

**Qué cambió en el backend (campos del pedido).**

| Antes | Ahora | Notas |
| --- | --- | --- |
| `vendedora` (`{id,nombre,email}`) | `responsableInterno` (`{id,nombre,email}`) | Es un usuario con rol RECEPCIONISTA. |
| `cliente.nombre`, `cliente.telefono`, `ciudad`, `representante`, `dni`, `ruc` | `cliente.id`, `cliente.tipo`, `cliente.nombreFacturacion`, `cliente.numeroDocumento` | El contacto va aparte. |
| (no existía) | `contactoCliente` (`{id,nombreCompleto,telefono,email}` o nulo) | Contacto del mismo cliente que coordina el pedido. |
| (no existía) | `codigoLegado`, `nombreProyecto`, `deporte`, `vendedorExterno` | Textos opcionales. `codigoLegado` es único (repetido da 409). `nombreProyecto` es el nombre que se muestra en listados, ficha y etiqueta. |
| (no existía) | `disenador`, `coDisenador` (`{id,nombre}` o nulo) | Se envían como `disenadorId` y `coDisenadorId`. Deben ser usuarios DISENO activos. El de apoyo exige principal y distinto. |
| `totalPrendas`, `tiempoDias`, `colores`, `grupos` en el pedido | No vienen en el pedido | Colores y grupos se leen por sus propias rutas. No inventes totales: no hay total de prendas en el listado. |
| (no existía) | `numeroGuia`, `claveEntregadaEn` | Los escribe Entrega (tarea 7.6). |
| (no existía) | `creadoPor`, `creadoEn`, `canceladoEn`, `motivoCancelacion`, `entregadoEn`, `bloques[]` | Solo en el detalle. |

**Qué hacer.**

1. **Tipos (ya hecho).** `PedidoResumen` y `PedidoDetalle` (en `features/pedidos/types/pedido.ts`) ya son los tipos generados `PedidoRespuesta` y `PedidoDetalleRespuesta`, y `getPedidos` y `getPedido` los devuelven. Como las pantallas viejas todavía leen `grupos` y `colores` del pedido (que el backend ya no manda dentro del pedido), existe un puente temporal: `getPedidoCompleto(id)` en `pedidos.api.ts` devuelve el pedido más `grupos` y `colores` leídos por sus propias rutas (tipo `PedidoCompleto`). Las páginas viejas de Lista, Diseño y Cotización usan ese puente. Cada persona deja de usarlo cuando migra su pantalla, y la Persona 1 lo elimina al final. En `NuevoPedidoHeaderAction`, `ModalNuevoPedido`, `ModalEditarPedido` y `PedidoIdentificacion` la antigua "vendedora" pasó a `responsables` y `responsableInternoId`. Falta, de esta tarea, todo lo de los puntos 2 a 7.
2. **Listado.** Columnas: código, nombre del proyecto (o "—"), cliente (`nombreFacturacion`), deporte, diseñador, responsable, estado, fecha del pedido, fecha de compromiso. Filtros nuevos: `deporte`, `disenadorId` y búsqueda `q` (busca por código del pedido, código legado, nombre del proyecto o nombre del cliente). `GET /api/pedidos` acepta: `estado`, `clienteId`, `q`, `deporte`, `disenadorId`.
3. **KPIs.** Quita "Prendas" (no hay total en el listado). Deja conteos por estado calculados de la lista cargada, sin llamar a más rutas. Verifica que `PedidosKpis` no cuente por estados viejos.
4. **Nuevo pedido (`ModalNuevoPedido`).** Envía a `POST /api/pedidos`:

| Campo | Obligatorio | Regla |
| --- | --- | --- |
| `clienteId` | sí | Cliente activo. Un cliente inactivo da 400. |
| `contactoClienteId` | no | Debe ser un contacto del mismo cliente (los contactos vienen en `GET /api/clientes/{id}`). |
| `responsableInternoId` | no | Un RECEPCIONISTA activo. Si quien crea es recepcionista, el sistema pone a esa persona por defecto. |
| `fechaCompromiso` | no | Posterior a la fecha del pedido. Sin hora = final del día en Lima. |
| `observaciones` | no | |
| `fechaPedido` | no | **Solo el ADMINISTRADOR puede enviarla.** No puede ser futura. A los demás roles no muestres el campo. |
| `codigoLegado` | no | Único. |
| `nombreProyecto` | no | |
| `deporte` | no | Texto libre. Ofrece una lista: fútbol, vóley, básquetbol, futsal, atletismo, otro. |
| `vendedorExterno` | no | Texto libre. |
| `disenadorId` | no | Usuario DISENO activo. |
| `coDisenadorId` | no | Exige `disenadorId` y debe ser distinto. |

   Respuesta 201: el pedido con su código (`SUB-000842`) y sus tres bloques creados.

5. **Selectores de personas.** `GET /api/auth` solo lo puede llamar un administrador. Entonces: si quien crea es administrador, muestra selectores de responsable (`?rol=RECEPCIONISTA`) y de diseñadores (`?rol=DISENO`). Si es recepcionista, **no muestres el selector de diseñadores** y deja el responsable en automático (ella misma). Esto está en las preguntas abiertas (anexo F): el backend podría ofrecer un listado reducido.
6. **Errores.** 400 con arreglo de textos (uno por campo): muéstralos junto al campo correspondiente.
7. **Limpiar.** Borra `actionCrearCliente` de `pedidos.actions.ts` (crea clientes con campos viejos; clientes es de la Persona 4). Quita `vendedoraId` de todas las llamadas.

**Archivos.** `src/features/pedidos/api/pedidos.api.ts` (solo las funciones de pedido), `types/pedido.ts`, `components/PedidosTable.tsx`, `PedidosFiltros.tsx`, `PedidosKpis.tsx`, `NuevoPedidoHeaderAction.tsx`, `ModalNuevoPedido.tsx`, `actions/pedidos.actions.ts`, `src/app/(dashboard)/pedidos/page.tsx`.

**No toques.** En `pedidos.api.ts` hay funciones de Lista (`getParticipantesGrupo`, `getGrupo`, `actualizarGrupo`, `actualizarPoliticaGrupo`, `calcularResumenProduccion`): son de la Persona 2, que las reemplaza y las borra. Déjalas hasta que ella avise.

**Hecho cuando.** Se puede crear un pedido con todos los campos nuevos y ver el listado con filtros; un recepcionista y un administrador ven formularios distintos; no quedan referencias a `vendedora`.

### 7.4 Pedidos: Resumen, Datos, estados y cancelación

**Qué hay hoy.** `/pedidos/[id]` muestra "Datos del pedido" con todo mezclado (grupos, colores, envío, bitácora, vista previa). `/pedidos/[id]/estado` muestra el avance. El plan nuevo separa: **Resumen** en `/pedidos/[id]` y **Datos** en `/pedidos/[id]/datos`.

**Qué hacer.**

1. **`layout.tsx` del pedido** (`src/app/(dashboard)/pedidos/[id]/layout.tsx`). Revisa que cargue `getPedido` y muestre `PedidoTopbar` con código, `nombreProyecto`, `cliente.nombreFacturacion` y el estado. Si el pedido no existe, 404.
2. **Resumen (`/pedidos/[id]/page.tsx`).** Reescribe la página. Contenido:
   - Encabezado: código, nombre del proyecto, cliente, estado (`EstadoPedidoBadge`), fechas.
   - `PedidoStepper` con los diez estados y `PedidoGuiaEtapa` (ya reescritos).
   - Tres tarjetas de bloques (Diseño, Lista, Comercial): estado, `cerradoEn`, `canalCierre`, y con `GET /api/pedidos/{id}/bloques` las últimas versiones y acuses.
   - Alerta de versiones pendientes de acuse (ver 7.7).
   - Para roles ADMINISTRADOR y RECEPCIONISTA: resumen comercial (`GET /api/pedidos/{id}/comercial`): proforma activa, `pagado`, `saldo`, `adelantoCompleto`, `comercialCerrado`. Ocúltalo a los demás roles (darían 403).
   - Atajos a las etapas.
3. **Datos (`/pedidos/[id]/datos/page.tsx`).** Ficha editable con `PedidoIdentificacion` y `ModalEditarPedido`: contacto, responsable, fecha de compromiso, observaciones, código legado, nombre del proyecto, deporte, vendedor externo, diseñador y co-diseñador (en `PATCH`, `null` retira al diseñador o co-diseñador). Debajo, los documentos fuente (7.5). Si el pedido es terminal (`esEstadoTerminal`), todo en solo lectura. Muestra `motivoCancelacion` si está cancelado.
4. **Retirar de la pantalla lo que ya no es de esta página.** Esas piezas las migran sus dueños; tú solo las dejas de mostrar aquí: grupos (Persona 2), colores y vista previa (Persona 3), envío (7.6), bitácora (se elimina).
5. **Cambiar de estado.** `actionActualizarEstadoPedido` ya envía solo `{ estado }` y usa `POST .../cancelar` para cancelar. Haz que `PedidoGuiaEtapa` muestre el botón de avanzar solo si `puedeCambiarEstadoA(rol, destino)` es verdadero (el rol hay que pasarlo desde la página con `getUserFromToken()`). Los errores 409 se muestran tal cual: el backend explica qué falta (por ejemplo, "falta proforma firmada").
6. **Cancelar.** Botón visible solo si `puede(rol, "pedido.cancelar")` y `sePuedeCancelar(estado)`. Modal con motivo obligatorio de al menos 5 caracteres (`POST /api/pedidos/{id}/cancelar`, cuerpo `{ motivo }`).
7. **`PedidoEstadoActions.tsx`** no se usa. Su botón de cancelar con el texto fijo "Cancelado desde ficha técnica" es un atajo viejo. Elimínalo o fusiónalo con el modal de cancelar nuevo.
8. **Eliminar el flujo viejo:** la ruta `/pedidos/[id]/estado` (su contenido pasa al Resumen). Agrega la redirección `/pedidos/:id/estado` a `/pedidos/:id`. En `menus.ts` borra las líneas `legado` de "Estado del pedido" y "Datos del pedido" cuando existan Resumen y Datos.

**Endpoints.**

| Método y ruta | Quién | Campos enviados |
| --- | --- | --- |
| `GET /api/pedidos/{id}` | Todos | — |
| `PATCH /api/pedidos/{id}` | Administrador, Recepción | `contactoClienteId`, `responsableInternoId`, `fechaCompromiso`, `observaciones`, `codigoLegado`, `nombreProyecto`, `deporte`, `vendedorExterno`, `disenadorId` (o nulo), `coDisenadorId` (o nulo). Todos opcionales. |
| `PATCH /api/pedidos/{id}/estado` | Según el destino (ver sección 1.4) | `estado` y nada más |
| `POST /api/pedidos/{id}/cancelar` | Administrador, Recepción | `motivo`* (mínimo 5 caracteres) |
| `GET /api/pedidos/{id}/bloques` | Todos | — |
| `GET /api/pedidos/{id}/comercial` | Administrador, Recepción | — |

**Reglas de interfaz.** Pedido terminal: ninguna edición (ni ficha, ni guía, ni clave, ni pagos, ni proformas). En `EN_PRODUCCION` o después, Lista y Diseño no admiten cambios. Un 409 por bloque cerrado debe ofrecer reabrir.

**Archivos.** `src/app/(dashboard)/pedidos/[id]/layout.tsx`, `page.tsx`, `datos/page.tsx`, `src/features/pedidos/components/{PedidoTopbar,PedidoStepper,PedidoGuiaEtapa,PedidoIdentificacion,ModalEditarPedido,PedidoHeader}.tsx`, `src/features/pedidos/utils/etapasConfig.ts`.

**Hecho cuando.** Un pedido recorre de `BORRADOR` a `COLA_PRODUCCION` con los botones correctos según el rol; cancelar funciona con motivo; no quedan consultas a rutas que no existen en `/pedidos/[id]`.

### 7.5 Documentos fuente (dentro de Datos)

Los documentos fuente son los archivos que el cliente entrega como base para armar la lista (una hoja de Excel, un PDF, una foto).

| Método y ruta | Quién | Notas |
| --- | --- | --- |
| `POST /api/pedidos/{pedidoId}/documentos-fuente` | Administrador, Recepción | Multipart, campo `archivo`. PDF, XLSX, XLS, CSV, PNG, JPG, JPEG, WEBP. Máximo 20 MB. |
| `GET /api/pedidos/{pedidoId}/documentos-fuente` | Todos | Lista: `id`, `tipo` (PDF, EXCEL, IMAGEN, OTRO), `nombreOriginal`, `mimeType`, `nota`, `guardadoPorNombre`, `guardadoEn`. |
| `GET /api/pedidos/{pedidoId}/documentos-fuente/{id}/descarga` | Todos | Devuelve `{ url, expiraEnSegundos }`. Abre la URL en una pestaña nueva al hacer clic. |

Reglas: se conserva el historial (no se reemplaza un documento, se sube otro). El backend valida extensión, tipo y firma real del archivo; uno ajeno da 400. Sin almacenamiento configurado responde 503: muestra "Los archivos no están disponibles por el momento". Si `nota` se puede enviar junto con el archivo, no está documentado: pruébalo y anótalo en el anexo F.

Crea `features/pedidos/components/DocumentosFuente.tsx` y sus acciones. Muestra un mensaje claro cuando el tamaño supera 20 MB, antes de enviar.

### 7.6 Entrega (módulo nuevo `features/entrega`, ruta `/pedidos/[id]/entrega`)

**Qué hay hoy.** `PedidoEnvio`, `ModalEnvioForm` y `EtiquetaDespacho` usan el modelo viejo de "datos de envío" (`/api/comercial/pedidos/:id/envio`, que ya no existe).

**Qué hacer.** Crear la feature `entrega` con pantalla en `/pedidos/[id]/entrega`. Mueve y reescribe de `features/pedidos` los archivos `PedidoEnvio.tsx`, `ModalEnvioForm.tsx`, `EtiquetaDespacho.tsx`, `actions/envio.actions.ts`. Visible para Administración, Recepción y Despacho. Pasa `listo: true` en el menú.

**Endpoints.**

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `GET /api/pedidos/{pedidoId}/entrega` | Administración, Recepción, Despacho | Respuesta: `id`, `pedidoId`, `modalidad`, `nombreCompleto`, `dni`, `celular`, `ciudad`, `agencia`, `direccion`, `referencia`, `correo`, `codigoRecojo`, `numeroGuia`, `claveEntregadaEn`. Si aún no hay datos, el backend puede responder con error 404: muestra el formulario vacío. |
| `PUT /api/pedidos/{pedidoId}/entrega` | Administración, Recepción | `modalidad`* (`RECOJO_EN_LOCAL`, `ENVIO_LOCAL`, `ENVIO_PROVINCIA`), `nombreCompleto`, `dni`, `celular`, `ciudad`, `agencia`, `direccion` (hasta 300), `referencia`, `codigoRecojo` (hasta 60), `correo` |
| `PATCH /api/pedidos/{pedidoId}/entrega/guia` | Administración, Recepción, Despacho | `numeroGuia`* (hasta 80). Solo en envíos. |
| `POST /api/pedidos/{pedidoId}/entrega/clave-entregada` | Administración, Recepción, Despacho | Sin cuerpo |
| `POST /api/pedidos/{id}/entregar` | **Solo Despacho** | Marca `ENTREGADO`; exige Comercial cerrado y datos de entrega. Para recojo en local recibe `{ dniVerificado }` y lo compara con la persona autorizada vigente. |

**Reglas del formulario.**

- En envíos (`ENVIO_LOCAL` y `ENVIO_PROVINCIA`) son obligatorios `nombreCompleto`, `dni`, `celular`, `ciudad`, `agencia` y `referencia`. `correo` y `direccion` son opcionales (el correo dejó de ser obligatorio).
- En `RECOJO_EN_LOCAL` **no se admite** `correo`, `direccion` ni los campos de despacho: no los envíes.
- `codigoRecojo` es opcional en cualquier modalidad.
- La guía (`numeroGuia`) se guarda en el pedido y solo aplica a envíos.
- "Clave entregada": exige `codigoRecojo`, proforma firmada y pagos que cubran el subtotal. Si falta saldo, responde 409 e indica el monto pendiente: muéstralo. `claveEntregadaEn` nulo significa "clave retenida".
- Los datos de entrega pueden actualizarse después del cierre comercial; al modificar un registro existente se exige un motivo que queda en auditoría. Los pedidos entregados o cancelados no admiten cambios.
- Para recojo en local se registra una persona autorizada con nombre y DNI; el celular es opcional. Despacho verifica el DNI antes de confirmar la entrega.
- Despacho solo ve la pantalla en lectura más los botones de guía, clave y entregar.
- El DNI tiene 8 dígitos.

**Etiqueta de despacho.** Adapta `EtiquetaDespacho.tsx` a los campos nuevos: código y proyecto del pedido, nombre del destinatario, DNI, celular, ciudad, agencia, dirección, referencia, guía y código de recojo. Debe imprimirse bien (hoja A4 o etiqueta).

**Hecho cuando.** Se guarda cada modalidad; los campos que no corresponden no se envían; clave y guía funcionan; Despacho entrega el pedido y el estado pasa a `ENTREGADO`.

### 7.7 Historial (módulo nuevo `features/historial`, ruta `/pedidos/[id]/historial`)

**Qué hay hoy.** Hay `BloqueCard`, `ModalReabrirBloque`, `AlertaReaperturaTaller`, `BitacoraCambios`, `DrawerAuditoriaPedido`, `BarraAuditoriaPedido` con contratos viejos (por ejemplo, bloques con solo `ABIERTO` y `CERRADO`, y acuses con rutas viejas).

**Qué hacer.** Crear la feature `historial` con una pantalla de pestañas:

1. **Bloques y versiones** (`GET /api/pedidos/{id}/bloques`): estado de cada bloque (`ABIERTO`, `EN_REVISION`, `CERRADO`), quién y cuándo lo cerró (`cerradoPor` puede ser nulo si cerró el cliente o el sistema, mira `canalCierre`), si fue reabierto (`reabiertoEn`, `motivoReapertura`) y las cinco versiones más recientes con sus acuses (`area` y `acusadoEn`).
2. **Comparar versiones** (`GET /api/pedidos/{id}/bloques/{tipo}/comparar?desde=&hasta=`): ambos números son obligatorios. Respuesta: `agregados`, `eliminados` y `modificados[]` con `ruta`, `antes`, `despues`. Muestra las diferencias legibles.
3. **Acuses de recibo.** `GET /api/pedidos/{id}/bloques/versiones-pendientes-acuse` devuelve `totalPendientes`, `alertaTallerActiva` (verdadero si el pedido ya tiene partes en nesting) y `versiones[]` con `areasPendientes`. `PATCH /api/pedidos/{id}/bloques/versiones/{versionId}/acusar` con cuerpo `{ area }`: **obligatorio si es administrador**; Diseño y Producción acusan en su propia área (el backend las toma del rol; no envíes el área). `AlertaReaperturaTaller` pasa a esta feature y a usar el rol nuevo `OPERARIO_PRODUCCION`.
4. **Solicitudes de cambio.**

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `GET /api/pedidos/{pedidoId}/solicitudes-cambio` | Todos | filtro `?estado=ABIERTA` o `ATENDIDA` |
| `POST /api/pedidos/{pedidoId}/solicitudes-cambio` | Administración, Recepción | `descripcion`*, `solicitanteNombre`*, `prendaId` (opcional) |
| `POST /api/solicitudes-cambio/{id}/atender` | Todos | Sin cuerpo. No se puede deshacer ni borrar. |

   No existe un listado global de solicitudes: no lo construyas.

5. **Registro de cambios del pedido** (`GET /api/registros-cambio?pedidoId=`). Reutiliza lo existente de auditoría (`BarraAuditoriaPedido`, `DrawerAuditoriaPedido`) adaptado a los campos nuevos.

6. **Cerrar y reabrir Lista y Diseño** viven en las pantallas de Lista (Persona 2) y Diseños (Persona 3) usando `actionCerrarBloque` y `actionReabrirBloque` de `src/lib/bloques/actions.ts`. Tú no los repites aquí; en Historial solo se muestran los resultados.

**Registro de cambios global.** Mueve `/auditoria` a `/registro-cambios`. Respuesta de `GET /api/registros-cambio`: `id`, `pedidoId`, `entidad`, `entidadId`, `campo`, `valorAnterior`, `valorNuevo`, `motivo`, `origen` (`USUARIO`, `CLIENTE_ENLACE`, `SISTEMA`), `autorNombre`, `creadoEn`. Filtros: `pedidoId`, `entidad`, `entidadId`, `autorUsuarioId`, `campo`, `origen`, `limit` (1 a 1000). Redirección `/auditoria` a `/registro-cambios`. Los registros son solo lectura. Visible en el menú solo para Administración.

**Eliminar.** `BitacoraCambios`, `ModalRegistrarBitacora`, `bitacora.api.ts`, `bitacora.actions.ts` (el backend ya no tiene bitácora). `BloqueCard` y `ModalReabrirBloque` se reescriben o se eliminan según lo que necesites.

**Hecho cuando.** Se ve el historial de un pedido con una reapertura, se comparan dos versiones y se acusa recibo con el rol correcto.

### 7.8 Notificaciones (módulo nuevo `features/notificaciones`, ruta `/notificaciones`)

| Método y ruta | Quién | Notas |
| --- | --- | --- |
| `GET /api/notificaciones` | Todos | `?noLeidas=true` filtra las no leídas. Cada una trae `id`, `pedidoId`, `tipo`, `entidad`, `entidadId`, `mensaje`, `creadaEn`, `leidaEn`, `pedido`. |
| `PATCH /api/notificaciones/{id}/leida` | Todos | Marca una propia. |
| `PATCH /api/notificaciones/leidas` | Todos | Marca todas. Responde `{ marcadas }`. |

Tipos de notificación: `PREPARACION_PARA_REVISION`, `PREPARACION_OBSERVADA`, `BLOQUE_REABIERTO`, `ENLACE_EXPIRADO`, `PEDIDO_CANCELADO`. Cada una lleva al pedido correspondiente. No hay tiempo real: se consultan al abrir la pantalla. El aviso `ENLACE_EXPIRADO` se genera cuando se consultan las notificaciones como recepcionista (no hay temporizador). Opcional: contador de no leídas en el menú (el sidebar es tuyo).

### 7.9 Cierre del trabajo de la Persona 1

1. Limpia los avisos de lint que queden en tus archivos.
2. Cuando cada persona confirme que su módulo funciona, elimina de `features/pedidos` lo que quedó sin uso y de `menus.ts` las líneas `legado`.
3. Actualiza la documentación de OpenSpec si lo requiere el cambio (`openspec/specs/`).
4. Recorre el flujo completo de punta a punta (sección 5.4) con un usuario de cada rol.
5. Cierra los pendientes 5.4 y 7.2 del cambio `eliminate-cross-feature-imports` y archívalo.


---

## 8. Persona 2 (principal)

**Tu trabajo en una frase:** la pantalla donde se arma la lista de prendas de un pedido (grupos, participantes, prendas, excepciones, personalizaciones, enlace del cliente) y la pantalla de cotización y pagos (proformas y pagos).

Tienes dos módulos grandes. El orden recomendado es: primero Lista (8.1 a 8.7), después Cotización y pagos (8.8 a 8.12), porque cotizar exige una Lista cerrada.

### 8.0 Qué hay hoy y qué se hace con ello

Hoy la lista está repartida en dos pantallas, `/pedidos/[id]/participantes` y `/pedidos/[id]/prendas`, y hay una pantalla `/pedidos/[id]/proforma` basada en "confirmaciones". Todo eso usa rutas y campos del backend anterior.

El plan nuevo es:

- Una sola pantalla `/pedidos/[id]/lista` con pestañas controladas por la dirección: `?vista=participantes`, `?vista=prendas` y `?grupo=<id>`. Estos parámetros son estado de navegación, no seguridad.
- Una pantalla `/pedidos/[id]/comercial` (cotización y pagos) y una de detalle `/pedidos/[id]/comercial/proformas/[proformaId]`.

Crea dos features nuevas: `src/features/lista-prendas/` y `src/features/comercial/`. Mueve a ellas lo reutilizable y borra lo viejo (listado en 8.13).

Agrega las redirecciones en `redirecciones.ts`:

```
{ source: "/pedidos/:id/participantes", destination: "/pedidos/:id/lista?vista=participantes" },
{ source: "/pedidos/:id/prendas",       destination: "/pedidos/:id/lista?vista=prendas" },
{ source: "/pedidos/:id/proforma",      destination: "/pedidos/:id/comercial" },
```

y en `menus.ts` pon `listo: true` en "Lista de prendas" y "Cotización y pagos" y borra las líneas `legado` de Participantes, Prendas y Proforma.

### 8.1 Grupos

Un grupo agrupa participantes que reciben el mismo producto. El tipo de producto de un grupo **no se puede cambiar** después de crearlo.

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `POST /api/pedidos/{pedidoId}/grupos` | Administración, Recepción | `nombre`*, `tipoProductoId`*, `cantidadContratada`* (mínimo 1), `politicaNumeracion` (`LIBRE` o `UNICA`), `observaciones`, `justificacionDiferenciaCantidad` |
| `GET /api/pedidos/{pedidoId}/grupos` | Todos | — |
| `GET /api/grupos/{id}` | Todos | — |
| `PATCH /api/grupos/{id}` | Administración, Recepción | `nombre`, `cantidadContratada`, `politicaNumeracion`, `observaciones`, `justificacionDiferenciaCantidad` (no admite `tipoProductoId`) |
| `DELETE /api/grupos/{id}` | Administración, Recepción | — |

Atención: el backend usa **PATCH** para editar un grupo; el frontend viejo usaba PUT. La política de numeración ya no tiene ruta aparte (`/politica` no existe): va dentro del `PATCH` del grupo.

Respuesta de grupo (`GrupoRespuesta`): `id`, `pedidoId`, `nombre`, `tipoProductoId`, `tipoProducto` (`id`, `codigo`, `nombre`, `activo`, `cantidadCamisetas`, `cantidadShorts`, `cantidadParesMedias`, `cantidadFaldas`), `cantidadContratada`, `politicaNumeracion`, `observaciones`, `justificacionDiferenciaCantidad`, `conteo` (`participantes`, `prendas`) y `participantes[]` con sus prendas.

Reglas de interfaz:

- Política `LIBRE`: se permiten números repetidos. `UNICA`: el backend rechaza números repetidos (sin importar mayúsculas ni espacios) con 409; muestra el mensaje y no dejes pasar el duplicado.
- La cantidad real de prendas del grupo debe coincidir con la contratada o tener justificación (`justificacionDiferenciaCantidad`). Si no, el cierre de Lista se bloquea (8.6).
- El tipo de producto sale de `getTiposProducto()` de `src/lib/catalogos/api.ts` (solo activos).
- Si Lista está cerrada o el pedido está en `EN_PRODUCCION` o después, el backend responde 409 a cualquier escritura: ofrece reabrir en lugar de reintentar.

### 8.2 Participantes

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `POST /api/grupos/{grupoId}/participantes` | Administración, Recepción | `nombrePersona`* |
| `GET /api/grupos/{grupoId}/participantes` | Todos | — (devuelve participantes con sus prendas) |
| `GET /api/participantes/{id}` | Todos | — |
| `PATCH /api/participantes/{id}` | Administración, Recepción | `nombrePersona`* |
| `DELETE /api/participantes/{id}` | Administración, Recepción | Solo mientras Lista esté abierta. Borra también sus prendas. |

Ya **no existen** los estados `PENDIENTE`, `REGISTRADO` ni `CONFIRMADO` de un participante, ni `actionConfirmarManual`. Una persona con talla, nombre o número pendiente se registra igual, pero mantiene la Lista abierta (lo avisa el diagnóstico, 8.6).

### 8.3 Prendas

Una prenda es una pieza de un participante.

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `POST /api/prendas` | Administración, Recepción | `participanteId`*, `grupoId`*, `tallaId`, `tallaShortId`, `numero`, `genero`, `tipoPrenda`, `disenoId`, `nombreEnPrenda`, `esArquero`, `observaciones` (hasta 500) |
| `GET /api/prendas/{id}` | Todos | — |
| `PATCH /api/prendas/{id}` | Administración, Recepción | `tallaId`, `tallaShortId`, `numero`, `genero`, `nombreEnPrenda`, `disenoId`, `tipoPrenda`, `esArquero`, `observaciones` |
| `DELETE /api/prendas/{id}` | Administración, Recepción | — |
| `GET /api/prendas/{id}/valores-efectivos` | Todos | Los valores finales de cada atributo de la prenda y su `fuente` (`DISENO` o `EXCEPCION`) |

Valores permitidos:

| Campo | Valores |
| --- | --- |
| `genero` | `HOMBRE`, `MUJER`, `NINO`, `NINA`, `SIN_ESPECIFICAR` |
| `tipoPrenda` | `VENTA`, `OBSEQUIO`, `MUESTRA` |

Cambios respecto del frontend viejo:

- Desaparece `colorId` (el color ahora lo define el diseño).
- Aparece `disenoId`: cada prenda se asocia a un diseño del pedido. Las opciones salen de `GET /api/pedidos/{pedidoId}/disenos` (lo implementa la Persona 3; tú solo necesitas leerlo, así que crea tu propia función de lectura dentro de `lista-prendas/api`).
- Aparece `observaciones` (medidas especiales o aclaraciones). Va en cada fila del formulario y de la carga masiva. Forma parte de la foto de cierre de Lista.
- Las tallas dependen del tipo de producto del grupo: `getTallas(tipoProductoId)`. La talla del short (`tallaShortId`) aplica solo a productos que llevan short.
- La respuesta trae los códigos legibles: `tallaCodigo`, `tallaEtiqueta`, `tallaShortCodigo`, `disenoNombre`, `disenoTipoJugador` (`JUGADOR` o `ARQUERO`), más `excepciones[]` y `personalizaciones[]`.

Una prenda está **completa** cuando tiene nombre, número, talla y diseño. Hasta entonces la Lista no se puede cerrar.

### 8.4 Carga masiva

`POST /api/grupos/{grupoId}/prendas/carga-masiva` (Administración, Recepción).

Cuerpo: `{ filas: [ ... ] }`. Cada fila:

| Campo | Obligatorio | Notas |
| --- | --- | --- |
| `nombre` | sí | Nombre de la persona |
| `apodo` | no | Nombre en la prenda |
| `talla` | no | Código de talla (por ejemplo `M`), no el identificador |
| `tallaShort` | no | Código de talla del short |
| `numero` | no | |
| `genero` | no | Ver valores arriba |
| `tipoPrenda` | no | Ver valores arriba |
| `disenoId` | no | Identificador del diseño |
| `esArquero` | no | |
| `observaciones` | no | Hasta 500 caracteres |

Respuesta: `grupoId` y `creados[]` con `participanteId` y `prendaId`.

**La carga es atómica:** si una sola fila falla (talla inválida, número repetido en un grupo `UNICA`, fila repetida), no se guarda ninguna y el backend explica cuál. Muestra el mensaje completo.

Equivalencias del Excel de ventas (para que la persona no tenga que traducir):

| Texto en el Excel | Valor de la API |
| --- | --- |
| VARÓN | `HOMBRE` |
| DAMA | `MUJER` |
| NIÑO | `NINO` |
| NIÑA | `NINA` |
| POR CONFIRMAR | `SIN_ESPECIFICAR` |
| CAMISETA OBSEQUIO | `tipoPrenda: OBSEQUIO` |
| CAMISETA MUESTRA | `tipoPrenda: MUESTRA` |
| CAMISETA ARQUERO, CONJUNTO ARQUERO | `esArquero: true` |

`ModalCargaMasiva.tsx` ya lee archivos Excel (usa la librería `xlsx`). Revísalo y ajústalo a estos campos. Antes de enviar, valida en pantalla las columnas, muestra una vista previa y avisa cuántas filas se van a cargar.

### 8.5 Excepciones y personalizaciones

**Excepción de prenda.** Normalmente los atributos de una prenda (tela, cuello, manga, corte, medias...) vienen de la configuración del diseño. Una excepción cambia un atributo para una prenda en particular (por ejemplo, una persona que pidió otro tipo de media).

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `POST /api/excepciones-prenda` | Administración, Recepción | `prendaId`*, `atributoId`*, `valorAtributoId`*, `motivo` |
| `PATCH /api/excepciones-prenda/{id}` | Administración, Recepción | `valorAtributoId`, `motivo` |
| `DELETE /api/excepciones-prenda/{id}` | Administración, Recepción | — |
| `GET /api/pedidos/{pedidoId}/excepciones/resumen` | Todos | Lista de todas las excepciones del pedido |

Los atributos y sus valores salen de `getAtributos()` (`src/lib/catalogos/api.ts`).

**Personalización.** Texto en una ubicación de la prenda (por ejemplo, el nombre en la espalda).

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `POST /api/personalizaciones` | Administración, Recepción | `prendaId`*, `ubicacionId`*, `contenido`* |
| `PATCH /api/personalizaciones/{id}` | Administración, Recepción | `ubicacionId`, `contenido` |
| `DELETE /api/personalizaciones/{id}` | Administración, Recepción | — |
| `POST /api/grupos/{grupoId}/personalizaciones` | Administración, Recepción | **Personalización masiva:** `ubicacionId`*, `contenido`*, `disenoId` (solo prendas de ese diseño), `reemplazar` (verdadero actualiza las que ya tenían esa ubicación; falso las omite) |

La masiva responde `grupoId`, `ubicacionId`, `creadas`, `actualizadas` y `omitidas`. Muestra los tres números a la persona.

Solo ofrece ubicaciones compatibles con el producto del grupo: cada ubicación trae `tiposProductoIds` (`getUbicaciones()` ya lo devuelve).

### 8.6 Diagnóstico y cierre de Lista

Para cerrar la Lista se deben cumplir las reglas. Antes de ofrecer el botón, pide el diagnóstico:

`GET /api/pedidos/{pedidoId}/diagnostico-cierre-lista` (Administración, Recepción). Respuesta: `pedidoId`, `pedidoCodigo`, `aptoParaCierre`, `alertasBloqueantes[]` con `codigo`, `grupoId`, y a veces `participanteId` y `prendaId`.

| `codigo` | Qué decirle a la persona |
| --- | --- |
| `SIN_GRUPOS` | El pedido todavía no tiene grupos. |
| `CANTIDAD_SIN_JUSTIFICAR` | La cantidad de prendas del grupo no coincide con la contratada y falta justificar la diferencia. |
| `PARTICIPANTE_SIN_PRENDAS` | Hay un participante sin ninguna prenda. |
| `PRENDA_INCOMPLETA` | Una prenda no tiene nombre, número, talla o diseño. |

Muestra cada alerta con un enlace al grupo, participante o prenda afectado.

**Cerrar:** botón "Cerrar lista" (solo si `aptoParaCierre`) que llama a `actionCerrarBloque(pedidoId, "LISTA", motivo)` de `src/lib/bloques/actions.ts`. Roles: Administración y Recepción. Al cerrar se revoca el enlace del cliente.

**Reabrir:** botón que pide un motivo escrito y llama a `actionReabrirBloque(pedidoId, "LISTA", motivo)`. Antes de confirmar, avisa: reabrir reemplaza la proforma activa (los pagos se conservan) y puede invalidar la preparación de producción.

**Resumen de producción:** `GET /api/pedidos/{pedidoId}/resumen-produccion` devuelve `totalPrendas`, `camisetas`, `shorts`, `paresMedias`, `faldas`. Muéstralo arriba de la lista. Es lectura (GET). El frontend viejo lo llamaba con POST y otra forma de respuesta: corrígelo.

Estado de pantalla según el bloque: con Lista cerrada, todos los formularios quedan en solo lectura con un aviso "Lista cerrada el [fecha] por [canal]" (usa `bloques` del pedido: `GET /api/pedidos/{id}/bloques`).

### 8.7 Enlace del cliente

El cliente completa su propia lista desde un enlace sin usuario ni contraseña.

| Método y ruta | Quién | Notas |
| --- | --- | --- |
| `POST /api/pedidos/{pedidoId}/enlace-cliente` | Administración, Recepción | Sin cuerpo. Crea el enlace o lo renueva por 7 días. Responde `pedidoId`, `creadoEn`, `expiraEn`, `token`, `url`. |
| `PATCH /api/pedidos/{pedidoId}/enlace-cliente/revocar` | Administración, Recepción | Sin cuerpo. Responde `{ pedidoId, revocados }`. |

Reglas y avisos que debe mostrar la pantalla:

- Hay **un solo enlace activo por pedido**. Emitir uno nuevo revoca el anterior: pide confirmación antes de emitir si ya hay uno.
- El token se muestra **una sola vez**. Muestra la `url` completa con un botón "Copiar enlace" y avisa que no se podrá volver a ver. No hay ruta para leer el enlace activo, así que guarda en pantalla solo lo que acaba de llegar.
- Vigencia: 7 días (`expiraEn`). Al cerrar la Lista (por Recepción o por el cliente) el enlace se revoca solo.
- La `url` que devuelve el backend ya viene armada como `<FRONTEND_URL>/lista/<token>`. Esa pantalla pública la construye la Persona 4 (módulo Portal del cliente).
- El enlace viejo por grupo (`/grupo/:token`) ya no existe. Los clientes con enlaces antiguos necesitan uno nuevo.

Reemplaza `actionGenerarEnlaceGrupo` y `actionRevocarEnlaceGrupo` (de `features/pedidos/actions/grupos.actions.ts`) por acciones nuevas en `lista-prendas`.

### 8.8 Cotización y pagos: visión general

Ciclo de vida de una proforma:

```
BORRADOR --emitir--> GENERADA --enviar--> ENVIADA --firmar--> FIRMADA
                                              |-- rechazar --> RECHAZADA
BORRADOR / GENERADA / ENVIADA --anular--> ANULADA
FIRMADA --(se reemplaza con una nueva con reemplazaAId, o al reabrir Diseño/Lista)--> REEMPLAZADA
```

Reglas clave:

- Una proforma se crea **contra los cierres vigentes de Diseño y Lista**: con alguno abierto, el backend responde con error. Muestra la causa.
- `BORRADOR` se puede editar (ítems y porcentaje de adelanto). Las demás no.
- Una proforma `FIRMADA` no se anula: se reemplaza.
- El pago se liga automáticamente a la proforma firmada. Sin proforma firmada, registrar un pago da 400.
- Un pago no puede superar el saldo pendiente.
- Una vez cerrado Comercial (lo cierra el sistema), nada de esto se puede cambiar.
- Solo Administración y Recepción ven y operan esta pantalla. A los demás roles el menú no se la muestra, y si abren la URL muestra un mensaje de acceso denegado (usa `EmptyState`, como hace hoy `proforma/page.tsx`).

### 8.9 Proformas

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `GET /api/pedidos/{pedidoId}/proformas` | Administración, Recepción | — (la más reciente primero, con ítems) |
| `GET /api/proformas/{id}` | Administración, Recepción | — |
| `POST /api/pedidos/{pedidoId}/proformas` | Administración, Recepción | `items`* (lista), `porcentajeAdelanto`, `reemplazaAId` |
| `POST /api/pedidos/{pedidoId}/proformas/automatica` | Administración, Recepción | `porcentajeAdelanto`, `reemplazaAId` |
| `PATCH /api/proformas/{id}` | Administración, Recepción | `items`, `porcentajeAdelanto` (solo en `BORRADOR`) |
| `POST /api/proformas/{id}/emitir` | Administración, Recepción | — (genera el PDF; pasa a `GENERADA`) |
| `POST /api/proformas/{id}/enviar` | Administración, Recepción | — (pasa a `ENVIADA`) |
| `POST /api/proformas/{id}/firmar` | Administración, Recepción | Multipart: campo `archivo` (PDF firmado, máximo 10 MB). Exige `ENVIADA`. |
| `POST /api/proformas/{id}/rechazar` | Administración, Recepción | `motivo` (exige `ENVIADA`) |
| `POST /api/proformas/{id}/anular` | Administración, Recepción | `motivo` (desde `BORRADOR`, `GENERADA` o `ENVIADA`) |
| `GET /api/proformas/{id}/pdf` | Administración, Recepción | `?firmada=true` pide el PDF firmado. Devuelve `{ url, expiraEnSegundos }`. |

**Cada ítem** (`ItemProformaDto`):

| Campo | Obligatorio | Notas |
| --- | --- | --- |
| `tipo` | sí | `PRODUCTO`, `RECARGO`, `ADICIONAL`, `ENVIO`, `OTRO` |
| `descripcion` | no | |
| `cantidad` | sí | Mínimo 1 |
| `precioUnitario` | uno de los dos | Precio libre (mínimo 0) |
| `tarifaId` | uno de los dos | Tarifa vigente; su valor queda congelado en el ítem. Las tarifas se leen con `getTarifasVigentes()` de `lib/catalogos/api.ts`. |

`porcentajeAdelanto` va de 0,01 a 100 y vale 50 si no se envía. `montoAdelantoRequerido` lo calcula el sistema.

**Respuesta de proforma** (`ProformaRespuesta`): `id`, `pedidoId`, `version`, `estado`, `cierreDiseno` y `cierreLista` (`{ id, numero }` de la versión cerrada sobre la que se cotizó), `subtotal`, `porcentajeAdelanto`, `montoAdelantoRequerido`, `reemplazaAId`, `creadoEn`, `emitidaEn`, `confirmadaEn`, `tienePdf`, `tienePdfFirmado`, `items[]` (cada uno con `subtotal`, `valorTarifaCongelado`, `orden`). Todos los importes son **texto** con dos decimales.

**Proforma automática.** `POST .../proformas/automatica` calcula un borrador editable desde los cierres vigentes: el producto de cada grupo más recargos de talla, tela y cuello, usando las tarifas vigentes (`Tarifa.base`: `PRENDA` se cobra una vez por conjunto; `CAMISETA` una vez por cada camiseta del producto). Responde `{ proforma, advertencias[] }`. **Muestra siempre las advertencias**: el cálculo no incluye acabados, precio de arquero ni obsequios y muestras; hay que agregarlos a mano al borrador. Si los cierres cambian mientras se calcula, responde 409: vuelve a intentar.

Pantallas:

1. Lista de proformas del pedido (versión, estado, subtotal, fecha) con botón "Nueva proforma" (manual) y "Calcular automática".
2. Detalle (`/pedidos/[id]/comercial/proformas/[proformaId]`): ítems, importes, estado y solo las acciones que corresponden al estado y al rol. Botón de PDF.
3. Editor de borrador: tabla de ítems con altas y bajas, porcentaje de adelanto y total calculado por el servidor (no calcules totales en el navegador; muestra los que devuelve el backend).

### 8.10 Pagos

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `GET /api/pedidos/{pedidoId}/comercial` | Administración, Recepción | Resumen: `proformaActiva` (`id`, `version`, `estado`, `subtotal`, `porcentajeAdelanto`, `montoAdelantoRequerido`) o nulo, `pagado`, `saldo` (nulo si no hay proforma), `adelantoCompleto`, `comercialCerrado` |
| `GET /api/pedidos/{pedidoId}/pagos` | Administración, Recepción | Pagos en orden cronológico |
| `POST /api/pedidos/{pedidoId}/pagos` | Administración, Recepción | `monto`* (mínimo 0,01), `medio`*, `numeroOperacion`, `fechaPago`, `notas`, y archivo opcional `comprobante` |
| `POST /api/pedidos/{pedidoId}/pagos/{id}/anular` | Administración, Recepción | `motivo`* |
| `GET /api/pedidos/{pedidoId}/pagos/{id}/comprobante` | Administración, Recepción | Devuelve `{ url, expiraEnSegundos }` |

`medio`: `EFECTIVO`, `TRANSFERENCIA`, `YAPE`, `PLIN`, `TARJETA`, `OTRO`. El archivo `comprobante` acepta PDF, PNG, JPG, JPEG y WEBP de hasta 10 MB. El registro acepta JSON o multipart; cuando hay archivo, envía todo como `FormData`.

**Anulación de pagos.** Un pago mal registrado no se borra ni se edita: se anula con un motivo escrito. El sistema crea una contrapartida negativa y deja el original intacto (`anulado: true`, `anulacion`). En la lista, muestra los pagos anulados tachados o con una etiqueta, y la contrapartida con su motivo. No se puede anular tras cerrar Comercial.

`POST .../pagos` responde `{ pago, resumen }`: usa `resumen` para refrescar saldo y adelanto sin otra llamada.

Pantalla: barra de progreso "Adelanto: pagado / requerido", saldo pendiente, tabla de pagos y botón "Registrar pago" (modal con los campos de arriba). Un pago por encima del saldo da 400: valida antes de enviar usando `saldo`, pero deja que el backend tenga la última palabra.

### 8.11 Reglas de interfaz de Comercial

- Importes como texto: no uses `parseFloat`. Para comparar un monto con el saldo en la validación, usa una función con enteros de centavos (multiplica por 100 y redondea) en `src/features/comercial/utils/dinero.ts`.
- Después de cada acción, refresca con `revalidatePath` la ruta de comercial y la del resumen del pedido.
- Mensajes 409: "Falta proforma firmada", "El pago supera el saldo", "Comercial ya está cerrado": se muestran tal cual.
- Reabrir Lista o Diseño reemplaza la proforma activa: la pantalla debe mostrar el nuevo estado (la proforma anterior pasa a `REEMPLAZADA`; los pagos se conservan).
- Una proforma `FIRMADA` y con adelanto completo habilita avanzar el pedido a `EN_DISENO` (botón en el Resumen del pedido, que es de la Persona 1).

### 8.12 Lo que desaparece de Comercial

Estas piezas del frontend viejo ya no tienen equivalente: confirmaciones (`ConfirmacionItem`, `actionEmitirConfirmacion`), adelanto registrado a mano (`actionRegistrarAdelanto`), tipo de comprobante (BOLETA, FACTURA), IGV, `getDatosEnvio`, tarifas en `/api/comercial/tarifas`, recargos escritos a mano en la confirmación, `actionEliminarPago` (los pagos no se eliminan, se anulan). Bórralas.

### 8.13 Archivos que te corresponde reemplazar y borrar

Dentro de `src/features/pedidos/` (cuando tu reemplazo funcione, y solo estos):

- Componentes: `GrupoCard.tsx`, `ModalGrupoForm.tsx`, `ModalEditarGrupo.tsx`, `PedidoGrupos.tsx`, `TablaConfiguracionGrupo.tsx`, `PrendasView.tsx`, `PrendasTable.tsx`, `PrendaRow.tsx`, `ModalEditarPrenda.tsx`, `SeccionExcepcionesPrenda.tsx`, `SeccionPersonalizacionesPrenda.tsx`, `PedidoRecoleccionCard.tsx`, y toda la carpeta `components/proforma/`.
- Acciones y API: `actions/grupos.actions.ts`, `actions/prendas.actions.ts`, `actions/personalizaciones.actions.ts`, `actions/evidencias.actions.ts`, `actions/comercial.actions.ts`, `api/personalizaciones.api.ts`, `api/evidencias.api.ts`, `api/comercial.api.ts`, `utils/proforma.utils.ts`.
- En `api/pedidos.api.ts`, las funciones de Lista (`getParticipantesGrupo`, `getGrupo`, `actualizarGrupo`, `actualizarPoliticaGrupo`, `calcularResumenProduccion`, y los tipos `GrupoDetalle`, `UpdateGrupoInput`, `PoliticaNumeracion`, `GrupoPoliticaActualizada`).

Toda la carpeta `src/features/participantes/`, **excepto** `components/portal/`, `actions/portal-grupo.actions.ts` y `api/portal-grupo.api.ts` (esas son del Portal, Persona 4).

Rutas: `src/app/(dashboard)/pedidos/[id]/participantes/`, `.../prendas/`, `.../proforma/` (con sus `loading.tsx`).

`src/types/participante.ts` (tipo compartido `ParticipanteConPrendas`): reemplázalo por los tipos generados, y avisa a la Persona 1 para que lo elimine de `src/types/`.

### 8.14 Hecho cuando

Lista: se crea un grupo, se agregan participantes y prendas, se hace una carga masiva, se ponen excepciones y personalizaciones (también la masiva), se ve el diagnóstico, se cierra la Lista, se intenta editar y se obtiene un 409 con opción de reabrir, se reabre con motivo, se genera y se revoca el enlace del cliente.

Comercial: se crea una proforma manual y una automática (viendo las advertencias), se emite, se descarga el PDF, se envía, se firma con un PDF, se registra un pago con comprobante, se anula con motivo, y con el adelanto completo el pedido puede avanzar a `EN_DISENO`.


---

## 9. Persona 3 (secundaria)

**Tu trabajo en una frase:** la pantalla de diseños (versiones con imagen, colores, configuración técnica, aprobación) y la pantalla de preparación de producción (la ficha técnica que Diseño entrega al taller).

El orden recomendado es: primero Diseños (9.1 a 9.5), después Preparación (9.6 a 9.8), porque la preparación se hace sobre diseños ya aprobados.

### 9.0 Qué hay hoy y qué se hace con ello

Hoy hay una pantalla `/pedidos/[id]/mockup` (un solo mockup por pedido, con subida a `/api/archivos/subir`), otra `/pedidos/[id]/diseno` y otra `/pedidos/[id]/diseno/produccion` (archivos TIF y taller). El modelo nuevo es distinto:

- Un pedido tiene **varios diseños** (por ejemplo, "camiseta de jugador" y "camiseta de arquero").
- Cada diseño tiene **versiones**. Cada versión lleva una imagen y una paleta de colores.
- Una versión sigue el ciclo `BORRADOR`, `PROPUESTO`, `APROBADO` o `RECHAZADO`.
- Cada diseño tiene una **configuración**: un valor por cada atributo técnico (tela, cuello, manga...).
- Los colores del pedido son una paleta común; cada versión usa algunos con un rol.
- El endpoint `/api/archivos/subir` **ya no existe**: la imagen se sube directamente al crear la versión.

Crea dos features nuevas: `src/features/disenos/` y `src/features/preparacion/`.

Redirecciones para `redirecciones.ts`:

```
{ source: "/pedidos/:id/mockup", destination: "/pedidos/:id/disenos" },
{ source: "/pedidos/:id/diseno", destination: "/pedidos/:id/disenos" },
```

(La ruta `/pedidos/[id]/diseno/produccion` la elimina la Persona 4, porque su contenido pasa a Producción y a Nesting.)

En `menus.ts` pon `listo: true` en "Diseños" y "Preparación" y borra las líneas `legado` de Mockup y de Mockup y prendas.

### 9.1 Diseños: lista y detalle

Rutas nuevas: `/pedidos/[id]/disenos` (lista y alta) y `/pedidos/[id]/disenos/[disenoId]` (detalle).

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `POST /api/pedidos/{pedidoId}/disenos` | Administración, Diseño | `nombre`*, `tipoJugador`* (`JUGADOR` o `ARQUERO`), `tipoProductoIds`* (lista de tipos de producto compatibles) |
| `GET /api/pedidos/{pedidoId}/disenos` | Todos | — |
| `GET /api/disenos/{id}` | Todos | — |
| `PATCH /api/disenos/{id}` | Administración, Diseño | `nombre`, `activo` |
| `PATCH /api/disenos/{id}/productos` | Administración, Diseño | `tipoProductoIds`* (reemplaza la lista de compatibles) |

Respuesta (`DisenoRespuesta`): `id`, `pedidoId`, `nombre`, `tipoJugador`, `activo`, `versionAprobadaId` (nulo si ninguna versión está aprobada), `creadoEn`, `productosCompatibles[]` (`tipoProductoId`, `codigo`, `nombre`, `activo`), `configuracion` (`id` y `valores[]`) y `versiones[]`.

Reglas:

- Un diseño **no se borra**: se desactiva con `activo: false`.
- Un diseño declara si es de `JUGADOR` o de `ARQUERO`. No se puede cambiar después de crearlo (el `PATCH` no lo admite).
- Los tipos de producto compatibles salen de `getTiposProducto()` en `src/lib/catalogos/api.ts`. Una prenda solo puede usar un diseño compatible con su producto.
- Ofrece crear, editar nombre, activar o desactivar y editar compatibles solo a Administración y Diseño (`puede(rol, "diseno.escribir")`).

Pantalla de lista: una tarjeta por diseño con nombre, tipo (jugador o arquero), estado de la versión más reciente, miniatura de la imagen (9.3) y un indicador de si tiene versión aprobada.

### 9.2 Configuración técnica del diseño

La configuración guarda **un valor por atributo** (tela de camiseta, tela de short, cuello, manga, rib, aplicación, corte, prueba de color, medias...). Los atributos y sus valores salen de `getAtributos()` en `src/lib/catalogos/api.ts`. Cada atributo trae `obligatorio` y `criticoProduccion`.

`PATCH /api/disenos/{id}/configuracion` (Administración, Diseño). Cuerpo:

```json
{ "valores": [ { "atributoId": "...", "valorAtributoId": "..." } ] }
```

Respuesta: el diseño completo. Los valores guardados vuelven en `configuracion.valores[]` con `atributoCodigo`, `atributoNombre`, `valorCodigo` y `valorEtiqueta`.

Reglas:

- Un valor por atributo. Envía el conjunto completo que quieres dejar.
- Para cerrar Diseño, todos los atributos con `obligatorio: true` deben tener valor.
- Los atributos críticos para producción (`criticoProduccion`) deben marcarse en pantalla.
- Si faltan atributos en el catálogo (por ejemplo, rib o prueba de color), el administrador debe crearlos en Catálogos (módulo de la Persona 4). Avísale si falta alguno.

### 9.3 Versiones e imágenes

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `POST /api/disenos/{id}/versiones` | Administración, Diseño | Multipart: campo `imagen` (obligatorio). PNG, JPG, JPEG o WEBP. Máximo 10 MB. |
| `PATCH /api/disenos/versiones/{id}/imagen` | Administración, Diseño | Multipart: campo `imagen`. Reemplaza la imagen de una versión **que todavía no fue propuesta**. |
| `GET /api/disenos/versiones/{id}/imagen` | Todos | Devuelve `{ url, expiraEnSegundos }`. |
| `PATCH /api/disenos/versiones/{id}/proponer` | Administración, Diseño | Pasa `BORRADOR` a `PROPUESTO`. |
| `PATCH /api/disenos/versiones/{id}/aprobar` | Administración, Recepción | Pasa a `APROBADO`. Devuelve el diseño completo (con `versionAprobadaId`). |
| `PATCH /api/disenos/versiones/{id}/rechazar` | Administración, Recepción | `motivo`. Pasa a `RECHAZADO`. |

Respuesta de versión (`VersionDisenoRespuesta`): `id`, `disenoId`, `numero`, `estado`, `creadoEn`, `propuestoEn`, `aprobadoEn`, `canalAprobacion` (hoy solo `WHATSAPP`), `rechazadoEn`, `motivoRechazo`, `congeladaEn` y `colores[]`.

Reglas:

- Una imagen **propuesta no se sustituye**: para cambiarla hay que crear una versión nueva.
- Al crear una versión nueva, el backend **copia solo** la paleta congelada de la versión anterior.
- La aprobación del mockup normalmente la da el cliente por WhatsApp. Recepción registra esa aprobación en el sistema con el botón "Aprobar". Muestra `canalAprobacion` cuando exista.
- Las imágenes no son una ruta fija: pide la URL firmada (`GET .../imagen`) justo antes de mostrarla. La URL dura poco; para la miniatura pídela al renderizar la página en el servidor, y para ver en grande, al abrir el visor. Las imágenes de `*.supabase.co` están permitidas en la configuración de seguridad (`next.config.ts`).
- Valida en el navegador antes de enviar: tipo de archivo (PNG, JPG, JPEG, WEBP) y tamaño (10 MB).
- Un error 503 significa que el almacenamiento no está disponible: muestra "Las imágenes no están disponibles por el momento".

### 9.4 Colores

Hay dos niveles:

1. **Colores del pedido** (`ColorPedido`): la paleta oficial del pedido.
2. **Colores de una versión**: cuáles de esos colores usa esa versión y con qué rol.

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `POST /api/pedidos/{pedidoId}/colores` | Administración, Diseño | `nombre`*, `codigoHex`, `referenciaFisica`, `cmykC`, `cmykM`, `cmykY`, `cmykK` (cada CMYK de 0 a 100). **Un color por llamada** (no una lista). |
| `GET /api/pedidos/{pedidoId}/colores` | Todos | — |
| `PATCH /api/colores/{id}` | Administración, Diseño | Los mismos campos, todos opcionales |
| `POST /api/disenos/versiones/{id}/colores` | Administración, Diseño | `colorPedidoId`*, `rol`* (`BASE`, `DETALLE`, `CUELLO`, `MANGA`, `SHORT`, `OTRO`), `rolDetalle`, `orden` |
| `PATCH /api/disenos/versiones/colores/{id}` | Administración, Diseño | `nombreCongelado`, `codigoHexCongelado`, `referenciaFisicaCongelada`, `cmykCCongelado`, `cmykMCongelado`, `cmykYCongelado`, `cmykKCongelado` |
| `DELETE /api/disenos/versiones/colores/{id}` | Administración, Diseño | Quita el color de la versión (no borra el color del pedido) |

Cambios respecto del frontend viejo: antes el color se creaba con una lista y se editaba y borraba con `/api/pedidos/:id/colores/:colorId`. Ahora el color del pedido se crea de uno en uno, se edita con `PATCH /api/colores/{id}` y **no se borra**; para dejar de usarlo en una versión se quita con el `DELETE` de la versión.

Reglas importantes:

- Para cerrar Diseño, **cada color usado debe tener HEX y los cuatro valores CMYK completos**.
- El Excel de ventas trae CMYK y no HEX. El formulario debe permitir escribir el HEX o **calcularlo desde el CMYK** y avisar que es aproximado. Fórmula de conversión (valores de 0 a 100):

```
R = 255 × (1 − C/100) × (1 − K/100)
G = 255 × (1 − M/100) × (1 − K/100)
B = 255 × (1 − Y/100) × (1 − K/100)
HEX = "#" + R, G, B redondeados a entero y escritos con dos dígitos hexadecimales
```

  El backend no guarda una marca de "aproximado"; muéstrala solo en pantalla mientras la persona no confirme el HEX (ver anexo F).
- Los colores de una versión quedan "congelados" (nombre, HEX, referencia y CMYK propios de esa versión). El `PATCH /api/disenos/versiones/colores/{id}` cambia esos valores congelados sin tocar el color del pedido.
- El HEX se valida con la forma `#RRGGBB`.

Cuida que `PedidoColores`, `ModalColorForm` y la lista de colores viejos desaparezcan de la ficha del pedido (la Persona 1 ya los quita de esa página; tú los reemplazas aquí).

### 9.5 Diagnóstico y cierre de Diseño

`GET /api/pedidos/{pedidoId}/diagnostico-cierre-diseno` (cualquier usuario). Respuesta: `pedidoId`, `aptoParaCierre` y `faltantes[]` con `disenoId` y `motivo`.

| `motivo` | Qué decirle a la persona |
| --- | --- |
| `SIN_DISENOS_ACTIVOS` | El pedido no tiene ningún diseño activo. |
| `SIN_PRODUCTOS_COMPATIBLES` | El diseño no tiene tipos de producto compatibles. |
| `SIN_VERSION_APROBADA` | El diseño no tiene una versión aprobada. |
| `ATRIBUTO_OBLIGATORIO_PENDIENTE` | Falta un atributo obligatorio en la configuración. |
| `SIN_COLORES` | La versión aprobada no tiene colores. |
| `COLOR_INCOMPLETO` | A un color le falta el HEX o algún valor CMYK. |

Muestra la lista de pendientes con un enlace al diseño afectado.

**Cerrar:** botón "Cerrar diseño" (visible para Administración y Recepción, activo cuando `aptoParaCierre`) que llama a `actionCerrarBloque(pedidoId, "DISENO", motivo)` de `src/lib/bloques/actions.ts`.

**Reabrir:** pide motivo y llama a `actionReabrirBloque(pedidoId, "DISENO", motivo)`. Avisa antes: reabrir Diseño reemplaza la proforma activa y puede invalidar la preparación. Tras reabrir, Diseño y Producción deben acusar recibo de la nueva versión (eso lo muestra la Persona 1 en Historial).

Con Diseño cerrado, todos los formularios del módulo quedan en solo lectura con un aviso.

### 9.6 Preparación de producción: concepto

La preparación es la ficha técnica que Diseño completa antes de mandar el pedido al taller: para cada diseño usado, el ancho y el largo técnico del arte, una vista previa y la tela (que el sistema toma de la configuración del diseño).

Ciclo de una preparación (cada intento se llama así y se numera):

```
BORRADOR --enviar a revisión--> PARA_REVISION --aprobar--> APROBADA
                                       |-- observar (comentario) --> OBSERVADA --(se corrige y se vuelve a enviar)--> PARA_REVISION
Cualquiera --(se reabre Lista o Diseño)--> INVALIDADA
```

Reglas:

- Solo se crea una preparación cuando el pedido está en `EN_DISENO`.
- Se crea sobre los cierres vigentes de Diseño y Lista. Si se reabre alguno, la preparación se **invalida**: hay que crear una nueva.
- Aprobar exige un detalle completo por cada diseño usado.
- Pasar el pedido a `COLA_PRODUCCION` exige una preparación aprobada sobre los cierres vigentes.
- Los avisos a Recepción (enviada a revisión) y a Diseño (observada) los genera el backend como notificaciones (las muestra la Persona 1).

### 9.7 Preparación: operaciones

Rutas nuevas: `/pedidos/[id]/preparacion` (lista de intentos) y `/pedidos/[id]/preparacion/[preparacionId]` (detalle).

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `GET /api/pedidos/{pedidoId}/preparaciones` | Todos | — |
| `POST /api/pedidos/{pedidoId}/preparaciones` | Administración, Diseño | Sin cuerpo. El pedido debe estar en `EN_DISENO`. |
| `GET /api/preparaciones/{id}` | Todos | — |
| `PUT /api/preparaciones/{id}/detalles/{disenoId}` | Administración, Diseño | Multipart: `anchoCm`* (mínimo 1), `largoCm`* (mínimo 1) y archivo `preview` (imagen de hasta 3 MB; **obligatorio la primera vez**) |
| `DELETE /api/preparaciones/{id}/detalles/{disenoId}` | Administración, Diseño | Solo en `BORRADOR` u `OBSERVADA` |
| `GET /api/preparaciones/{id}/detalles/{disenoId}/preview` | Todos | `{ url, expiraEnSegundos }` |
| `POST /api/preparaciones/{id}/enviar-revision` | Administración, Diseño | Sin cuerpo |
| `POST /api/preparaciones/{id}/observar` | Administración, Recepción | `comentario`* |
| `POST /api/preparaciones/{id}/aprobar` | Administración, Recepción | `comentario` (opcional) |

Respuesta (`PreparacionRespuesta`): `id`, `pedidoId`, `numero`, `estado`, `cierreDiseno` y `cierreLista` (`{ id, numero }`), `creadoEn`, `enviadoEn`, `revisadoEn`, `comentarioRevision`, `detalles[]` (`id`, `preparacionId`, `disenoId`, `disenoNombre`, `telaValorId`, `telaCodigo`, `telaEtiqueta`, `anchoCm`, `largoCm`, `tienePreview`) y `disenosPendientes[]` (`id`, `nombre`: diseños usados que aún no tienen detalle).

Pantalla de detalle:

1. Encabezado: número de intento, estado y las versiones de cierre sobre las que se hizo.
2. Tabla de diseños: los que ya tienen detalle (con su ancho, largo, tela y miniatura) y los de `disenosPendientes`, con un botón "Completar".
3. Formulario de detalle: ancho, largo y archivo de vista previa. La tela se muestra, pero no se edita (viene del diseño).
4. Acciones según estado y rol: "Enviar a revisión" (solo si no quedan pendientes), "Observar" (con comentario obligatorio) y "Aprobar".
5. Si la preparación está `OBSERVADA`, muestra `comentarioRevision` bien visible.
6. Si está `INVALIDADA`, avisa por qué y ofrece crear una nueva (siempre que el pedido siga en `EN_DISENO`).

### 9.8 Reglas de interfaz de ambos módulos

- Imágenes por URL firmada, pidiéndolas al abrir. No guardes la URL en ningún lado.
- Importa solo tus propias features; para leer los atributos de catálogo usa `src/lib/catalogos/api.ts` (es compartido).
- Lee los diseños y las preparaciones con tus propias funciones de `api/`.
- Los errores 409 se muestran tal cual. Típicos: "El diseño está cerrado", "La versión ya fue propuesta", "Falta preview".
- Pantallas en solo lectura cuando el pedido es terminal o Diseño está cerrado.

### 9.9 Archivos que te corresponde reemplazar y borrar

Dentro de `src/features/pedidos/` (cuando tu reemplazo funcione, y solo estos):

- Componentes: `PedidoDiseno.tsx`, `PedidoDisenoCard.tsx` (ya sin uso), `DisenoDetallesCard.tsx`, `DisenoHistorial.tsx`, `ModalSubirDiseno.tsx`, `ModalRechazarDiseno.tsx`, `PedidoColores.tsx`, `ModalColorForm.tsx`, `PedidoVistaPrevia.tsx`, `diseno/MockupViewerCard.tsx`, `diseno/PrendasDisenoTable.tsx`.
- Acciones y API: `actions/disenos.actions.ts`, `api/disenos.api.ts`, `types/diseno.ts`.
- En `actions/pedidos.actions.ts` las funciones de colores (`actionAgregarColorPedido`, `actionActualizarColorPedido`, `actionEliminarColorPedido`): son tuyas (tarea 9.4). Avisa a la Persona 1 antes de tocarlas, porque comparten archivo.

Rutas: `src/app/(dashboard)/pedidos/[id]/mockup/` y `.../diseno/page.tsx` (no `diseno/produccion`, que es de la Persona 4), y `src/app/api/pedidos/[id]/export-diseno/` (el backend ya no ofrece esa operación: se elimina).

### 9.10 Hecho cuando

Diseños: se crea un diseño con productos compatibles, se guarda su configuración, se sube una versión con imagen, se agregan colores (con HEX calculado desde CMYK si hace falta), se propone, Recepción la aprueba, se ve el diagnóstico, se cierra Diseño y se reabre con motivo.

Preparación: con el pedido en `EN_DISENO` se crea una preparación, se completan los detalles con vista previa, se envía, Recepción la observa, Diseño corrige y la vuelve a enviar, Recepción la aprueba, y el pedido puede avanzar a `COLA_PRODUCCION`.


---

## 10. Persona 4 (secundaria)

**Tu trabajo en una frase:** las pantallas de apoyo del sistema (clientes, catálogos y tarifas), el taller (producción y distribuciones de impresión) y la página pública donde el cliente completa su lista.

Orden recomendado: Clientes (10.1) porque es lo más corto; Catálogos y Tarifas (10.2); Producción (10.3); Nesting (10.4); Portal del cliente (10.5). El Portal tiene una dependencia abierta con el backend (ver 10.5): empieza por preguntarla.

### 10.1 Clientes (módulo `features/clientes`, carpeta `lib/clientes`)

**Qué hay hoy.** La pantalla de clientes ya se reescribió al contrato nuevo (`tipo`, `tipoDocumento`, `numeroDocumento`, `nombreFacturacion`, contactos). Falta cerrar diferencias con el contrato final y agregar activar y desactivar.

**Revisión campo por campo contra el backend.**

| Elemento | Hoy | Debe ser |
| --- | --- | --- |
| `Cliente` en `lib/clientes/types.ts` | Tiene `ghlContactId` y `actualizadoEn` | Esos dos campos **no existen** en la respuesta del backend (se quitan siempre). Usa `Esquema<"ClienteRespuesta">` y `Esquema<"ClienteDetalleRespuesta">` como base. |
| `ContactoCliente` | `id`, `nombreCompleto`, `cargo`, `email`, `telefono`, `esPrincipal`, `recibeComprobante` | Agregar `clienteId`, `tipoDocumento` (`DNI` o `RUC`), `numeroDocumento`, `esRepresentanteLegal`, `representacionVerificada`, `representacionVerificadaEn`, `creadoEn`. |
| `ContactoInput` (alta y edición) | Sin documento ni representante legal | Agregar `tipoDocumento`, `numeroDocumento`, `esRepresentanteLegal`. |
| Eliminar cliente | `actionEliminarCliente` | **No existe** `DELETE /api/clientes/:id`. Se desactiva. |
| Listado | Solo activos | `GET /api/clientes?q=&incluirInactivos=true` |
| Detalle | `cliente.pedidos` | Cada pedido trae `id`, `codigo`, `estado`, `fechaPedido`, `fechaCompromiso`. El estado ya es de diez valores. |

**Endpoints.**

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `GET /api/clientes` | Todos | `?q=` busca; `?incluirInactivos=true` incluye desactivados |
| `GET /api/clientes/{id}` | Todos | Con contactos y pedidos |
| `POST /api/clientes` | Administración, Recepción | `tipo`*, `tipoDocumento`*, `numeroDocumento`*, `nombreFacturacion`*, `nombreComercial`, `direccion`, `distrito`, `provincia`, `departamento`, `observaciones`, `contactos[]`, y solo para PARTICULAR sin contactos: `telefono`, `email` |
| `PATCH /api/clientes/{id}` | Administración, Recepción | Los mismos datos del cliente, sin contactos |
| `PATCH /api/clientes/{id}/desactivar` | **Solo Administración** | — |
| `PATCH /api/clientes/{id}/activar` | **Solo Administración** | — |
| `POST /api/clientes/{id}/contactos` | Administración, Recepción | `nombreCompleto`*, `cargo`, `email`, `telefono`, `tipoDocumento`, `numeroDocumento`, `esPrincipal`, `esRepresentanteLegal`, `recibeComprobante` |
| `PATCH /api/clientes/{id}/contactos/{contactoId}` | Administración, Recepción | Los mismos campos, opcionales |
| `POST /api/clientes/{id}/contactos/{contactoId}/verificar-representacion` | **Solo Administración** | — |

Cada contacto de `contactos[]` en el alta lleva `nombreCompleto`* y los demás campos opcionales de arriba.

**Reglas de captura (valídalas en el formulario con zod; el backend las vuelve a validar).**

- DNI de 8 dígitos y RUC de 11.
- Tipo de cliente y documento: `COLEGIO`, `CLUB` y `EMPRESA` exigen RUC; `PROMOCION` acepta DNI o RUC; `PARTICULAR` exige DNI.
- Todo cliente necesita al menos un contacto, con **un único principal**. Excepción: `PARTICULAR`, que puede crearse sin contactos enviando `telefono` y `email`; el sistema genera el contacto principal.
- En un contacto, `tipoDocumento` y `numeroDocumento` van **en pareja**: o ambos o ninguno.
- Marcar un contacto como principal reemplaza al principal anterior.
- Verificar la representación significa que un administrador confirma que el contacto marcado como representante legal realmente lo es. El verificador es la persona con sesión iniciada. Solo el administrador ve ese botón.
- Un cliente desactivado deja de aparecer en el listado normal y **no admite pedidos nuevos** (da 400). Sus pedidos se conservan.

Los pedidos de la Persona 1 leen clientes con `getClientes` de `src/lib/clientes/api.ts`, que es tuyo: si cambias su forma, avísale.

**Hecho cuando.** Se crea un cliente de cada tipo con sus contactos; se edita; se agrega y edita un contacto; el administrador verifica una representación, desactiva y reactiva un cliente; los demás roles no ven esos botones.

### 10.2 Catálogos y Tarifas (módulos `features/catalogos` y `lib/catalogos`)

**Qué hay hoy.** `/catalogos` con `CatalogosView`, `ModalNuevoTipoProducto`, `ModalNuevaTela` y `TarifasView` con `ModalTarifaForm`. Las escrituras (`features/catalogos/api/catalogos.api.ts`) llaman a rutas viejas (`/api/comercial/tarifas`) y usan campos viejos. Las lecturas compartidas en `src/lib/catalogos/` ya están adaptadas por la base (por ejemplo `cantidadCamisetas` se convierte en `componentes.camisetas`). Eres la persona dueña de `lib/catalogos`.

**Rutas nuevas.** `/administracion/catalogos` y `/administracion/tarifas`. Redirecciones: `{ source: "/catalogos", destination: "/administracion/catalogos" }`. En `menus.ts` pasa a `listo: true` las dos líneas nuevas y borra la `legado` de Catálogos. Tarifas la ven Administración y Recepción en lectura; solo Administración escribe.

**Regla general de los catálogos.** Los **códigos** (de tipos de producto, tallas, atributos, valores y ubicaciones) **no se editan nunca**: solo se pueden crear y desactivar. Por eso el formulario de edición no muestra el código como editable. Los registros desactivados dejan de aparecer en las listas de las demás pantallas; en la administración, muestra un interruptor "Ver desactivados" (`incluirInactivos=true`).

**Tipos de producto.**

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `GET /api/catalogos/tipos-producto` | Todos | `?incluirInactivos=true`. Cada uno trae `id`, `codigo`, `nombre`, `orden`, `activo`, `cantidadCamisetas`, `cantidadShorts`, `cantidadParesMedias`, `cantidadFaldas`. |
| `POST /api/catalogos/tipos-producto` | Administración | `codigo`*, `nombre`*, `orden`, `cantidadCamisetas`, `cantidadShorts`, `cantidadParesMedias`, `cantidadFaldas` |
| `PATCH /api/catalogos/tipos-producto/{id}` | Administración | `nombre`, `orden`, `cantidadCamisetas`, `cantidadShorts`, `cantidadParesMedias`, `cantidadFaldas`, `activo` |

**Tallas** (cada talla pertenece a un tipo de producto).

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `GET /api/catalogos/tallas` | Todos | `?tipoProductoId=`, `?incluirInactivos=true` |
| `POST /api/catalogos/tallas` | Administración | `tipoProductoId`*, `codigo`*, `etiqueta`*, `orden` |
| `PATCH /api/catalogos/tallas/{id}` | Administración | `etiqueta`, `orden`, `activo` |

**Atributos y valores** (tela, cuello, manga, rib, aplicación, corte, prueba de color, medias...).

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `GET /api/catalogos/atributos` | Todos | Con sus valores. `?incluirInactivos=true` |
| `POST /api/catalogos/atributos` | Administración | `codigo`*, `nombre`*, `obligatorio`, `criticoProduccion`, `orden` |
| `PATCH /api/catalogos/atributos/{id}` | Administración | `nombre`, `obligatorio`, `criticoProduccion`, `orden`, `activo` |
| `POST /api/catalogos/atributos/{id}/valores` | Administración | `codigo`*, `etiqueta`*, `orden` |
| `PATCH /api/catalogos/valores-atributo/{id}` | Administración | `etiqueta`, `orden`, `activo` |

**Ubicaciones de personalización** (dónde se estampa texto: espalda, pecho, manga...).

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `GET /api/catalogos/ubicaciones` | Todos | Cada una trae `nombre` y `tiposProductoIds` (productos donde se puede usar) |
| `POST /api/catalogos/ubicaciones` | Administración | `codigo`*, `nombre`*, `orden` |
| `PATCH /api/catalogos/ubicaciones/{id}` | Administración | `nombre`, `orden`, `activo` |
| `POST /api/catalogos/ubicaciones/{ubicacionId}/tipos-producto/{tipoProductoId}` | Administración | Habilita la ubicación para un producto (se puede repetir sin problema) |
| `DELETE /api/catalogos/ubicaciones/{ubicacionId}/tipos-producto/{tipoProductoId}` | Administración | Retira esa compatibilidad |

**Tarifas.**

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `GET /api/catalogos/tarifas` | Administración, Recepción | Historial completo. `?tipo=` filtra. |
| `GET /api/catalogos/tarifas/vigentes` | Administración, Recepción | Solo las vigentes hoy. `?tipo=` filtra. |
| `GET /api/catalogos/tarifas/{id}` | Administración, Recepción | — |
| `POST /api/catalogos/tarifas` | Administración | `tipo`*, `concepto`*, `valor`* (mínimo 0), `base`, `vigenteDesde`, `nota` |
| `PATCH /api/catalogos/tarifas/{id}` | Administración | `nota`, `vigenteHasta`, `activo`. **El valor no se edita.** |

Reglas de las tarifas:

- `tipo`: `PRODUCTO`, `TALLA`, `TELA`, `CUELLO`, `ACABADO`, `ADICIONAL`. (Los tipos viejos `RECARGO_TALLA`, `COSTO_INTERNO`, etc. ya no existen.)
- `base`: `PRENDA` (se cobra una vez por conjunto) o `CAMISETA` (una vez por cada camiseta que incluye el producto). La proforma automática la usa para multiplicar.
- **Las tarifas no se borran ni se les cambia el valor.** Para cambiar un precio se crea una tarifa nueva del mismo concepto: el sistema cierra la vigente solo. Por eso el formulario de "editar valor" debe convertirse en "Nueva tarifa" (precargado con el concepto), y desaparece `eliminarTarifa` (`DELETE` ya no existe).
- El valor viene como texto con dos decimales (`"150.00"`): no lo conviertas a número flotante al mostrarlo.
- Recepción puede leer tarifas (las necesita para cotizar) pero no escribirlas: oculta los botones de crear y cerrar.

**Archivos.** Todo `src/features/catalogos/` y `src/lib/catalogos/`. Reescribe `features/catalogos/api/catalogos.api.ts` y `types/catalogo.ts`. `TarifasView` y `ModalTarifaForm` usan los tipos de tarifa viejos: actualízalos a `TIPOS_TARIFA` y `ETIQUETA_BASE_TARIFA` de `lib/catalogos/types.ts`. Limpia el aviso de lint de `CatalogosView.tsx` (`Tag` sin usar).

**Hecho cuando.** Se puede crear, editar (sin tocar códigos) y desactivar cada catálogo; una tarifa nueva cierra la vigente del mismo concepto; Recepción lee tarifas pero no las modifica; ningún formulario envía campos que el backend no declara.

### 10.3 Producción (módulo nuevo `features/produccion`, ruta `/pedidos/[id]/produccion`)

**Qué hay hoy.** `/pedidos/[id]/diseno/produccion` ("Archivos y Taller") con carga de archivos TIF y un generador de mensaje. Nada de eso existe ya en el backend.

**Qué hacer.** Crear la pantalla de Producción del pedido. Es corta.

| Método y ruta | Quién | Notas |
| --- | --- | --- |
| `GET /api/pedidos/{pedidoId}/produccion` | Todos | Respuesta: `pedidoId`, `estadoPedido`, `control` (nulo si aún no empezó) con `id`, `pedidoId`, `iniciadoPor` (`id`, `nombre`), `iniciadoEn`, `finalizadoPor`, `finalizadoEn` |
| `POST /api/pedidos/{pedidoId}/produccion/iniciar` | **Solo OPERARIO_PRODUCCION** | Sin cuerpo. Pasa el pedido de `COLA_PRODUCCION` a `EN_PRODUCCION`. |
| `POST /api/pedidos/{pedidoId}/produccion/finalizar` | **Solo OPERARIO_PRODUCCION** | Sin cuerpo. Pasa de `EN_PRODUCCION` a `LISTO_PARA_ENTREGA`. |
| `GET /api/pedidos/{pedidoId}/resumen-produccion` | Todos | `totalPrendas`, `camisetas`, `shorts`, `paresMedias`, `faldas` |
| `GET /api/nestings?pedidoId=` | Todos | Distribuciones de impresión donde participa el pedido |

Pantalla:

1. Resumen de piezas (camisetas, shorts, pares de medias, faldas, total de prendas).
2. Estado de producción: quién y cuándo inició, quién y cuándo finalizó.
3. Botón "Iniciar producción" solo para el operario, y solo si `estadoPedido === "COLA_PRODUCCION"`.
4. Botón "Finalizar producción" solo para el operario, y solo si `estadoPedido === "EN_PRODUCCION"`.
5. Lista de nestings donde participa el pedido, con enlace a su detalle (10.4).

Reglas: los inicios simultáneos solo prosperan una vez; el segundo recibe 409, muestra el mensaje y refresca. Ni Administración puede iniciar ni finalizar: el rol `ADMINISTRADOR` no tiene permisos universales. Cuando el estado es otro, los botones no se muestran. Al terminar cada acción, refresca la ruta del pedido completa (`revalidatePath(..., "layout")`).

**Eliminar.** Ruta `src/app/(dashboard)/pedidos/[id]/diseno/produccion/`. Y de `src/features/pedidos/components/diseno/`: `ProduccionDespachoWorkspace.tsx`, `CargaZipTifs.tsx`, `NestingTelasForm.tsx`, `TelaCardItem.tsx`, `GeneradorMensajeTaller.tsx`. Redirección: `{ source: "/pedidos/:id/diseno/produccion", destination: "/pedidos/:id/produccion" }`. En `menus.ts`: "Producción" pasa a `listo: true` y se borra la línea `legado` "Archivos y taller".

### 10.4 Distribuciones de impresión o nesting (módulo `features/nesting`, rutas `/taller/nestings`)

**Concepto.** Un nesting es una hoja de trabajo para una tela: ahí se acomodan partes (de uno o varios pedidos) para imprimir. Se registra el ancho de impresión y el largo total usado; el sistema calcula cuánta tela corresponde a cada pedido en proporción al área de sus partes.

**Qué hay hoy.** `features/nesting` modela "sesiones" con rollos, archivos TIF y consumo por pedido en `/api/consumo-tela/...`. Eso **no existe** en el backend nuevo. Se reescribe completo.

| Método y ruta | Quién | Campos |
| --- | --- | --- |
| `GET /api/nestings` | Todos | `?pedidoId=`, `?telaId=`. Cada nesting trae `id`, `codigo`, `telaId`, `telaCodigo`, `telaEtiqueta`, `anchoImpresionCm`, `largoTotalCm`, `tienePreview`, `creadoEn`, `partes[]`, `areaPartesCm2`, `consumoPorPedido[]` |
| `GET /api/nestings/{id}` | Todos | Con partes, área y consumo proporcional por pedido |
| `POST /api/nestings` | Administración, Diseño, Operario de producción | Multipart: `codigo`*, `telaId`*, `anchoImpresionCm` (mínimo 1), `largoTotalCm`* (mínimo 1) y archivo opcional `preview` (imagen de hasta 3 MB) |
| `PATCH /api/nestings/{id}` | Administración, Diseño, Operario de producción | `largoTotalCm`* (el largo consumido real) |
| `GET /api/nestings/{id}/preview` | Todos | `{ url, expiraEnSegundos }` |
| `POST /api/nestings/{id}/partes` | Administración, Diseño, Operario de producción | `pedidoId`*, `preparacionProduccionDetalleId`*, `numeroParte`, `anchoCm`*, `largoCm`*, `esRib` |
| `DELETE /api/nestings/{id}/partes/{parteId}` | Administración, Diseño, Operario de producción | — |

Cada parte (`ParteNestingRespuesta`): `id`, `nestingId`, `pedidoId`, `pedidoCodigo`, `preparacionDetalleId`, `disenoId`, `disenoNombre`, `numeroParte`, `anchoCm`, `largoCm`, `esRib`. Consumo por pedido (`ConsumoPedidoNestingRespuesta`): `pedidoId`, `pedidoCodigo`, `partes`, `areaCm2`, `largoProporcionalCm`.

Reglas:

- Una parte se liga al **detalle de una preparación aprobada** del pedido (`preparacionProduccionDetalleId`). Para ofrecer las opciones, lee `GET /api/pedidos/{pedidoId}/preparaciones` y toma los `detalles[]` de la preparación `APROBADA` (usa tu propia función de lectura en `nesting/api`).
- Una parte debe ser de **la misma tela** del nesting y **no más ancha** que `anchoImpresionCm`. Si no, el backend da 409 o 400 con el motivo: muéstralo.
- La tela se elige de los valores del atributo `TELA` del catálogo (`getAtributos()` y busca por código `TELA`; el frontend viejo ya hacía algo parecido en `obtenerTelasCatalogo`).
- La alerta de reapertura de taller (cuando se reabre Lista o Diseño y el pedido ya tiene partes en un nesting) la muestra la Persona 1 con `alertaTallerActiva`; tú solo debes poder retirar partes de un pedido afectado.
- Sube la vista previa con `FormData` y valida el tamaño (3 MB) antes de enviar.

Pantallas: `/taller/nestings` (lista con filtros por pedido y tela, y botón de crear) y `/taller/nestings/[nestingId]` (detalle: datos, vista previa, partes, consumo por pedido, agregar y quitar partes, actualizar largo total).

**Eliminar.** Todo lo viejo de `features/nesting` (actions, api, types, utils, y `TallerNestingView` se reescribe), la ruta `src/app/(dashboard)/taller/` (pasa a `/taller/nestings`), `utils/tif.ts`. Redirección: `{ source: "/taller", destination: "/taller/nestings" }`. En `menus.ts`: "Distribuciones de impresión" a `listo: true` y borra la línea `legado` "Taller". Limpia el aviso de lint de `useEffect` en `TallerNestingView`.

**Hecho cuando.** Se crea un nesting con y sin vista previa, se agregan partes de una preparación aprobada, se intenta una parte de otra tela y se ve el error, y se ve el consumo por pedido.

### 10.5 Portal del cliente (módulo nuevo `features/portal-cliente`, ruta pública `/lista/[token]`)

**Concepto.** El cliente (por ejemplo, el delegado de una promoción) recibe un enlace por WhatsApp, lo abre en el celular y completa los nombres, tallas y números de su grupo. No tiene usuario ni contraseña: el token del enlace lo identifica.

**Qué hay hoy.** `/grupo/[token]`, un enlace **por grupo**, que ya no existe. Se reemplaza por `/lista/[token]`, un enlace **por pedido**.

**Rutas y acceso.** La ruta `/lista/...` ya es pública en el proxy (no pide sesión). Debe verse bien en un celular (la mayoría de los clientes la abrirán ahí): diseño de una columna, botones grandes, formularios que no obliguen a hacer zoom. No muestra el menú del sistema ni datos internos. Elimina `/grupo/[token]` y `PortalGrupoView` cuando el nuevo esté listo. **No** agregues una redirección de `/grupo/:token` a `/lista/:token`: un token de grupo no sirve como token de pedido. Basta con borrar la ruta antigua (quien abra un enlace viejo verá la página 404) o, mejor, dejar en `/grupo/[token]` una página sencilla con el mensaje "Este enlace ya no es válido. Pide uno nuevo a Sublitex."

**Endpoints** (todos públicos; el token del enlace va en la dirección, no en la cabecera).

| Método y ruta | Campos |
| --- | --- |
| `GET /api/publico/lista/{token}` | Devuelve `expiraEn`, `pedido` (`id`, `codigo`, `estado`) y `grupos[]` con `id`, `nombre`, `tipoProductoId`, `tipoProductoCodigo`, `tipoProductoNombre`, `cantidadContratada`, `politicaNumeracion`, `observaciones` y `participantes[]` (con sus `prendas[]`) |
| `GET /api/publico/lista/{token}/disenos/versiones/{versionId}/imagen` | `{ url, expiraEnSegundos }`: imagen del mockup aprobado |
| `POST /api/publico/lista/{token}/grupos/{grupoId}/participantes` | `nombrePersona`* |
| `PATCH /api/publico/lista/{token}/participantes/{id}` | `nombrePersona`* |
| `DELETE /api/publico/lista/{token}/participantes/{id}` | — |
| `POST /api/publico/lista/{token}/prendas` | `participanteId`*, `grupoId`*, `tallaId`, `tallaShortId`, `numero`, `genero`, `tipoPrenda`, `disenoId`, `nombreEnPrenda`, `esArquero`, `observaciones` (hasta 500) |
| `PATCH /api/publico/lista/{token}/prendas/{id}` | `tallaId`, `tallaShortId`, `numero`, `genero`, `nombreEnPrenda`, `disenoId`, `tipoPrenda`, `esArquero`, `observaciones` |
| `DELETE /api/publico/lista/{token}/prendas/{id}` | — |
| `POST /api/publico/lista/{token}/excepciones` | `prendaId`*, `atributoId`*, `valorAtributoId`*, `motivo` |
| `PATCH /api/publico/lista/{token}/excepciones/{id}` | `valorAtributoId`, `motivo` |
| `DELETE /api/publico/lista/{token}/excepciones/{id}` | — |
| `POST /api/publico/lista/{token}/personalizaciones` | `prendaId`*, `ubicacionId`*, `contenido`* |
| `PATCH /api/publico/lista/{token}/personalizaciones/{id}` | `ubicacionId`, `contenido` |
| `DELETE /api/publico/lista/{token}/personalizaciones/{id}` | — |
| `POST /api/publico/lista/{token}/confirmar` | Sin cuerpo. Cierra la Lista. Responde `pedido`, `bloque` (`LISTA`), `estado` (`CERRADO`), `canal` (`CLIENTE_ENLACE`), `versionId`. |

Los cambios del cliente solo afectan al pedido del token y quedan registrados como hechos por `CLIENTE_ENLACE`.

**Reglas de interfaz.**

- Un token inválido, vencido, revocado o de otro pedido responde 403, 404 o 410. Muestra una página clara y amable en cada caso ("Este enlace venció", "Este enlace fue reemplazado", "Enlace no encontrado") sin detalles técnicos. Indica que se comuniquen con Sublitex.
- Mientras el enlace esté activo el cliente puede ver su lista, agregar y editar participantes, prendas, excepciones y personalizaciones, ver los mockups y confirmar.
- **Confirmar la lista** la cierra para siempre (hasta que Recepción la reabra) y revoca el enlace: pide confirmación con un texto claro ("Después de confirmar no podrás hacer más cambios").
- Respeta `politicaNumeracion`: en `UNICA` el backend rechaza números repetidos con 409; muestra el mensaje.
- Muestra la fecha en que vence el enlace (`expiraEn`).
- Cada acción debe mostrar su error junto al campo. Evita pantallas en blanco: usa estados de "cargando" y de "guardando".
- Sin sesión, la página no usa `src/lib/auth`. Las funciones de `apiGet` y `apiPost` funcionan sin token (el backend no lo pide en `/api/publico`).
- Cuidado con la privacidad: la página no debe mostrar nada que no venga del endpoint público.

**Dependencia abierta (pregunta 1 del anexo F, bloqueante).** Para agregar una prenda el cliente necesita elegir talla, y para una personalización, ubicación. Esos catálogos (`/api/catalogos/tallas`, `/api/catalogos/ubicaciones`, `/api/catalogos/atributos`) **exigen sesión iniciada** y el cliente no tiene. La lista pública trae `tallaCodigo`, pero no las tallas disponibles por producto, ni los diseños del pedido, ni las ubicaciones compatibles. Hay que decidir con el equipo del backend, antes de construir esa parte, una de estas dos salidas:

1. **Recomendada:** que el backend agregue lecturas públicas con el token del enlace (tallas del producto, ubicaciones compatibles, valores de atributos y diseños del pedido).
2. **Provisional:** que el servidor de Next lea los catálogos usando un usuario técnico de solo lectura, con sus credenciales en variables de entorno del servidor (nunca en el navegador). Es menos limpio y debe aprobarlo el equipo.

Mientras se decide, construye todo lo demás: ver la lista, agregar y editar participantes, editar nombre y número de prendas ya existentes, ver mockups y confirmar.

**Hecho cuando.** Con un enlace emitido por Recepción, el cliente puede ver su lista, editar a sus participantes y confirmar desde un celular; los enlaces inválidos muestran un mensaje claro; no queda código del enlace por grupo.

### 10.6 Archivos que te corresponde reemplazar y borrar

- `src/features/participantes/components/portal/` (`PortalGrupoView.tsx`), `src/features/participantes/actions/portal-grupo.actions.ts`, `src/features/participantes/api/portal-grupo.api.ts` y la ruta `src/app/grupo/`.
- Todo `src/features/nesting/` actual y `src/app/(dashboard)/taller/`.
- De `src/features/pedidos/components/diseno/`: `ProduccionDespachoWorkspace.tsx`, `CargaZipTifs.tsx`, `NestingTelasForm.tsx`, `TelaCardItem.tsx`, `GeneradorMensajeTaller.tsx`, y la ruta `src/app/(dashboard)/pedidos/[id]/diseno/produccion/`.
- `src/features/clientes/`: quitar `actionEliminarCliente` y los campos que no existen.


---

## 11. Anexos

### Anexo A. Quién puede hacer qué (permisos por acción)

Esta tabla es la misma que está en `src/lib/auth/permisos.ts`. El backend es quien decide; la interfaz solo oculta lo que no corresponde.

| Acción (clave en `permisos.ts`) | ADMINISTRADOR | RECEPCIONISTA | DISENO | OPERARIO_PRODUCCION | DESPACHO |
| --- | :-: | :-: | :-: | :-: | :-: |
| Crear pedido (`pedido.crear`) | sí | sí | no | no | no |
| Editar ficha del pedido (`pedido.editar`) | sí | sí | no | no | no |
| Cancelar pedido (`pedido.cancelar`) | sí | sí | no | no | no |
| Entregar pedido (`pedido.entregar`) | no | no | no | no | sí |
| Fijar la fecha del pedido (`pedido.fijarFechaPedido`) | sí | no | no | no | no |
| Avanzar a EN_CONFIGURACION, EN_RECOLECCION, EN_REVISION, EN_DISENO | sí | sí | no | no | no |
| Avanzar a COLA_PRODUCCION | sí | no | sí | no | no |
| Cerrar o reabrir Lista o Diseño (`bloque.cerrar`, `bloque.reabrir`) | sí | sí | no | no | no |
| Acusar recibo de una versión (`bloque.acusar`) | sí | no | sí | sí | no |
| Escribir en la Lista (`lista.escribir`) | sí | sí | no | no | no |
| Enlace del cliente y documentos fuente | sí | sí | no | no | no |
| Escribir en Diseño (`diseno.escribir`) | sí | no | sí | no | no |
| Aprobar o rechazar un mockup (`diseno.revisarMockup`) | sí | sí | no | no | no |
| Ver y escribir Comercial, proformas y pagos | sí | sí | no | no | no |
| Ver tarifas (`tarifas.ver`) | sí | sí | no | no | no |
| Escribir tarifas y catálogos | sí | no | no | no | no |
| Ver entrega (`entrega.ver`) | sí | sí | no | no | sí |
| Guardar datos de entrega (`entrega.guardar`) | sí | sí | no | no | no |
| Guía y clave de recojo (`entrega.guiaYClave`) | sí | sí | no | no | sí |
| Escribir preparación (`preparacion.escribir`) | sí | no | sí | no | no |
| Revisar preparación: observar y aprobar (`preparacion.revisar`) | sí | sí | no | no | no |
| Iniciar y finalizar producción (`produccion.operar`) | **no** | no | no | sí | no |
| Escribir nesting (`nesting.escribir`) | sí | no | sí | sí | no |
| Crear solicitud de cambio | sí | sí | no | no | no |
| Atender solicitud de cambio | sí | sí | sí | sí | sí |
| Crear y editar clientes y contactos | sí | sí | no | no | no |
| Activar o desactivar clientes, verificar representación | sí | no | no | no | no |
| Administrar usuarios (`usuario.administrar`) | sí | no | no | no | no |
| Ver registro de cambios y notificaciones | sí | sí | sí | sí | sí |

Dos sorpresas conocidas: el administrador **no** inicia ni finaliza producción, y **no** confirma entregas.

### Anexo B. Límites de archivos

| Operación | Campo | Tipos admitidos | Máximo |
| --- | --- | --- | --- |
| `POST /api/pedidos/{pedidoId}/documentos-fuente` | `archivo` | PDF, XLSX, XLS, CSV, PNG, JPG, JPEG, WEBP | 20 MB |
| `POST /api/disenos/{id}/versiones` y `PATCH /api/disenos/versiones/{id}/imagen` | `imagen` | PNG, JPG, JPEG, WEBP | 10 MB |
| `POST /api/proformas/{id}/firmar` | `archivo` | PDF | 10 MB |
| `POST /api/pedidos/{pedidoId}/pagos` | `comprobante` (opcional) | PDF, PNG, JPG, JPEG, WEBP | 10 MB |
| `PUT /api/preparaciones/{id}/detalles/{disenoId}` | `preview` (obligatorio la primera vez) | Imagen | 3 MB |
| `POST /api/nestings` | `preview` (opcional) | Imagen | 3 MB |

El backend valida la extensión, el tipo y la firma real del archivo; un archivo ajeno responde 400. Si el almacenamiento no está disponible responde 503. Las descargas devuelven `{ url, expiraEnSegundos }`.

El límite de las acciones del servidor del frontend ya se subió a 25 MB en `next.config.ts`.

### Anexo C. Errores del backend y qué hacer

| Código | Cuándo ocurre | Qué hace la pantalla |
| --- | --- | --- |
| 400 | Dato inválido o precondición no cumplida. El mensaje puede ser un arreglo con un texto por campo. | Mostrar cada texto junto al campo correspondiente. |
| 401 | Sin sesión, token vencido o cuenta desactivada. | Ir a `/sesion/expirada` (el proxy y `loadData` ya lo hacen; en acciones usa `sesionExpirada`). |
| 403 | El rol no permite la operación. | Mostrar "No tienes permiso". Conservar la sesión. |
| 404 | No existe, o es de otro pedido. | Mensaje claro. |
| 409 | El estado actual no admite la operación: bloque cerrado, pedido terminal, duplicado, saldo, regla de la base. | Mostrar el texto de la regla tal cual (viene en español). Si es un bloque cerrado, ofrecer reabrir con motivo. |
| 410 | Enlace del cliente vencido (portal). | Página amable en el portal. |
| 429 | Demasiados intentos de login (5 por minuto) o límite general (120 por minuto). | Pedir esperar un minuto. |
| 500 con código tipo `P2xxx` | Error de base de datos no previsto. | Mensaje genérico. No mostrar detalles. |
| 503 | Almacenamiento de archivos no disponible. | "Los archivos no están disponibles por el momento." |
| 0 (interno) | El frontend no pudo conectar con el backend. | "No se pudo conectar con el servidor." |

### Anexo D. Lista de verificación antes de subir un cambio

Marca cada punto. Si algo falla, no subas.

- [ ] `npm run lint` da 0 errores y **no agregué avisos nuevos**.
- [ ] `npm run typecheck` da 0 errores.
- [ ] `npm run build` termina bien.
- [ ] Probé en el navegador con el backend corriendo: camino feliz, un error de validación, un 409 y un 403.
- [ ] Probé con el rol que sí puede y con uno que no; el enlace del menú aparece solo para quien corresponde.
- [ ] Revisé la pantalla en ancho de celular.
- [ ] No envío campos que el backend no declara.
- [ ] Los importes se muestran como texto, sin `parseFloat`.
- [ ] No importé de otra feature (`grep -rn "@/features/" src` solo muestra `src/app` y la propia feature).
- [ ] No toqué archivos de otra persona. Si lo hice, tengo su permiso y va en un commit aparte.
- [ ] Marqué `listo: true` en `menus.ts` solo en mis pantallas y borré mis líneas `legado`.
- [ ] Agregué mis redirecciones en `redirecciones.ts`.
- [ ] Borré los archivos viejos que reemplazaron mis pantallas (solo los de mi lista).
- [ ] No subí contraseñas, tokens ni archivos `.env`.
- [ ] Los textos están en español y sin errores de ortografía.

### Anexo E. Decisiones ya tomadas en la base

Para que nadie las vuelva a discutir sin necesidad:

1. Se mantiene `[id]` como nombre del parámetro de la ruta del pedido (no se renombra a `[pedidoId]`). Cambiarlo no cambia la dirección pública y obligaría a tocar muchas carpetas.
2. No se construye `/inicio` ni "Mi trabajo": la guía del backend indica que no hay consultas globales. La raíz sigue llevando a `/pedidos`.
3. Las rutas de administración y de registro de cambios se mueven (`/administracion/usuarios`, `/administracion/catalogos`, `/administracion/tarifas`, `/registro-cambios`, `/taller/nestings`). Las rutas viejas se redirigen y el menú muestra la línea `legado` hasta que exista la nueva.
4. El token de sesión no se renueva (el backend no ofrece renovación). Al vencer, la persona vuelve a iniciar sesión y regresa a donde estaba.
5. La cookie de sesión dura lo mismo que el token (24 horas).
6. El control de acceso en el proxy comprueba que el token exista y no haya vencido, pero **no** verifica su firma. La validez real la decide el backend en cada llamada.
7. Los permisos en pantalla salen de `permisos.ts`; no se deben escribir comprobaciones de rol sueltas en los componentes.
8. Los catálogos se leen siempre con `src/lib/catalogos/api.ts` (convierte la respuesta del backend al formato que usa la interfaz).
9. `GET /api/tipos-producto` es un alias de `GET /api/catalogos/tipos-producto`. Se usa siempre el segundo.
10. En pedidos no hay totales de prendas ni métricas; no se calculan en el navegador.

### Anexo F. Preguntas abiertas

Cada una dice a quién se le pregunta y qué se hace mientras tanto. Cuando se resuelvan, anota la respuesta aquí.

| N.º | Pregunta | A quién | Qué hacer mientras tanto |
| --- | --- | --- | --- |
| 1 | **Bloqueante para el Portal.** El cliente no tiene sesión y los catálogos (tallas por producto, ubicaciones, atributos) exigen sesión. ¿El backend puede ofrecer lecturas públicas con el token del enlace (tallas, ubicaciones compatibles, valores de atributo y diseños del pedido)? | Equipo del backend | Persona 4 construye el resto del portal (ver 10.5). |
| 2 | `GET /api/auth` es solo para administrador. ¿Habrá un listado reducido (id, nombre, rol) para que Recepción elija diseñadores al crear un pedido? | Equipo del backend | Recepción no ve el selector de diseñadores. |
| 3 | Cuando un administrador cambia la contraseña de otra persona, ¿se exige `currentPassword`? El contrato lo marca obligatorio. | Equipo del backend | Probarlo y pedirlo en el formulario si el backend lo exige. |
| 4 | ¿`POST /documentos-fuente` acepta un campo `nota` junto al archivo? Hoy la respuesta trae `nota`, pero el cuerpo no está descrito. | Equipo del backend | Subir solo el archivo. |
| 5 | Un HEX calculado desde CMYK es aproximado. El backend no guarda esa marca. ¿Se acepta mostrarla solo en pantalla? | Equipo del backend y negocio | Mostrarla en pantalla mientras la persona no confirme el valor. |
| 6 | El portal necesita la lista de diseños del pedido para elegir diseño al agregar una prenda; la respuesta pública solo trae el diseño de cada prenda. ¿Cómo se obtiene? | Equipo del backend | Permitir solo editar prendas existentes. |
| 7 | `GET /api/pedidos/{pedidoId}/entrega` cuando aún no hay datos: ¿responde 404 o un objeto vacío? | Probar con el backend | Tratar ambos casos como "formulario vacío". |
| 8 | Equivalencia de estados del Excel de ventas (COTIZANDO, MOCKUP, CONFECCIÓN, etc.) con los diez estados del pedido. | Negocio y producción | No se implementa importación de estados. |
| 9 | Notificación de enlace expirado: se genera cuando Recepción consulta las notificaciones. ¿Se acepta ese comportamiento o hace falta un temporizador? | Negocio | Mostrarlas al abrir la pantalla de notificaciones. |

### Anexo G. Mapa de lo que se borra, por persona

Cuando tu reemplazo funcione, **y solo entonces**, borra lo tuyo de esta lista.

| Persona | Rutas viejas | Archivos viejos |
| --- | --- | --- |
| 1 | `/pedidos/[id]/estado`, `/usuarios`, `/auditoria` (se mueven) | `PedidoEstadoActions.tsx`, `BitacoraCambios.tsx`, `ModalRegistrarBitacora.tsx`, `bitacora.api.ts`, `bitacora.actions.ts`, `BloqueCard.tsx`, `ModalReabrirBloque.tsx` (según se rehagan), `actionCrearCliente` de `pedidos.actions.ts`, `deleteUsuario` y `actionEliminarUsuario`, `src/components/layout/Sidebar.tsx` (ya borrado en la base) |
| 2 | `/pedidos/[id]/participantes`, `/prendas`, `/proforma` | Ver 8.13 |
| 3 | `/pedidos/[id]/mockup`, `/pedidos/[id]/diseno`, `api/pedidos/[id]/export-diseno` | Ver 9.9 |
| 4 | `/pedidos/[id]/diseno/produccion`, `/taller`, `/grupo/[token]`, `/catalogos` (se mueve) | Ver 10.6 |

