import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { CurrentUser } from '../../common/security/decorators/current-user.decorator';
import { Roles } from '../../common/security/decorators/roles.decorator';
import { ChatService } from './chat.service';
import { CreateChatConversationDto } from './dto/create-chat-conversation.dto';
import { CreateChatMessageDto } from './dto/create-chat-message.dto';
import { RequestChatHandoffDto } from './dto/request-chat-handoff.dto';

@ApiTags('chat')
@Controller('chat')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Post('conversations')
  createConversation(
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: CreateChatConversationDto,
  ): Promise<object> {
    return this.chat.createConversation(user, dto);
  }

  @Get('conversations')
  listConversations(
    @CurrentUser() user: AuthPrincipal,
  ): Promise<object[]> {
    return this.chat.listConversations(user);
  }

  @Get('handoffs')
  @Roles(UserRole.MANAGER)
  listHandoffs(@CurrentUser() user: AuthPrincipal): Promise<object[]> {
    return this.chat.listHandoffs(user);
  }

  @Get('conversations/:id/messages')
  listMessages(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<object[]> {
    return this.chat.listMessages(user, id);
  }

  @Post('conversations/:id/messages')
  @Throttle({ ai: { limit: 12, ttl: 60_000 } })
  addMessage(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateChatMessageDto,
  ): Promise<object> {
    return this.chat.addMessage(user, id, dto);
  }

  @Post('conversations/:id/handoff')
  requestHandoff(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RequestChatHandoffDto,
  ): Promise<object> {
    return this.chat.requestHandoff(user, id, dto);
  }

  @Post('handoffs/:id/resolve')
  @Roles(UserRole.MANAGER)
  resolveHandoff(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RequestChatHandoffDto,
  ): Promise<object> {
    return this.chat.resolveHandoff(user, id, dto);
  }
}
