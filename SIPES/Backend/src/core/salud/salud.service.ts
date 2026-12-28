import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const ESPERA_MAXIMA_MS = 2000;

@Injectable()
export class SaludService {
  constructor(private readonly prisma: PrismaService) {}

  async baseDeDatosResponde(): Promise<boolean> {
    let temporizador: NodeJS.Timeout | undefined;
    try {
      const limite = new Promise<never>((_resolver, rechazar) => {
        temporizador = setTimeout(() => rechazar(new Error('La base de datos no respondió a tiempo')), ESPERA_MAXIMA_MS);
      });
      await Promise.race([this.prisma.$queryRaw`SELECT 1`, limite]);
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(temporizador);
    }
  }
}
