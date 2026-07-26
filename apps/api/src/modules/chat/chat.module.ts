import { Module } from '@nestjs/common';
import { BusinessAssistantService } from './business-assistant.service';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';

@Module({
  controllers: [ChatController],
  providers: [ChatService, BusinessAssistantService],
})
export class ChatModule {}
