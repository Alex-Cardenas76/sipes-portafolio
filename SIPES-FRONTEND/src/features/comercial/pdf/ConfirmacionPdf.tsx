/* eslint-disable jsx-a11y/alt-text */
import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import type { DocumentoConfirmacion } from "../api/confirmaciones.api";
import { dinero, fechaLarga, porcentaje } from "./formato";
import { GRIS_TEXTO, NAVY, ROJO } from "./tema";

const BORDE_CUADRO = "#777777";
const BORDE_FILA = "#C7C7C7";
const FONDO_ENCABEZADO = "#555555";
const FONDO_ETIQUETA = "#DEDEDE";
const FONDO_REGISTRO = "#F4F4F4";

const estilos = StyleSheet.create({
  pagina: { fontFamily: "Inter", fontSize: 10, color: GRIS_TEXTO, padding: "36 45 48" },
  cabecera: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  encabezadoPedido: { flex: 1 },
  titulo: { color: ROJO, fontSize: 21, fontWeight: 900 },
  proyecto: { color: NAVY, fontSize: 16, fontWeight: 700, marginTop: 5 },
  logo: { width: 130, height: 24 },
  referencia: { marginTop: 11, color: NAVY, fontSize: 9 },
  seccion: { marginTop: 13 },
  seccionTitulo: { color: NAVY, fontSize: 12, fontWeight: 700, marginBottom: 5 },
  cuadro: { borderWidth: 0.9, borderColor: BORDE_CUADRO },
  cuadroTitulo: { backgroundColor: FONDO_ENCABEZADO, color: "#FFFFFF", padding: "5 8", fontSize: 11, fontWeight: 700, borderBottomWidth: 0.9, borderBottomColor: BORDE_CUADRO },
  dato: { flexShrink: 0, flexDirection: "row", backgroundColor: FONDO_REGISTRO, borderBottomWidth: 0.65, borderBottomColor: BORDE_FILA },
  etiqueta: { width: 125, backgroundColor: FONDO_ETIQUETA, padding: "5 8", color: "#252525", fontWeight: 700, borderRightWidth: 0.65, borderRightColor: BORDE_FILA },
  importe: { width: 90, padding: "5 8", color: NAVY, fontWeight: 600, textAlign: "right", borderLeftWidth: 0.65, borderLeftColor: BORDE_FILA },
  valor: { flex: 1, padding: "5 8" },
  totales: { flexDirection: "row", backgroundColor: FONDO_ETIQUETA },
  total: { flex: 1, padding: 8 },
  totalSeparado: { borderLeftWidth: 0.65, borderLeftColor: BORDE_FILA },
  notaPago: { padding: "4 8", borderTopWidth: 0.65, borderTopColor: BORDE_FILA, fontSize: 9 },
  monto: { fontSize: 12, color: NAVY, fontWeight: 700, marginTop: 3 },
  nota: { fontSize: 9, marginTop: 4, lineHeight: 1.4 },
  ficha: { flexShrink: 0, flexDirection: "row", alignItems: "center", gap: 14, padding: 8, marginBottom: 5, backgroundColor: "#F1F5F9" },
  fichaTexto: { flex: 1 },
  mockup: { width: 125, height: 86, objectFit: "contain" },
  nombreDiseno: { fontWeight: 700, color: NAVY, marginBottom: 3 },
  inicioTabla: { flexShrink: 0, marginTop: 8 },
  encabezadoTabla: { flexDirection: "row", flexShrink: 0, backgroundColor: FONDO_ENCABEZADO, color: "#FFFFFF", fontWeight: 700 },
  fila: { flexDirection: "row", flexShrink: 0, backgroundColor: FONDO_REGISTRO, borderTopWidth: 1, borderTopColor: "#FFFFFF" },
  celda: { padding: "5 6", fontSize: 9 },
  detalle: { fontSize: 8, marginTop: 2 },
  pie: { position: "absolute", left: 45, right: 45, bottom: 20, flexDirection: "row", justifyContent: "space-between", fontSize: 8 },
  marca: { position: "absolute", top: 340, left: 0, right: 0, alignItems: "center", transform: "rotate(-30deg)", opacity: 0.09 },
  marcaTexto: { fontSize: 76, fontWeight: 900 },
});

