import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { randomBytes } from 'crypto';
import { configurarStorage } from './configurar-storage';
import { validarMagicBytes } from '../utils/validar-magic-bytes';

export type VariableBucket = Parameters<typeof configurarStorage>[0];

export interface ReglasArchivo {
  extensiones: string[];
  tamanoMaximoBytes: number;
  descripcion: string;
}

export interface ArchivoAlmacenado {
  path: string;
  referencia: string;
}

export class AlmacenPrivado {
  private readonly cliente: SupabaseClient | null;
  private readonly bucket: string;

  constructor(variableBucket: VariableBucket, bucketPredeterminado: string, private readonly etiqueta: string) {
    const storage = configurarStorage(variableBucket, bucketPredeterminado);
    this.cliente = storage.cliente;
    this.bucket = storage.bucket;
  }

  private async privado() {
    if (!this.cliente) throw new ServiceUnavailableException(`Almacenamiento privado de ${this.etiqueta} no configurado.`);
    const { data, error } = await this.cliente.storage.getBucket(this.bucket);
    if (error || !data || data.public) {
      throw new ServiceUnavailableException(`El bucket de ${this.etiqueta} debe existir y ser privado.`);
    }
    return this.cliente;
  }

  validar(nombre: string, contenido: Buffer | undefined, tamano: number | undefined, reglas: ReglasArchivo): string {
    if (!contenido || !tamano || tamano > reglas.tamanoMaximoBytes) {
      throw new BadRequestException(`Archivo vacío o mayor de ${Math.round(reglas.tamanoMaximoBytes / (1024 * 1024))} MB.`);
    }
    const extension = nombre.split('.').pop()?.toLowerCase();
    if (!extension || !reglas.extensiones.includes(extension)) {
      throw new BadRequestException(`Formato no permitido. ${reglas.descripcion}`);
    }
    const errorFirma = validarMagicBytes(nombre, contenido);
    if (errorFirma) throw new BadRequestException(errorFirma);
    return extension;
  }

  async subir(
    carpeta: string,
    extension: string,
    contenido: Buffer,
    mimeType: string,
    opciones: { cacheControl?: string } = {},
  ): Promise<ArchivoAlmacenado> {
    const cliente = await this.privado();
    const path = `${carpeta}/${randomBytes(16).toString('hex')}.${extension}`;
    const { error } = await cliente.storage.from(this.bucket).upload(path, contenido, { contentType: mimeType, upsert: false, ...opciones });
    if (error) throw new ServiceUnavailableException(`No se pudo almacenar el archivo de ${this.etiqueta}.`);
    return { path, referencia: `storage://${this.bucket}/${path}` };
  }

  async firmar(referencia: string, segundos: number, opciones: { download?: boolean } = {}) {
    const prefijo = `storage://${this.bucket}/`;
    if (!referencia?.startsWith(prefijo)) throw new BadRequestException('Referencia de archivo inválida.');
    const cliente = await this.privado();
    const { data, error } = await cliente.storage.from(this.bucket).createSignedUrl(referencia.slice(prefijo.length), segundos, opciones.download ? { download: true } : undefined);
    if (error || !data) throw new ServiceUnavailableException('No se pudo habilitar el archivo.');
    return { url: data.signedUrl, expiraEnSegundos: segundos };
  }

  async eliminar(path: string) {
    const cliente = await this.privado();
    await cliente.storage.from(this.bucket).remove([path]);
  }

  pathDe(referencia: string): string {
    const prefijo = `storage://${this.bucket}/`;
    if (!referencia?.startsWith(prefijo)) throw new BadRequestException('Referencia de archivo inválida.');
    return referencia.slice(prefijo.length);
  }
}
