import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { CurrentUser } from '../../common/security/decorators/current-user.decorator';
import { DashboardService } from './dashboard.service';

@ApiTags('dashboard')
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get(['', 'summary'])
  summary(@CurrentUser() user: AuthPrincipal): Promise<object> {
    return this.dashboard.summary(user);
  }
}