const ETIQUETA_CANAL = { WHATSAPP: "WhatsApp", LLAMADA: "Llamada", PRESENCIAL: "Presencial", OTRO: "Otro" } as const;
const MODALIDAD: Record<string, string> = {
  RECOJO_EN_LOCAL: "Recojo en local",
  ENVIO_LOCAL: "Envío local",
  ENVIO_PROVINCIA: "Envío a provincia",
  ENVIO_A_PROVINCIA: "Envío a provincia",
};
const COLUMNAS = [
  { titulo: "Talla", ancho: "17%" },
  { titulo: "Nombre", ancho: "21%" },
  { titulo: "N.º", ancho: "8%" },
  { titulo: "Producto", ancho: "26%" },
  { titulo: "Corte", ancho: "15%" },
  { titulo: "Género", ancho: "13%" },
];

type Fila = DocumentoConfirmacion["listaNominal"][number]["filas"][number];
type Diseno = DocumentoConfirmacion["grupos"][number]["disenos"][number];

function Seccion({ titulo, children, nuevaPagina = false }: { titulo: string; children: ReactNode; nuevaPagina?: boolean }) {
  return (
    <View style={estilos.seccion} break={nuevaPagina}>
      <Text style={estilos.seccionTitulo} minPresenceAhead={38}>{titulo}</Text>
      {children}
    </View>
  );
}

function Cuadro({ titulo, children, compacto = true }: { titulo: string; children: ReactNode; compacto?: boolean }) {
  return (
    <View style={[estilos.seccion, estilos.cuadro]} wrap={!compacto}>
      <Text style={estilos.cuadroTitulo} minPresenceAhead={28}>{titulo}</Text>
      {children}
    </View>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string | null }) {
  if (!valor) return null;
  return (
    <View style={estilos.dato} wrap={false}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <Text style={estilos.valor}>{valor}</Text>
    </View>
  );
}

function ResumenPago({ precios }: { precios: DocumentoConfirmacion["precios"] }) {
  const hayPagos = Number(precios.pagado) > 0;
  return (
    <Cuadro titulo="Resumen de pago" compacto={false}>
      {precios.lineas.map((linea, indice) => (
        <View key={indice} style={estilos.dato} wrap={false}>
          <Text style={estilos.valor}>{linea.descripcion} · {linea.cantidad} × {dinero(linea.precioUnitario)}</Text>
          <Text style={estilos.importe}>{dinero(linea.subtotal)}</Text>
        </View>
      ))}
      <View style={estilos.totales} wrap={false}>
        <Monto etiqueta="Total" valor={precios.total} primero />
        {hayPagos ? (
          <>
            <Monto etiqueta="Pagado a la fecha" valor={precios.pagado!} />
            {precios.saldoPorPagar !== null && <Monto etiqueta="Pendiente de pago" valor={precios.saldoPorPagar} />}
          </>
        ) : (
          <>
            <Monto etiqueta={`Adelanto requerido (${porcentaje(precios.porcentajeAdelanto)})`} valor={precios.inicial} />
            <Monto etiqueta="Saldo después del adelanto" valor={precios.saldo} />
          </>
        )}
      </View>
      {hayPagos && Number(precios.adelantoPendiente) > 0 && <Text style={estilos.notaPago}>Adelanto pendiente: {dinero(precios.adelantoPendiente!)}</Text>}
      {Number(precios.excedente) > 0 && <Text style={estilos.notaPago}>Excedente pagado: {dinero(precios.excedente!)}</Text>}
    </Cuadro>
  );
}

function Monto({ etiqueta, valor, primero = false }: { etiqueta: string; valor: string; primero?: boolean }) {
  return <View style={primero ? estilos.total : [estilos.total, estilos.totalSeparado]}><Text>{etiqueta}</Text><Text style={estilos.monto}>{dinero(valor)}</Text></View>;
}

function requiereContinuacion(filas: Fila[]) {
  // Reserva altura para textos que ocupen varias líneas en columnas angostas.
  const lineas = filas.reduce((total, fila) => total + Math.max(
    1,
    Math.ceil(fila.nombre.length / 15),
    Math.ceil(fila.prenda.length / 16) + (fila.detalles ?? []).reduce((suma, detalle) =>
      suma + Math.max(1, Math.ceil(detalle.length / 16)), 0),
    Math.ceil((fila.corte?.length ?? 0) / 10),
  ), 0);
  return lineas > 20;
}

