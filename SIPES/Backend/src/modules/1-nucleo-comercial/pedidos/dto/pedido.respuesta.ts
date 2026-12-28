import { ApiProperty } from '@nestjs/swagger';
import {
  BloquePedido,
  CanalCierre,
  Cliente,
  ClienteContacto,
  EstadoBloque,
  EstadoPedido,
  Pedido,
  TipoBloque,
  TipoCliente,
  Usuario,
  ValorAtributo,
} from '@prisma/client';
import { aIso } from '../../../../core/dto/respuestas-comunes';

type PedidoFila = Pick<
  Pedido,
  | 'id'
  | 'codigo'
  | 'estado'
  | 'fechaPedido'
  | 'fechaCompromiso'
  | 'observaciones'
  | 'codigoLegado'
  | 'nombreProyecto'
  | 'deporte'
  | 'vendedorExterno'
  | 'numeroGuia'
  | 'claveEntregadaEn'
  | 'indicacionesCliente'
> & {
  telaValor: Pick<ValorAtributo, 'id' | 'codigo' | 'etiqueta'> | null;
  disenador: Pick<Usuario, 'id' | 'nombre'> | null;
  coDisenador: Pick<Usuario, 'id' | 'nombre'> | null;
  cliente: Pick<Cliente, 'id' | 'tipo' | 'nombreFacturacion' | 'numeroDocumento'>;
  contactoCliente: Pick<ClienteContacto, 'id' | 'nombreCompleto' | 'telefono' | 'email'> | null;
  responsableInterno: Pick<Usuario, 'id' | 'nombre' | 'email'>;
};
type PedidoDetalleFila = PedidoFila &
  Pick<Pedido, 'creadoEn' | 'canceladoEn' | 'motivoCancelacion' | 'entregadoEn'> & {
    creadoPor: Pick<Usuario, 'id' | 'nombre'>;
    bloques: Array<Pick<BloquePedido, 'tipo' | 'estado' | 'canalCierre' | 'cerradoEn'>>;
  };

class ClienteDePedidoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ enum: TipoCliente }) tipo: TipoCliente;
  @ApiProperty({ example: 'Colegio San Agustin S.A.C.' }) nombreFacturacion: string;
  @ApiProperty({ type: String, nullable: true, example: '20123456789' }) numeroDocumento: string | null;
}

class ContactoDePedidoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ example: 'David Pérez' }) nombreCompleto: string;
  @ApiProperty({ nullable: true }) telefono: string | null;
  @ApiProperty({ nullable: true }) email: string | null;
}

class ResponsableDePedidoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ example: 'Ana Torres' }) nombre: string;
  @ApiProperty({ example: 'recepcion@sublitex.com' }) email: string;
}

class TelaDePedidoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ example: 'PUMA' }) codigo: string;
  @ApiProperty({ example: 'Puma' }) etiqueta: string;
}

class DisenadorDePedidoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ example: 'Angel Rojas' }) nombre: string;
}

class BloqueDePedidoRespuesta {
  @ApiProperty({ enum: TipoBloque }) tipo: TipoBloque;
  @ApiProperty({ enum: EstadoBloque }) estado: EstadoBloque;
  @ApiProperty({ enum: CanalCierre, nullable: true }) canalCierre: CanalCierre | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) cerradoEn: string | null;
}

class CreadorDePedidoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() nombre: string;
}

