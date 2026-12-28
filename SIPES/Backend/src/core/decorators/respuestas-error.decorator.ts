import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { ErrorRespuesta } from '../dto/respuestas-comunes';

const DESCRIPCIONES: Record<number, string> = {
  400: 'Datos de entrada inválidos o regla de negocio incumplida',
  401: 'Falta el JWT, es inválido o la cuenta está inactiva',
  403: 'El rol del usuario no permite esta operación',
  404: 'El recurso no existe',
  409: 'Conflicto con el estado actual del recurso',
  429: 'Demasiados intentos',
};

export function RespuestasDeError(...codigos: number[]) {
  return applyDecorators(
    ...codigos.map((status) => ApiResponse({ status, description: DESCRIPCIONES[status], type: ErrorRespuesta })),
  );
}
