import { BadRequestException, Body, Controller, Get, Param, Post, Request, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Roles, ROLES_GESTION_LISTA, ROLES_TODOS } from '../../../core/decorators/roles.decorator';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { DocumentosFuenteService } from './documentos-fuente.service';
import { DescargaDocumentoFuenteRespuesta, DocumentoFuenteRespuesta } from './dto/documento-fuente.respuesta';

@ApiTags('Lista - Documentos fuente')
@ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('api/pedidos/:pedidoId/documentos-fuente')
export class DocumentosFuenteController {
  constructor(private readonly documentos: DocumentosFuenteService) {}

  @Post()
  @Roles(...ROLES_GESTION_LISTA)
  @ApiOperation({ summary: 'Sube un documento fuente a almacenamiento privado y conserva su historial' })
  @ApiConsumes('multipart/form-data')
  @ApiCreatedResponse({ type: DocumentoFuenteRespuesta })
  @UseInterceptors(FileInterceptor('archivo', { limits: { fileSize: 20 * 1024 * 1024 } }))
  async guardar(
    @Param('pedidoId') pedidoId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('nota') nota: string | undefined,
    @Request() req: { user: { id: string } },
  ) {
    if (!file) throw new BadRequestException('Debe adjuntar el archivo original.');
    return DocumentoFuenteRespuesta.desde(await this.documentos.guardar(pedidoId, file, req.user.id, nota));
  }

  @Get()
  @Roles(...ROLES_TODOS)
  @ApiOkResponse({ type: [DocumentoFuenteRespuesta] })
  async listar(@Param('pedidoId') pedidoId: string) {
    return (await this.documentos.listar(pedidoId)).map((documento) => DocumentoFuenteRespuesta.desde(documento));
  }

  @Get(':id/descarga')
  @Roles(...ROLES_TODOS)
  @ApiOkResponse({ type: DescargaDocumentoFuenteRespuesta })
  async descarga(@Param('pedidoId') pedidoId: string, @Param('id') id: string) {
    return DescargaDocumentoFuenteRespuesta.desde(await this.documentos.enlaceDescarga(pedidoId, id));
  }
}
