/* eslint-disable jsx-a11y/alt-text */
import { Circle, Document, Image, Page, Path, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import type { DocumentoProforma, LineaDocumento } from "../api/documento-proforma";
import { dinero, fechaLarga, porcentaje } from "./formato";
import { GRIS_CABECERA, GRIS_FILA, GRIS_TEXTO, NAVY, ROJO } from "./tema";

/*
 * Plantilla del PDF de la proforma (diseño de las proformas N°5 y N°6 de SubliteX).
 * Solo dibuja: todos los textos, importes y el orden de las líneas vienen del backend.
 */

const estilos = StyleSheet.create({
  pagina: { fontFamily: "Inter", fontSize: 10, color: GRIS_TEXTO, paddingTop: 44, paddingLeft: 58, paddingRight: 54, paddingBottom: 84 },
  cabecera: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  titulo: { fontSize: 48, fontWeight: 900, color: ROJO, letterSpacing: 0.5 },
  logo: { width: 142, height: 26 },
  datos: { flexDirection: "row", justifyContent: "space-between", marginTop: 12 },
  clienteBloque: { width: "62%" },
  cotizacionBloque: { width: "36%", alignItems: "flex-end" },
  negritaNavy: { fontSize: 12.5, fontWeight: 700, color: NAVY, lineHeight: 1.25 },
  fecha: { fontSize: 10, color: GRIS_TEXTO, textAlign: "right", marginTop: 2 },
  lineaTexto: { fontSize: 11.5, color: NAVY, marginTop: 10, lineHeight: 1.3 },
  etiqueta: { fontWeight: 700 },
  tabla: { marginTop: 16 },
  filaCabecera: { flexDirection: "row", backgroundColor: GRIS_CABECERA },
  filaCuerpo: { flexDirection: "row", backgroundColor: GRIS_FILA, borderTopWidth: 1.5, borderTopColor: "#FFFFFF" },
  celda: { paddingVertical: 7, paddingHorizontal: 10, borderRightWidth: 1.5, borderRightColor: "#FFFFFF", justifyContent: "center" },
  celdaUltima: { borderRightWidth: 0 },
  textoCabecera: { color: "#FFFFFF", fontWeight: 700, fontSize: 10.5 },
  centro: { textAlign: "center" },
  viñeta: { flexDirection: "row", marginTop: 1, marginLeft: 6, fontSize: 9.5 },
  viñetaPunto: { width: 9 },
  totales: { alignSelf: "flex-end", width: 190, marginTop: 10 },
  filaTotal: { flexDirection: "row", justifyContent: "space-between", marginTop: 2 },
  totalFinal: { fontWeight: 700, color: NAVY, fontSize: 10.5 },
  pie: { flexDirection: "row", justifyContent: "space-between", marginTop: 16 },
  columnaIzq: { width: "52%" },
  columnaDer: { width: "42%" },
  seccion: { fontSize: 15, fontWeight: 700, color: ROJO, marginBottom: 4 },
  subtitulo: { fontSize: 10.5, fontWeight: 700, color: NAVY, marginTop: 8 },
  franja: {
    position: "absolute",
    left: 26,
    right: 23,
    bottom: 16,
    height: 46,
    backgroundColor: ROJO,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 34,
  },
  franjaItem: { flexDirection: "row", alignItems: "center" },
  franjaIcono: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  franjaTexto: { color: "#FFFFFF", fontSize: 11 },
  marcaAgua: { position: "absolute", top: 340, left: 0, right: 0, alignItems: "center", transform: "rotate(-30deg)", opacity: 0.09 },
  marcaAguaTexto: { fontSize: 76, fontWeight: 900, color: "#000000" },
});

const COLUMNAS = { producto: "44%", cantidad: "17%", precio: "18%", total: "21%" };

function Viñetas({ lineas }: { lineas: LineaDocumento["desglose"] }) {
  return (
    <>
      {lineas.map((item, indice) => (
        <View key={`${item.etiqueta}-${indice}`} style={estilos.viñeta}>
          <Text style={estilos.viñetaPunto}>•</Text>
          <Text>
            {item.etiqueta}: {item.cantidad}
          </Text>
        </View>
      ))}
    </>
  );
}

function FilaLinea({ linea }: { linea: LineaDocumento }) {
  return (
    <View style={estilos.filaCuerpo} wrap={false}>
      <View style={[estilos.celda, { width: COLUMNAS.producto }]}>
        <Text>{linea.descripcion}</Text>
        {linea.desglose.length > 0 && <Viñetas lineas={linea.desglose} />}
      </View>
      <View style={[estilos.celda, { width: COLUMNAS.cantidad }]}>
        <Text style={estilos.centro}>{linea.cantidad}</Text>
      </View>
      <View style={[estilos.celda, { width: COLUMNAS.precio }]}>
        <Text style={estilos.centro}>{dinero(linea.precioUnitario)}</Text>
      </View>
      <View style={[estilos.celda, estilos.celdaUltima, { width: COLUMNAS.total }]}>
        <Text style={estilos.centro}>{dinero(linea.subtotal)}</Text>
      </View>
    </View>
  );
}

function IconoTelefono() {
  return (
    <Svg width={12} height={12} viewBox="0 0 24 24">
      <Path
        d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"
        fill={ROJO}
      />
    </Svg>
  );
}

function IconoWeb() {
  return (
    <Svg width={12} height={12} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={10} stroke={ROJO} strokeWidth={2} fill="none" />
      <Path d="M2 12h20" stroke={ROJO} strokeWidth={2} fill="none" />
      <Path
        d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"
        stroke={ROJO}
        strokeWidth={2}
        fill="none"
      />
    </Svg>
  );
}

interface ProformaPdfProps {
  documento: DocumentoProforma;
  /** URL base del sitio, para cargar el logo desde /public. */
  origen: string;
}

export function ProformaPdf({ documento, origen }: ProformaPdfProps) {
  const { totales, condiciones, entrega, contacto } = documento;
  const esBorrador = documento.estado === "BORRADOR";

  return (
    <Document title={`Proforma ${documento.codigoPedido}`} author="SubliteX">
      <Page size="A4" style={estilos.pagina}>
        <View style={estilos.cabecera}>
          <Text style={estilos.titulo}>PROFORMA</Text>
          <Image src={`${origen}/logo-sublitex-rojo.png`} style={estilos.logo} />
        </View>

        <View style={estilos.datos}>
          <View style={estilos.clienteBloque}>
            <Text style={estilos.negritaNavy}>Cliente:</Text>
            <Text style={estilos.negritaNavy}>{documento.cliente.nombre}</Text>
          </View>
          <View style={estilos.cotizacionBloque}>
            <Text style={estilos.negritaNavy}>
              {documento.numeroCotizacion ? `Cotización No.${documento.numeroCotizacion}` : "Cotización sin número"}
            </Text>
            <Text style={estilos.fecha}>Fecha: {fechaLarga(documento.fecha)}</Text>
          </View>
        </View>

        <Text style={estilos.lineaTexto}>
          <Text style={estilos.etiqueta}>Servicio: </Text>
          {documento.servicio}
        </Text>
        <Text style={[estilos.lineaTexto, { marginTop: 8 }]}>
          <Text style={estilos.etiqueta}>Diseño: </Text>
          {documento.diseno.texto}
        </Text>

        <View style={estilos.tabla}>
          <View style={estilos.filaCabecera}>
            <View style={[estilos.celda, { width: COLUMNAS.producto }]}>
              <Text style={estilos.textoCabecera}>Producto</Text>
            </View>
            <View style={[estilos.celda, { width: COLUMNAS.cantidad }]}>
              <Text style={[estilos.textoCabecera, estilos.centro]}>Cantidad</Text>
            </View>
            <View style={[estilos.celda, { width: COLUMNAS.precio }]}>
              <Text style={[estilos.textoCabecera, estilos.centro]}>Precio</Text>
            </View>
            <View style={[estilos.celda, estilos.celdaUltima, { width: COLUMNAS.total }]}>
              <Text style={[estilos.textoCabecera, estilos.centro]}>TOTAL</Text>
            </View>
          </View>
          {documento.lineas.map((linea, indice) => (
            <FilaLinea key={`${linea.descripcion}-${indice}`} linea={linea} />
          ))}
        </View>

        <View style={estilos.totales} wrap={false}>
          <View style={estilos.filaTotal}>
            <Text>Subtotal</Text>
            <Text>{dinero(totales.subtotal)}</Text>
          </View>
          <View style={estilos.filaTotal}>
            <Text>IGV{totales.igv.porcentaje != null ? ` (${porcentaje(totales.igv.porcentaje)})` : ""}</Text>
            <Text>{totales.igv.incluido ? "INCLUIDO" : "NO INCLUYE"}</Text>
          </View>
          <View style={estilos.filaTotal}>
            <Text style={estilos.totalFinal}>TOTAL</Text>
            <Text style={estilos.totalFinal}>{dinero(totales.total)}</Text>
          </View>
        </View>

        <View style={estilos.pie} wrap={false}>
          <View style={estilos.columnaIzq}>
            <Text style={estilos.seccion}>Condiciones</Text>
            <View style={estilos.viñeta}>
              <Text style={estilos.viñetaPunto}>•</Text>
              <Text>{porcentaje(condiciones.porcentajeAdelanto)} anticipo para iniciar</Text>
            </View>
            <View style={estilos.viñeta}>
              <Text style={estilos.viñetaPunto}>•</Text>
              <Text>{porcentaje(condiciones.porcentajeSaldo)} antes de entrega</Text>
            </View>
            {documento.metodosPago.length > 0 && <Text style={estilos.subtitulo}>Métodos de pago</Text>}
            {documento.metodosPago.map((metodo, indice) => (
              <View key={`${metodo.numeroCuenta}-${indice}`}>
                <Text>{metodo.titular}</Text>
                <Text>Número de cuenta: {metodo.numeroCuenta}</Text>
                <Text>Código de Cuenta Interbancario (CCI):</Text>
                <Text>{metodo.cci}</Text>
              </View>
            ))}
          </View>
          <View style={estilos.columnaDer}>
            <Text style={estilos.seccion}>Entrega</Text>
            <Text style={[estilos.subtitulo, { marginTop: 0 }]}>Tiempo de entrega</Text>
            <Text>{entrega.tiempo}</Text>
            <Text style={estilos.subtitulo}>Inicio del proyecto</Text>
            <Text>{entrega.inicio}</Text>
          </View>
        </View>

        <View style={estilos.franja} fixed>
          <View style={estilos.franjaItem}>
            <View style={estilos.franjaIcono}>
              <IconoTelefono />
            </View>
            <Text style={estilos.franjaTexto}>{contacto.telefono}</Text>
          </View>
          <View style={estilos.franjaItem}>
            <View style={estilos.franjaIcono}>
              <IconoWeb />
            </View>
            <Text style={estilos.franjaTexto}>{contacto.instagram}</Text>
          </View>
        </View>

        {/* Se dibuja al final para quedar por encima de la tabla. */}
        {esBorrador && (
          <View style={estilos.marcaAgua} fixed>
            <Text style={estilos.marcaAguaTexto}>BORRADOR</Text>
          </View>
        )}
      </Page>
    </Document>
  );
}
