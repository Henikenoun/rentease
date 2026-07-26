import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { CurrentUser } from '../../common/security/decorators/current-user.decorator';
import { Roles } from '../../common/security/decorators/roles.decorator';
import { CreatePropertyMediaDto } from './dto/create-property-media.dto';
import { UploadPropertyMediaDto } from './dto/upload-property-media.dto';
import { CreatePropertyDto } from './dto/create-property.dto';
import { ListPropertiesDto } from './dto/list-properties.dto';
import { UpdatePropertyDto } from './dto/update-property.dto';
import { PropertiesService } from './properties.service';
import {
  PropertyMediaService,
  UploadedPropertyImage,
} from './property-media.service';

@ApiTags('properties')
@Controller('properties')
export class PropertiesController {
  constructor(
    private readonly properties: PropertiesService,
    private readonly media: PropertyMediaService,
  ) {}

  @Get(':propertyId/media')
  listMedia(
    @CurrentUser() user: AuthPrincipal,
    @Param('propertyId', ParseUUIDPipe) propertyId: string,
  ): Promise<object[]> {
    return this.media.list(user, propertyId);
  }

  @Post(':propertyId/media')
  @Roles(UserRole.MANAGER)
  createMedia(
    @CurrentUser() user: AuthPrincipal,
    @Param('propertyId', ParseUUIDPipe) propertyId: string,
    @Body() dto: CreatePropertyMediaDto,
  ): Promise<object> {
    return this.media.createExternal(
      user.organizationId,
      user.userId,
      propertyId,
      dto,
    );
  }

  @Post(':propertyId/media/upload')
  @Roles(UserRole.MANAGER)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    }),
  )
  uploadMedia(
    @CurrentUser() user: AuthPrincipal,
    @Param('propertyId', ParseUUIDPipe) propertyId: string,
    @Body() dto: UploadPropertyMediaDto,
    @UploadedFile() file?: UploadedPropertyImage,
  ): Promise<object> {
    if (!file) {
      throw new BadRequestException('An image file is required');
    }
    return this.media.upload(
      user.organizationId,
      user.userId,
      propertyId,
      dto,
      file,
    );
  }

  @Get(':propertyId/media/:mediaId/content')
  async downloadMedia(
    @CurrentUser() user: AuthPrincipal,
    @Param('propertyId', ParseUUIDPipe) propertyId: string,
    @Param('mediaId', ParseUUIDPipe) mediaId: string,
    @Res() response: Response,
  ): Promise<void> {
    const download = await this.media.download(user, propertyId, mediaId);
    response.setHeader('Content-Type', download.contentType);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, max-age=300');
    response.setHeader('ETag', `"${download.etag}"`);
    response.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(download.fileName)}`,
    );
    response.setHeader(
      'Content-Length',
      String(download.object.body.byteLength),
    );
    response.end(Buffer.from(download.object.body));
  }

  @Delete(':propertyId/media/:mediaId')
  @Roles(UserRole.MANAGER)
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteMedia(
    @CurrentUser() user: AuthPrincipal,
    @Param('propertyId', ParseUUIDPipe) propertyId: string,
    @Param('mediaId', ParseUUIDPipe) mediaId: string,
  ): Promise<void> {
    return this.media.remove(
      user.organizationId,
      user.userId,
      propertyId,
      mediaId,
    );
  }

  @Get()
  list(
    @CurrentUser() user: AuthPrincipal,
    @Query() query: ListPropertiesDto,
  ): Promise<object> {
    return this.properties.list(user, query);
  }

  @Get(':id')
  findOne(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<object> {
    return this.properties.findOne(user, id);
  }

  @Post()
  @Roles(UserRole.MANAGER)
  create(
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: CreatePropertyDto,
  ): Promise<object> {
    return this.properties.create(user.organizationId, user.userId, dto);
  }

  @Patch(':id')
  @Roles(UserRole.MANAGER)
  update(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePropertyDto,
  ): Promise<object> {
    return this.properties.update(
      user.organizationId,
      user.userId,
      id,
      dto,
    );
  }
}
