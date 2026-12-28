import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CorreoBrevoService } from './correo-brevo.service';

@Module({
  imports: [ConfigModule],
  providers: [CorreoBrevoService],
  exports: [CorreoBrevoService],
})
export class CorreoModule {}