export class PedidoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ example: 'SUB-000842' }) codigo: string;
  @ApiProperty({ enum: EstadoPedido }) estado: EstadoPedido;
  @ApiProperty({ type: String, format: 'date-time' }) fechaPedido: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) fechaCompromiso: string | null;
  @ApiProperty({ nullable: true }) observaciones: string | null;
  @ApiProperty({ nullable: true, example: 'P-2026-001' }) codigoLegado: string | null;
  @ApiProperty({ nullable: true }) nombreProyecto: string | null;
  @ApiProperty({ nullable: true, example: 'FÚTBOL' }) deporte: string | null;
  @ApiProperty({ nullable: true }) vendedorExterno: string | null;
  @ApiProperty({ type: DisenadorDePedidoRespuesta, nullable: true }) disenador: DisenadorDePedidoRespuesta | null;
  @ApiProperty({ type: DisenadorDePedidoRespuesta, nullable: true }) coDisenador: DisenadorDePedidoRespuesta | null;
  @ApiProperty({ nullable: true }) numeroGuia: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) claveEntregadaEn: string | null;
  @ApiProperty({ type: TelaDePedidoRespuesta, nullable: true }) tela: TelaDePedidoRespuesta | null;
  @ApiProperty({ nullable: true }) indicacionesCliente: string | null;
  @ApiProperty({ type: ClienteDePedidoRespuesta }) cliente: ClienteDePedidoRespuesta;
  @ApiProperty({ type: ContactoDePedidoRespuesta, nullable: true }) contactoCliente: ContactoDePedidoRespuesta | null;
  @ApiProperty({ type: ResponsableDePedidoRespuesta }) responsableInterno: ResponsableDePedidoRespuesta;

  static desde(pedido: PedidoFila): PedidoRespuesta {
    return {
      id: pedido.id,
      codigo: pedido.codigo,
      estado: pedido.estado,
      fechaPedido: aIso(pedido.fechaPedido),
      fechaCompromiso: aIso(pedido.fechaCompromiso),
      observaciones: pedido.observaciones,
      codigoLegado: pedido.codigoLegado,
      nombreProyecto: pedido.nombreProyecto,
      deporte: pedido.deporte,
      vendedorExterno: pedido.vendedorExterno,
      disenador: pedido.disenador ? { id: pedido.disenador.id, nombre: pedido.disenador.nombre } : null,
      coDisenador: pedido.coDisenador ? { id: pedido.coDisenador.id, nombre: pedido.coDisenador.nombre } : null,
      numeroGuia: pedido.numeroGuia,
      claveEntregadaEn: aIso(pedido.claveEntregadaEn),
      tela: pedido.telaValor ? { id: pedido.telaValor.id, codigo: pedido.telaValor.codigo, etiqueta: pedido.telaValor.etiqueta } : null,
      indicacionesCliente: pedido.indicacionesCliente,
      cliente: {
        id: pedido.cliente.id,
        tipo: pedido.cliente.tipo,
        nombreFacturacion: pedido.cliente.nombreFacturacion,
        numeroDocumento: pedido.cliente.numeroDocumento,
      },
      contactoCliente: pedido.contactoCliente
        ? {
            id: pedido.contactoCliente.id,
            nombreCompleto: pedido.contactoCliente.nombreCompleto,
            telefono: pedido.contactoCliente.telefono,
            email: pedido.contactoCliente.email,
          }
        : null,
      responsableInterno: {
        id: pedido.responsableInterno.id,
        nombre: pedido.responsableInterno.nombre,
        email: pedido.responsableInterno.email,
      },
    };
  }
}

export class PedidoDetalleRespuesta extends PedidoRespuesta {
  @ApiProperty({ type: CreadorDePedidoRespuesta }) creadoPor: CreadorDePedidoRespuesta;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) canceladoEn: string | null;
  @ApiProperty({ nullable: true }) motivoCancelacion: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) entregadoEn: string | null;
  @ApiProperty({ type: [BloqueDePedidoRespuesta] }) bloques: BloqueDePedidoRespuesta[];

  static desde(pedido: PedidoDetalleFila): PedidoDetalleRespuesta {
    return {
      ...PedidoRespuesta.desde(pedido),
      creadoPor: { id: pedido.creadoPor.id, nombre: pedido.creadoPor.nombre },
      creadoEn: aIso(pedido.creadoEn),
      canceladoEn: aIso(pedido.canceladoEn),
      motivoCancelacion: pedido.motivoCancelacion,
      entregadoEn: aIso(pedido.entregadoEn),
      bloques: pedido.bloques.map((bloque) => ({
        tipo: bloque.tipo,
        estado: bloque.estado,
        canalCierre: bloque.canalCierre,
        cerradoEn: aIso(bloque.cerradoEn),
      })),
    };
  }
}
