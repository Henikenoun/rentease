import { Module } from '@nestjs/common';
import { DocumentsModule } from '../documents/documents.module';
import { PropertiesController } from './properties.controller';
import { PropertiesService } from './properties.service';
import { PropertyMediaService } from './property-media.service';

@Module({
  imports: [DocumentsModule],
  controllers: [PropertiesController],
  providers: [PropertiesService, PropertyMediaService],
})
export class PropertiesModule {}
