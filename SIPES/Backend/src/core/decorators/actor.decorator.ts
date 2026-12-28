import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const ActorAutenticado = createParamDecorator((_dato: unknown, contexto: ExecutionContext) => {
  const { user } = contexto.switchToHttp().getRequest<{ user: { id: string } }>();
  return { usuarioId: user.id };
});
