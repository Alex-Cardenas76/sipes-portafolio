```mermaid
erDiagram
    CLIENTE ||--|{ CLIENTE_CONTACTO : tiene
    CLIENTE ||--o{ PEDIDO : realiza
    CLIENTE_CONTACTO o|--o{ PEDIDO : contacto_del_pedido

    CLIENTE {
        string id PK
        string tipo
        string tipoDocumento
        string numeroDocumento UK
        string nombreFacturacion
        string nombreComercial
        string direccion
        string distrito
        string provincia
        string departamento
        string observaciones
        boolean activo
        datetime creadoEn
        datetime actualizadoEn
    }

    CLIENTE_CONTACTO {
        string id PK
        string clienteId FK
        string nombreCompleto
        string cargo
        string email
        string telefono
        string tipoDocumento
        string numeroDocumento
        boolean esPrincipal
        boolean esRepresentanteLegal
        datetime representacionVerificadaEn
        string representacionVerificadaPorId
        boolean recibeComprobante
        datetime creadoEn
        datetime actualizadoEn
    }

    PEDIDO {
        string id PK
        string clienteId FK
        string contactoClienteId FK "opcional; contacto del mismo cliente"
    }
```


# Registro de clientes: propuesta para el MVP

Estado: decisión de negocio incorporada al paquete de diseño `Z_Nuevo`; todavía no aplicada al backend actual ni a una base de datos operativa.

Este documento explica qué debe hacer el sistema al registrar un cliente. El registro crea una fila en CLIENTE y una o más filas relacionadas en CLIENTE_CONTACTO.

El cliente es quien contrata o realiza un pedido. El módulo Clientes es independiente del módulo Pedidos: es Pedido quien referencia a Cliente y, opcionalmente, a uno de sus contactos. DATOS_FACTURACION_PEDIDO y AUTORIZACION_ENTREGA quedan fuera del MVP.

## Reglas comunes

En todos los tipos se registra:

- Tipo de cliente.
- Tipo y número de documento.
- Nombre del cliente o razón social.
- Dirección y ubicación, si se conocen.
- Observaciones, si existen.
- Al menos un medio de contacto: teléfono o correo.

Cada contacto se guarda en CLIENTE_CONTACTO, no dentro de una columna de CLIENTE. Esto permite que una institución tenga varios responsables.

| Tipo de cliente | Documento permitido | Nombre guardado en nombreFacturacion | Contactos |
| --- | --- | --- | --- |
| Particular | DNI | Nombre completo de la persona | Se genera un contacto principal con su mismo nombre |
| Empresa | RUC | Razón social | Uno o más representantes o coordinadores |
| Colegio | RUC | Razón social del colegio | Director, delegado, tesorero u otros responsables |
| Club | RUC | Razón social o nombre institucional | Uno o más responsables |
| Promoción | DNI o RUC | Nombre de la persona o razón social, según documento | Uno o más delegados o responsables |

## 1. Cliente particular

Se usa cuando una persona compra o contrata a título personal.

El formulario muestra:

- DNI obligatorio, de 8 dígitos.
- Nombre completo obligatorio.
- Teléfono o correo obligatorio.
- Dirección, distrito, provincia, departamento y observaciones opcionales.

Al guardar:

1. Se crea un CLIENTE con tipo igual a PARTICULAR y tipoDocumento igual a DNI.
2. El sistema crea automáticamente un CLIENTE_CONTACTO.
3. Ese contacto usa el mismo nombre del cliente, queda marcado como contacto principal y conserva su teléfono y correo.

No se pide el nombre dos veces porque cliente y contacto son la misma persona en este caso.

## 2. Empresa

Se usa cuando quien contrata es una empresa formal.

El formulario muestra:

- RUC obligatorio, de 11 dígitos.
- Razón social obligatoria en nombreFacturacion.
- Nombre comercial opcional en nombreComercial.
- Dirección y observaciones opcionales.
- Uno o más contactos: nombre, cargo, teléfono y/o correo.

Al guardar:

1. Se crea un CLIENTE con tipo igual a EMPRESA y tipoDocumento igual a RUC.
2. Se crea una fila CLIENTE_CONTACTO por cada representante, delegado o coordinador registrado.
3. Uno de los contactos debe quedar marcado como principal.

Ejemplo: el cliente puede ser Adidas Perú S.A.C. y el contacto principal puede ser David Pérez, cargo Delegado.

Una empresa no puede registrarse con DNI.

## 3. Colegio

Se usa cuando el cliente es una institución educativa formal.

El formulario se comporta igual que para Empresa:

- RUC obligatorio, de 11 dígitos.
- Razón social del colegio obligatoria.
- Nombre comercial opcional, si se usa una denominación corta.
- Uno o más contactos.

Al guardar:

1. Se crea un CLIENTE con tipo igual a COLEGIO y tipoDocumento igual a RUC.
2. Se crean los contactos del colegio: director, administrador, profesor, delegado de padres, etc.
3. Uno se marca como principal.

Un colegio no se registra con DNI, porque la institución se identifica mediante RUC. El DNI corresponde a sus personas de contacto, no al colegio.

## 4. Club

Para el MVP, un club solo se registra como CLIENTE de tipo CLUB si tiene RUC.

- RUC de 11 dígitos.
- Razón social o nombre institucional.
- Uno o más directivos, delegados o responsables.

