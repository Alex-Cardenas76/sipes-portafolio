import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CorreoBrevoService } from './correo-brevo.service';

describe('CorreoBrevoService', () => {
  const correo = { destinatario: 'persona@example.com', asunto: 'Invitación', texto: 'Activa tu cuenta' };
  const crearServicio = () => new CorreoBrevoService(new ConfigService({
    BREVO_API_KEY: 'clave-de-prueba',
    BREVO_REMITENTE_EMAIL: 'equipo@example.com',
    BREVO_REMITENTE_NOMBRE: 'SIPES',
  }));

  afterEach(() => jest.restoreAllMocks());

  it('envía un mensaje transaccional de texto a Brevo', async () => {
    const enviar = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 201 }));
    await crearServicio().enviar(correo);

    const [url, opciones] = enviar.mock.calls[0];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(opciones?.headers).toMatchObject({ 'api-key': 'clave-de-prueba' });
    expect(JSON.parse(String(opciones?.body))).toEqual({
      sender: { email: 'equipo@example.com', name: 'SIPES' },
      to: [{ email: 'persona@example.com' }],
      subject: 'Invitación',
      textContent: 'Activa tu cuenta',
    });
  });

  it('informa que el envío falló si Brevo rechaza la solicitud', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 401 }));
    await expect(crearServicio().enviar(correo)).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
