import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Response } from 'express';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { CurrentUser } from '../../common/security/decorators/current-user.decorator';
import { Roles } from '../../common/security/decorators/roles.decorator';
import { DocumentsService } from './documents.service';
import { AcknowledgeDocumentDto } from './dto/acknowledge-document.dto';
import { CreateSignatureRequestDto } from './dto/create-signature-request.dto';
import { GenerateLeaseDocumentDto } from './dto/generate-lease-document.dto';

@ApiTags('documents')
@Controller()
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get('documents')
  listAll(@CurrentUser() user: AuthPrincipal): Promise<object[]> {
    return this.documents.listAll(user);
  }

  @Get('leases/:leaseId/documents')
  list(
    @CurrentUser() user: AuthPrincipal,
    @Param('leaseId', ParseUUIDPipe) leaseId: string,
  ): Promise<object[]> {
    return this.documents.listForLease(user, leaseId);
  }

  @Post('leases/:leaseId/documents/generate')
  @Roles(UserRole.MANAGER)
  generate(
    @CurrentUser() user: AuthPrincipal,
    @Param('leaseId', ParseUUIDPipe) leaseId: string,
    @Body() dto: GenerateLeaseDocumentDto,
  ): Promise<object> {
    return this.documents.generate(user, leaseId, dto);
  }

  @Post('documents/:documentId/signature-requests')
  @Roles(UserRole.MANAGER)
  createSignatureRequest(
    @CurrentUser() user: AuthPrincipal,
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Body() dto: CreateSignatureRequestDto,
  ): Promise<object> {
    return this.documents.createSignatureRequest(user, documentId, dto);
  }

  @Post('documents/:documentId/acknowledgements')
  acknowledge(
    @CurrentUser() user: AuthPrincipal,
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Body() dto: AcknowledgeDocumentDto,
  ): Promise<object> {
    return this.documents.acknowledge(user, documentId, dto);
  }

  @Get('documents/:documentId/content')
  async download(
    @CurrentUser() user: AuthPrincipal,
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Res() response: Response,
  ): Promise<void> {
    const download = await this.documents.download(user, documentId);
    response.setHeader('Content-Type', download.contentType);
    response.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(download.fileName)}`,
    );
    response.setHeader(
      'Content-Length',
      String(download.object.body.byteLength),
    );
    response.end(Buffer.from(download.object.body));
  }
}
