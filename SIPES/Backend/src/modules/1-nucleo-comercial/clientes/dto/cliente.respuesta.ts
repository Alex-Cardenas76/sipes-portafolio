import { ApiProperty } from '@nestjs/swagger';
import { Cliente, ClienteContacto, EstadoPedido, Pedido, TipoCliente, TipoDocumento } from '@prisma/client';
import { aIso } from '../../../../core/dto/respuestas-comunes';

type ContactoFila = Pick<
  ClienteContacto,
  | 'id' | 'clienteId' | 'nombreCompleto' | 'cargo' | 'email' | 'telefono' | 'tipoDocumento' | 'numeroDocumento'
  | 'esPrincipal' | 'esRepresentanteLegal' | 'representacionVerificadaEn' | 'recibeComprobante' | 'creadoEn'
>;
type ClienteFila = Pick<
  Cliente,
  | 'id' | 'tipo' | 'tipoDocumento' | 'numeroDocumento' | 'nombreFacturacion' | 'nombreComercial' | 'direccion'
  | 'distrito' | 'provincia' | 'departamento' | 'observaciones' | 'activo' | 'creadoEn'
> & { contactos?: ContactoFila[] };
type PedidoDeClienteFila = Pick<Pedido, 'id' | 'codigo' | 'estado' | 'fechaPedido' | 'fechaCompromiso'>;

export class ContactoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() clienteId: string;
  @ApiProperty({ example: 'David Pérez' }) nombreCompleto: string;
  @ApiProperty({ nullable: true, example: 'Delegado' }) cargo: string | null;
  @ApiProperty({ nullable: true, example: 'david.perez@correo.com' }) email: string | null;
  @ApiProperty({ nullable: true, example: '999888777' }) telefono: string | null;
  @ApiProperty({ enum: TipoDocumento, nullable: true }) tipoDocumento: TipoDocumento | null;
  @ApiProperty({ nullable: true, example: '12345678' }) numeroDocumento: string | null;
  @ApiProperty() esPrincipal: boolean;
  @ApiProperty() esRepresentanteLegal: boolean;
  @ApiProperty({ description: 'Verdadero solo cuando SIPES registró la verificación de la representación' })
  representacionVerificada: boolean;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) representacionVerificadaEn: string | null;
  @ApiProperty() recibeComprobante: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;

  static desde(contacto: ContactoFila): ContactoRespuesta {
    return {
      id: contacto.id,
      clienteId: contacto.clienteId,
      nombreCompleto: contacto.nombreCompleto,
      cargo: contacto.cargo,
      email: contacto.email,
      telefono: contacto.telefono,
      tipoDocumento: contacto.tipoDocumento,
      numeroDocumento: contacto.numeroDocumento,
      esPrincipal: contacto.esPrincipal,
      esRepresentanteLegal: contacto.esRepresentanteLegal,
      representacionVerificada: contacto.representacionVerificadaEn !== null,
      representacionVerificadaEn: aIso(contacto.representacionVerificadaEn),
      recibeComprobante: contacto.recibeComprobante,
      creadoEn: aIso(contacto.creadoEn),
    };
  }
}

export class ClienteRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ enum: TipoCliente }) tipo: TipoCliente;
  @ApiProperty({ enum: TipoDocumento }) tipoDocumento: TipoDocumento;
  @ApiProperty({ type: String, nullable: true, example: '20123456789' }) numeroDocumento: string | null;
  @ApiProperty({ example: 'Colegio San Agustin S.A.C.' }) nombreFacturacion: string;
  @ApiProperty({ nullable: true }) nombreComercial: string | null;
  @ApiProperty({ nullable: true }) direccion: string | null;
  @ApiProperty({ nullable: true }) distrito: string | null;
  @ApiProperty({ nullable: true }) provincia: string | null;
  @ApiProperty({ nullable: true }) departamento: string | null;
  @ApiProperty({ nullable: true }) observaciones: string | null;
  @ApiProperty() activo: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;
  @ApiProperty({ type: [ContactoRespuesta], description: 'El contacto principal va primero' })
  contactos: ContactoRespuesta[];

  static desde(cliente: ClienteFila): ClienteRespuesta {
    return {
      id: cliente.id,
      tipo: cliente.tipo,
      tipoDocumento: cliente.tipoDocumento,
      numeroDocumento: cliente.numeroDocumento,
      nombreFacturacion: cliente.nombreFacturacion,
      nombreComercial: cliente.nombreComercial,
      direccion: cliente.direccion,
      distrito: cliente.distrito,
      provincia: cliente.provincia,
      departamento: cliente.departamento,
      observaciones: cliente.observaciones,
      activo: cliente.activo,
      creadoEn: aIso(cliente.creadoEn),
      contactos: (cliente.contactos ?? []).map((contacto) => ContactoRespuesta.desde(contacto)),
    };
  }
}

export class PedidoDeClienteRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ example: 'SUB-000842' }) codigo: string;
  @ApiProperty({ enum: EstadoPedido }) estado: EstadoPedido;
  @ApiProperty({ type: String, format: 'date-time' }) fechaPedido: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) fechaCompromiso: string | null;
}

export class ClienteDetalleRespuesta extends ClienteRespuesta {
  @ApiProperty({ type: [PedidoDeClienteRespuesta] }) pedidos: PedidoDeClienteRespuesta[];

  static desde(cliente: ClienteFila & { pedidos: PedidoDeClienteFila[] }): ClienteDetalleRespuesta {
    return {
      ...ClienteRespuesta.desde(cliente),
      pedidos: cliente.pedidos.map((pedido) => ({
        id: pedido.id,
        codigo: pedido.codigo,
        estado: pedido.estado,
        fechaPedido: aIso(pedido.fechaPedido),
        fechaCompromiso: aIso(pedido.fechaCompromiso),
      })),
    };
  }
}