function TablaDiseno({ nombre, filas, repetirEncabezado = false }: { nombre: string; filas: Fila[]; repetirEncabezado?: boolean }) {
  const renglones = filas.map((fila, indice) => {
    const valores = [
      fila.tallaShort ? `${fila.talla} - Short ${fila.tallaShort}` : fila.talla,
      fila.nombre, fila.numero, fila.prenda, fila.corte ?? "—",
      fila.genero === "DAMA" ? "Dama" : fila.genero === "CABALLERO" ? "Caballero" : "Sin especificar",
    ];
    return (
      <View key={indice} style={estilos.fila} wrap={false}>
        {COLUMNAS.map((columna, posicion) => (
          <View key={columna.titulo} style={[estilos.celda, { width: columna.ancho }]}>
            <Text>{valores[posicion]}</Text>
            {columna.titulo === "Producto" && fila.detalles?.map((detalle, indiceDetalle) =>
              <Text key={indiceDetalle} style={estilos.detalle}>{detalle}</Text>)}
          </View>
        ))}
      </View>
    );
  });
  return (
    <View wrap={repetirEncabezado}>
      <View style={estilos.inicioTabla} wrap={false} fixed={repetirEncabezado}>
        <Text style={estilos.nombreDiseno}>{nombre}</Text>
        <View style={estilos.encabezadoTabla}>
          {COLUMNAS.map((columna) =>
            <Text key={columna.titulo} style={[estilos.celda, { width: columna.ancho }]}>{columna.titulo}</Text>)}
        </View>
      </View>
      {renglones}
    </View>
  );
}

function FichaDiseno({ diseno, imagen }: { diseno: Diseno; imagen?: string | null }) {
  return (
    <View style={estilos.ficha} wrap={false}>
      {imagen && <Image src={imagen} style={estilos.mockup} />}
      <View style={estilos.fichaTexto}>
        <Text style={estilos.nombreDiseno}>{diseno.nombre}</Text>
        {diseno.configuracion?.map(({ etiqueta, valor }) => (
          <Text key={etiqueta} style={estilos.nota}>{valor.toLowerCase() === "sí" || valor.toLowerCase() === "si" ? etiqueta : `${etiqueta} · ${valor}`}</Text>
        ))}
        {!imagen && <Text style={estilos.nota}>{diseno.versionId ? "Imagen no disponible" : "Sin versión aprobada"}</Text>}
      </View>
    </View>
  );
}

interface ConfirmacionPdfProps {
  documento: DocumentoConfirmacion;
  origen: string;
  imagenes?: Record<string, string | null>;
  mostrarMarcaBorrador: boolean;
}

