import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface CorreoTransaccional {
  destinatario: string;
  asunto: string;
  texto: string;
}

@Injectable()
export class CorreoBrevoService {
  private readonly logger = new Logger(CorreoBrevoService.name);

  constructor(private readonly config: ConfigService) {}

  async enviar(correo: CorreoTransaccional): Promise<void> {
    const clave = this.config.get<string>('BREVO_API_KEY')?.trim();
    const remitente = this.config.get<string>('BREVO_REMITENTE_EMAIL')?.trim();
    const nombre = this.config.get<string>('BREVO_REMITENTE_NOMBRE')?.trim() || 'SubliteX';
    if (!clave || !remitente) {
      throw new ServiceUnavailableException('El envío de correo todavía no está configurado.');
    }

    let respuesta: Response;
    try {
      respuesta = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        redirect: 'error',
        headers: { 'api-key': clave, 'content-type': 'application/json' },
        body: JSON.stringify({
          sender: { email: remitente, name: nombre },
          to: [{ email: correo.destinatario }],
          subject: correo.asunto,
          textContent: correo.texto,
        }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      this.logger.warn('No se pudo establecer comunicación con Brevo.');
      throw new ServiceUnavailableException('No se pudo enviar el correo. Inténtalo de nuevo.');
    }
    if (!respuesta.ok) {
      this.logger.warn(`Brevo rechazó el envío (HTTP ${respuesta.status}).`);
      throw new ServiceUnavailableException('No se pudo enviar el correo. Inténtalo de nuevo.');
    }
  }
}
