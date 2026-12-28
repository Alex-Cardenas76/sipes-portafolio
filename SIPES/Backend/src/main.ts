import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { PrismaExceptionFilter } from './core/filters/prisma-exception.filter';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { validarEntorno } from './core/utils/validar-entorno';
import { leerTrustProxy } from './core/utils/configurar-proxy';

async function bootstrap() {
  validarEntorno();
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const entorno = app.get(ConfigService);
  const esProduccion = entorno.get('NODE_ENV') === 'production';

  // Detrás de un proxy (Render, Railway, Nginx...) req.ip es el del proxy y el límite
  // de peticiones sería compartido por todos. TRUST_PROXY indica cuántos proxies hay.
  const confiarEnProxy = leerTrustProxy(entorno.get<string>('TRUST_PROXY'));
  if (confiarEnProxy !== false) app.set('trust proxy', confiarEnProxy);
  else if (esProduccion) {
    console.warn('TRUST_PROXY no está definido: si el backend corre detrás de un proxy, todos los usuarios compartirán la misma IP en el límite de peticiones.');
  }

  // Cabeceras de seguridad HTTP (R-Hardening)
  app.use(helmet());

  const rawOrigins = entorno.get<string>('CORS_ORIGINS') || 'http://localhost:3000,https://sipes.sublitex.pe';
  const allowedOrigins = rawOrigins === '*' ? true : rawOrigins.split(',').map((o) => o.trim());
  app.enableCors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
  app.useGlobalFilters(new PrismaExceptionFilter());

  const config = new DocumentBuilder()
    .setTitle('SIPES API')
    .setDescription('SIPES — SIstema de PEdidos Sublitex')
    .setVersion('1.0.0')
    .addBearerAuth()
    .addTag('Auth / Usuarios', 'Autenticación y administración de usuarios internos')
    .addTag('Clientes', 'Clientes y contactos')
    .addTag('Catalogos', 'Tipos de producto, tallas, atributos y ubicaciones')
    .addTag('Catalogos / Tarifas', 'Tarifas vigentes e históricas')
    .addTag('Pedidos', 'Pedidos, estados, cancelación y entrega')
    .addTag('Bloques de Pedido', 'Cierre, reapertura, versiones y acuses de Diseño, Lista y Comercial')
    .addTag('Lista - Grupos', 'Grupos de un pedido')
    .addTag('Lista - Participantes', 'Participantes de un grupo')
    .addTag('Lista - Prendas', 'Prendas, carga masiva y resúmenes de producción')
    .addTag('Lista - Excepciones', 'Excepciones de prenda')
    .addTag('Lista - Personalizaciones', 'Personalizaciones de prenda')
    .addTag('Lista - Enlace del cliente', 'Enlace compartido del pedido y acceso público del cliente')
    .addTag('Lista - Documentos fuente', 'Archivos originales entregados por el cliente')
    .addTag('Diseño y mockups', 'Diseños, versiones, configuración y paleta')
    .addTag('Comercial', 'Proformas y pagos')
    .addTag('Entrega', 'Datos de entrega')
    .addTag('Preparación de Producción', 'Preparación técnica posterior al adelanto')
    .addTag('Producción', 'Inicio y fin de Producción')
    .addTag('Nesting', 'Nestings y consumo de tela')
    .addTag('Notificaciones', 'Avisos internos')
    .addTag('Solicitudes de cambio', 'Solicitudes humanas de cambio')
    .addTag('Auditoría', 'Historial de cambios')
    .addTag('Salud', 'Estado del servicio para el orquestador')
    .build();

  if (!esProduccion) {
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = entorno.get<string>('PORT') || 3001;
  await app.listen(port);
  console.log('Servidor SIPES: http://localhost:' + port);
  if (!esProduccion) console.log('Swagger: http://localhost:' + port + '/api/docs');
}
bootstrap();