export function ConfirmacionPdf({ documento, origen, imagenes = {}, mostrarMarcaBorrador }: ConfirmacionPdfProps) {
  const { precios, detalles, entrega, firma, listaNominal } = documento;
  const proyectoDelTitulo = documento.titulo.match(/^CONFIRMACIÓN PEDIDO - (.+)$/i)?.[1]?.trim();
  const nombreProyecto = documento.nombreProyecto?.trim() ||
    (proyectoDelTitulo !== documento.codigoPedido ? proyectoDelTitulo : undefined);
  const disenos = new Map<string, Diseno>();
  for (const grupo of documento.grupos) {
    for (const diseno of grupo.disenos) disenos.set(diseno.disenoId, diseno);
  }
  const hayConfiguracion = [...disenos.values()].some((diseno) => diseno.configuracion?.length);
  const destino = [entrega.lugar, entrega.distrito, entrega.provincia, entrega.departamento].filter(Boolean).join(" · ");
  const hayEntrega = Boolean(entrega.modalidad || entrega.persona || entrega.telefono || destino || entrega.agenciaDestino || entrega.referencia);
  const total = documento.cantidad.totales?.totalAPreparar;
  const cantidad = `${total ? `${total} prendas · ` : ""}${documento.cantidad.texto}`;
  const paginasPorDiseno = listaNominal.some((bloque) => requiereContinuacion(bloque.filas));
  const notaPrendas = "Verifica el nombre que irá impreso en cada prenda.";
  const piePagina = (
    <>
      <View style={estilos.pie} fixed>
        <Text>{documento.codigoPedido} · Versión {documento.version}</Text>
        <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
      </View>
      {mostrarMarcaBorrador && <View style={estilos.marca} fixed><Text style={estilos.marcaTexto}>BORRADOR</Text></View>}
    </>
  );
  const aceptacion = (
    <Cuadro titulo="Aceptación del cliente">
      {!firma && (
        <View style={estilos.dato}>
          <Text style={estilos.valor}>
            Revisa las prendas, los diseños y el importe. Envía por WhatsApp tu nombre completo y DNI, e indica que aceptas la versión {documento.version} del pedido {documento.codigoPedido}.
          </Text>
        </View>
      )}
      <Dato etiqueta="Nombre completo" valor={firma ? firma.nombre : "________________________________"} />
      <Dato etiqueta="DNI" valor={firma ? firma.dni : "________________"} />
      {firma && (
        <>
          <Dato etiqueta="Fecha de aceptación" valor={fechaLarga(firma.fechaAceptacion ?? firma.firmadaEn)} />
          <Dato etiqueta="Canal" valor={firma.canalAceptacion ? ETIQUETA_CANAL[firma.canalAceptacion] : null} />
        </>
      )}
    </Cuadro>
  );

  return (
    <Document title={documento.titulo} author="SubliteX">
      <Page size="A4" style={estilos.pagina}>
        <View style={estilos.cabecera}>
          <Text style={[estilos.encabezadoPedido, estilos.titulo]}>Confirmación del pedido</Text>
          <Image src={`${origen}/logo-sublitex-rojo.png`} style={estilos.logo} />
        </View>
        {nombreProyecto && <Text style={estilos.proyecto}>{nombreProyecto}</Text>}
        <Text style={estilos.referencia}>{documento.codigoPedido} · Versión {documento.version} · {fechaLarga(documento.fecha)}</Text>

        <Cuadro titulo="Datos del pedido">
          <Dato etiqueta="Cliente" valor={documento.cliente.nombre} />
          <Dato etiqueta="Documento" valor={documento.cliente.documento} />
          <Dato etiqueta="Fecha de entrega" valor={documento.fechaEntrega ? fechaLarga(documento.fechaEntrega) : "Por confirmar"} />
          <Dato etiqueta="Cantidad" valor={cantidad} />
          {documento.regalos.length > 0 && <Dato etiqueta="Regalos acordados" valor={documento.regalos.map((regalo) => `${regalo.cantidad} × ${regalo.nombre}`).join(" · ")} />}
        </Cuadro>

        <Cuadro titulo="Entrega y envío">
          <Dato etiqueta="Modalidad" valor={entrega.modalidad ? MODALIDAD[entrega.modalidad] ?? entrega.modalidad : null} />
          <Dato etiqueta="Destino" valor={destino} />
          <Dato etiqueta="Agencia de destino" valor={entrega.agenciaDestino ?? null} />
          <Dato etiqueta="Referencia" valor={entrega.referencia ?? null} />
          <Dato etiqueta="Persona que recibe" valor={entrega.persona} />
          <Dato etiqueta="Teléfono" valor={entrega.telefono} />
          {!hayEntrega && <Dato etiqueta="Estado de entrega" valor="Por confirmar" />}
        </Cuadro>

        <ResumenPago precios={precios} />

        {(documento.indicacionesCliente || documento.observaciones) && (
          <Cuadro titulo="Indicaciones del pedido" compacto={false}>
            <Dato etiqueta="Indicaciones del cliente" valor={documento.indicacionesCliente} />
            <Dato etiqueta="Observaciones" valor={documento.observaciones} />
          </Cuadro>
        )}

        {disenos.size > 0 && (
          <Seccion titulo="Diseños aprobados">
            {[...disenos.values()].map((diseno) => (
              <FichaDiseno key={diseno.disenoId} diseno={diseno} imagen={diseno.versionId ? imagenes[diseno.versionId] : null} />
            ))}
          </Seccion>
        )}
        {!hayConfiguracion && (detalles.tela || detalles.cuello) && (
          <Seccion titulo="Detalles del pedido">
            <Dato etiqueta="Tela" valor={detalles.tela} />
            <Dato etiqueta="Cuello" valor={detalles.cuello} />
          </Seccion>
        )}

        {!paginasPorDiseno && listaNominal.length > 0 && (
          <Seccion titulo="Prendas por diseño" nuevaPagina>
            <Text style={estilos.nota} minPresenceAhead={46}>{notaPrendas}</Text>
            {listaNominal.map((bloque) => <TablaDiseno key={bloque.disenoId ?? "sin-diseno"} nombre={bloque.disenoNombre} filas={bloque.filas} />)}
          </Seccion>
        )}

        {!paginasPorDiseno && aceptacion}
        {piePagina}
      </Page>
      {paginasPorDiseno && listaNominal.map((bloque, indice) => (
        <Page key={bloque.disenoId ?? "sin-diseno"} size="A4" style={estilos.pagina}>
          {indice === 0 && <Text style={estilos.nota}>{notaPrendas}</Text>}
          <TablaDiseno nombre={bloque.disenoNombre} filas={bloque.filas} repetirEncabezado />
          {indice === listaNominal.length - 1 && aceptacion}
          {piePagina}
        </Page>
      ))}
    </Document>
  );
}
