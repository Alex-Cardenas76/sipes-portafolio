import { ApiProperty } from '@nestjs/swagger';
import { RolUsuario } from '@prisma/client';

export class DisenadorRespuesta {
  @ApiProperty({ example: 'cm2x8k0a10000abcd1234wxyz' })
  id: string;

  @ApiProperty({ example: 'Ana Torres' })
  nombre: string;

  @ApiProperty({ enum: RolUsuario, example: RolUsuario.DISENO })
  rol: RolUsuario;

  @ApiProperty({ example: true })
  activo: boolean;

  static desde(usuario: { id: string; nombre: string; rol: RolUsuario; activo: boolean }): DisenadorRespuesta {
    return {
      id: usuario.id,
      nombre: usuario.nombre,
      rol: usuario.rol,
      activo: usuario.activo,
    };
  }
}
