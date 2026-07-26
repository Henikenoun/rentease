import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { CurrentUser } from '../../common/security/decorators/current-user.decorator';
import { Roles } from '../../common/security/decorators/roles.decorator';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { ListPaymentsDto } from './dto/list-payments.dto';
import { UpdatePaymentStatusDto } from './dto/update-payment-status.dto';
import { PaymentsService } from './payments.service';

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthPrincipal,
    @Query() query: ListPaymentsDto,
  ): Promise<object> {
    return this.payments.list(user, query);
  }

  @Get(':id')
  findOne(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<object> {
    return this.payments.findOne(user, id);
  }

  @Post()
  @Roles(UserRole.MANAGER)
  create(
    @CurrentUser() user: AuthPrincipal,
    @Body() dto: CreatePaymentDto,
  ): Promise<object> {
    return this.payments.create(user.organizationId, user.userId, dto);
  }

  @Patch(':id/status')
  @Roles(UserRole.MANAGER)
  transition(
    @CurrentUser() user: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePaymentStatusDto,
  ): Promise<object> {
    return this.payments.transition(
      user.organizationId,
      user.userId,
      id,
      dto,
    );
  }
}
