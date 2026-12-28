import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { PrismaModule } from './core/prisma/prisma.module';
import { SaludModule } from './core/salud/salud.module';
import { OcultarCamposInternosInterceptor } from './core/interceptors/ocultar-campos-internos.interceptor';
import { NucleoComercialModule } from './modules/1-nucleo-comercial/nucleo-comercial.module';
import { OperacionPrendasModule } from './modules/2-operacion-prendas/operacion-prendas.module';
import { DominioDisenoModule } from './modules/3-diseno/dominio-diseno.module';
import { TallerProduccionModule } from './modules/4-taller-produccion/taller-produccion.module';
import { DominioAuditoriaModule } from './modules/5-auditoria/dominio-auditoria.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    PrismaModule,
    SaludModule,
    NucleoComercialModule,
    OperacionPrendasModule,
    DominioDisenoModule,
    TallerProduccionModule,
    DominioAuditoriaModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_INTERCEPTOR, useClass: OcultarCamposInternosInterceptor },
  ],
})
export class AppModule {}