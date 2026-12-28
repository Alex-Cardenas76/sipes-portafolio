import { Test } from '@nestjs/testing';
import { AppModule } from './app.module';
import { PrismaService } from './core/prisma/prisma.service';
import { CostosService } from './modules/1-nucleo-comercial/comercial/costos/costos.service';
import { RegalosService } from './modules/1-nucleo-comercial/regalos/regalos.service';

/**
 * Compila la aplicación completa con una base falsa: detecta de inmediato lo que las pruebas de cada servicio no ven, como un
 * proveedor exportado y no registrado o una dependencia que ningún módulo ofrece.
 */
describe('arranque de la aplicación', () => {
  beforeAll(() => {
    process.env.JWT_SECRET ??= 'secreto-de-prueba-con-mas-de-treinta-y-dos-caracteres';
  });

  it('resuelve todas las dependencias de todos los módulos', async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();

    expect(modulo.get(CostosService, { strict: false })).toBeDefined();
    expect(modulo.get(RegalosService, { strict: false })).toBeDefined();
    await modulo.close();
  });
});
