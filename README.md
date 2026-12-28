# SIPES — Sistema de Información y Pedidos para Sublitex

SIPES es una aplicación web desarrollada para Sublitex, una empresa dedicada a la confección de prendas sublimadas. El sistema centraliza la gestión de los pedidos y acompaña su recorrido desde la atención al cliente hasta la producción y la entrega.

El proyecto llegó a producción. Este repositorio reúne el backend y el frontend en una versión preparada para su presentación.

## ¿Qué problema aborda?

Un pedido de prendas personalizadas reúne información comercial y operativa: datos del cliente, cantidades, participantes, tallas, diseños, costos y fechas de entrega. Además, distintas áreas necesitan consultar y actualizar esa información durante el proceso.

SIPES reúne estos datos en un mismo sistema para facilitar el seguimiento de cada pedido, la coordinación entre áreas y la consulta de su historial. Cada prenda forma parte del detalle del pedido, con sus características y personalizaciones.

## ¿Qué permite hacer?

- **Clientes y usuarios:** gestionar clientes, contactos, cuentas del personal y acceso según el rol.
- **Pedidos:** registrar pedidos y consultar su información, estado y avance.
- **Prendas:** organizar grupos y participantes, registrar tallas y personalizaciones, y realizar carga masiva de información.
- **Diseño:** administrar diseños, sus versiones y archivos relacionados con el pedido.
- **Área comercial:** gestionar costos, proformas, confirmaciones y pagos, con generación de documentos PDF.
- **Participación del cliente:** compartir un enlace para completar información de la lista de prendas.
- **Operaciones:** dar seguimiento a la preparación, producción, despacho y entrega.
- **Trazabilidad:** consultar notificaciones e historial de cambios.
- **Configuración:** administrar catálogos, atributos, tallas y tarifas.

## Arquitectura

SIPES separa la interfaz web de la API. El servidor de Next.js renderiza las páginas y centraliza las llamadas HTTP a NestJS. La API valida las solicitudes, aplica las reglas de negocio y coordina el acceso a la base de datos, los archivos y el correo.

```text
Navegador · interfaz React
    ↕ páginas y acciones
Servidor Next.js · renderizado, sesión y cliente HTTP
    ↕ API REST
Servidor NestJS · controladores, validación y servicios
    ├── Prisma Client → Supabase Database
    ├── Supabase Storage → archivos privados
    └── Brevo → correo transaccional
```

### Backend · Node.js, NestJS y TypeScript

NestJS organiza la API en módulos de núcleo comercial, operación de prendas, diseño, taller y producción, y auditoría. Los controladores definen las rutas y reciben los datos de entrada. Los DTO y la validación global comprueban esos datos antes de que los servicios apliquen las reglas de negocio y coordinen la persistencia o las integraciones.

NestJS emite el **JWT** al iniciar sesión y verifica el token y los permisos de rol en las rutas protegidas. **Swagger** expone el contrato de la API en desarrollo mediante `/api/docs`. [Configuración de la API](SIPES/Backend/src/main.ts) · [Módulo principal](SIPES/Backend/src/app.module.ts)

### Frontend · Next.js, React y TypeScript

**Next.js App Router** organiza las rutas y los layouts, mientras que **React** implementa las vistas y sus interacciones. Las páginas de servidor consultan la API para cargar datos y las **Server Actions** canalizan los cambios que envían los formularios. Next.js guarda el token de sesión en una cookie `HttpOnly` y el cliente HTTP del servidor lo añade como credencial Bearer en las solicitudes autenticadas a NestJS.

El cliente HTTP unifica la conexión y el manejo de errores. **openapi-typescript** genera los tipos de TypeScript a partir del contrato **OpenAPI** para que el frontend pueda usar las estructuras de la API. [Cliente HTTP](SIPES-FRONTEND/src/lib/api/http.ts) · [Rutas del frontend](SIPES-FRONTEND/src/app)

### Base de datos · Supabase Database y Prisma ORM

**Supabase Database** es el servicio de base de datos que usa SIPES. Allí se guardan clientes, pedidos, prendas, costos, pagos y registros de auditoría. El backend se conecta a la base de Supabase mediante **Prisma Client**. Prisma define los modelos y sus relaciones en `schema.prisma`, permite hacer consultas y escrituras tipadas y registra los cambios del esquema mediante migraciones.

Las migraciones también incluyen funciones y triggers para proteger reglas como las transiciones del pedido y el cierre de bloques. Al cerrar un bloque, el sistema guarda una versión de sus datos para conservar el estado de la lista, el diseño o la información comercial en ese momento.

### Archivos · Supabase Storage

El backend guarda documentos fuente, mockups de diseño, documentos comerciales y recursos de taller en **buckets privados**. La base de datos conserva las referencias a esos archivos. Para consultar o descargar un archivo autorizado, la API genera una URL firmada con vigencia limitada.

### Correo transaccional · Brevo

El backend usa la API de **Brevo** para enviar invitaciones al personal, correos de recuperación de contraseña y mensajes de verificación o cambio de correo. SIPES genera los enlaces y valida su uso en la aplicación. Brevo se encarga de entregar los mensajes.

## Herramientas y pruebas

El frontend usa **React PDF** para generar proformas y confirmaciones, y **SheetJS** para leer archivos de Excel en la carga masiva. El backend usa **Jest** y cuenta con pruebas de integración contra una base de datos de prueba aislada. El frontend usa **ESLint** y la comprobación de tipos de **TypeScript**. Ambos proyectos incluyen archivos **Docker** y configuraciones de **GitHub Actions**.

## Estructura del repositorio

```text
.
├── SIPES/                 # Backend, esquema de datos y documentación técnica
│   └── Backend/           # Aplicación NestJS, Prisma y pruebas
└── SIPES-FRONTEND/        # Aplicación web Next.js
```

## Ejecución local

El backend requiere Node.js y una conexión a una base de desarrollo en Supabase mediante `DATABASE_URL`. Los flujos con archivos requieren configurar Supabase Storage y el envío de correos requiere una cuenta de Brevo configurada. El frontend usa `SIPES_API_URL` para apuntar a la API, que escucha por defecto en `http://localhost:3001`.

Consulta la documentación de cada aplicación para ver sus requisitos y comandos.