El resultado es un CLIENTE con tipo igual a CLUB y tipoDocumento igual a RUC. Si el equipo no tiene RUC, la persona que contrata se registra como cliente PARTICULAR con su DNI; el nombre del equipo se guarda en el pedido o en el grupo, no como otro cliente CLUB.

## 5. Promoción

Una promoción también puede ser coordinada por una persona o tener una organización formal. Por ello permite DNI o RUC.

### Promoción con DNI

Se usa, por ejemplo, cuando un delegado de la promoción realiza el pedido.

- DNI de 8 dígitos.
- Nombre completo del delegado responsable.
- Teléfono o correo.

### Promoción con RUC

Se usa solo si la promoción está representada por una entidad que cuenta con RUC.

- RUC de 11 dígitos.
- Razón social de la entidad.
- Contactos o delegados responsables.

En ambos casos, el valor de tipo permanece como PROMOCION; solo cambia la identidad documental utilizada.

## Contacto elegido para un pedido

Cuando se crea un PEDIDO, se selecciona un CLIENTE y, si se desea, uno de sus CLIENTE_CONTACTO para coordinar ese pedido. Para un cliente particular se puede proponer automáticamente su contacto principal, sin volver a pedir el nombre.

El backend debe verificar que el contacto seleccionado pertenezca al mismo cliente del pedido. Un contacto de otro cliente nunca puede asociarse al pedido, aunque se envíe directamente a la API. El módulo Clientes administra los contactos; es el módulo Pedidos el que los consulta y guarda la referencia opcional.

## Datos de contacto

CLIENTE_CONTACTO representa a las personas con las que SIPES se comunica. Sus campos tienen este propósito:

| Campo | Uso |
| --- | --- |
| nombreCompleto | Nombre de la persona responsable |
| cargo | Función: delegado, director, tesorero, representante, etc. |
| email | Correo para coordinación y comunicaciones |
| telefono | Celular o teléfono para coordinación |
| tipoDocumento | Documento de identidad del contacto, normalmente DNI; es opcional |
| numeroDocumento | Número del documento del contacto; se registra junto con su tipo |
| esPrincipal | Identifica al contacto principal del cliente |
| esRepresentanteLegal | Indica que el contacto fue registrado como representante legal |
| representacionVerificadaEn | Fecha en la que SIPES verificó su facultad de representación; puede quedar vacía |
| representacionVerificadaPorId | Usuario de SIPES que realizó esa verificación; puede quedar vacío |
| recibeComprobante | Preferencia de contacto para comunicaciones o comprobantes si esa función se implementa después; no crea datos de facturación en este MVP |

Un cliente puede conservar varios contactos. Esto evita perder el historial si cambia el delegado o si se necesita contactar a otra persona.

### DNI del contacto y representación legal

El RUC identifica a la empresa, colegio o institución. El DNI identifica a la persona con la que SIPES habla o que actúa a nombre de esa entidad. Por eso el DNI del representante se guarda en CLIENTE_CONTACTO, no reemplaza el RUC guardado en CLIENTE.

El DNI del contacto es opcional para un contacto normal. Se solicita cuando SIPES necesita identificar a la persona, por ejemplo, si firma, autoriza o recoge mercadería.

Tener el DNI no prueba por sí solo que la persona sea representante legal. Por ello:

- esPrincipal significa que es el contacto preferido para coordinar; no significa representación legal.
- esRepresentanteLegal solo debe marcarse si el cliente declara esa condición.
- La representación queda verificada únicamente cuando SIPES registra representacionVerificadaEn y quién la verificó. Mientras esos campos estén vacíos, el sistema no debe asumir que la persona tiene facultades legales.

Ejemplo para una empresa:

1. CLIENTE guarda el RUC y la razón social de la empresa.
2. CLIENTE_CONTACTO guarda a David Pérez, su cargo, teléfono y DNI.
3. David puede ser el contacto principal sin ser representante legal.
4. Solo si se verifica su condición se marca esRepresentanteLegal.

## Validaciones obligatorias

El frontend debe orientar al usuario y el backend debe repetir las mismas reglas:

1. PARTICULAR solo acepta DNI de 8 dígitos.
2. EMPRESA solo acepta RUC de 11 dígitos.
3. COLEGIO solo acepta RUC de 11 dígitos.
4. CLUB solo acepta RUC de 11 dígitos. PROMOCION acepta DNI de 8 dígitos o RUC de 11 dígitos.
5. Debe existir al menos un CLIENTE_CONTACTO.
6. Cada contacto debe tener, como mínimo, teléfono o correo.
7. Para Empresa, Colegio, Club y Promoción, cada contacto debe tener nombre completo.
8. Debe existir exactamente un contacto principal por cliente.
9. Si un contacto tiene tipoDocumento, también debe tener numeroDocumento, y viceversa.
10. Si el documento del contacto es DNI, debe tener 8 dígitos.
11. esRepresentanteLegal no se debe considerar verificado si representacionVerificadaEn y representacionVerificadaPorId están vacíos.
12. Si un pedido elige contactoClienteId, ese contacto debe pertenecer al mismo clienteId del pedido.

La validación en el navegador mejora la experiencia, pero la validación en backend es indispensable para impedir registros incoherentes enviados fuera del formulario.
