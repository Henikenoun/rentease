import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { CurrentUser } from '../../common/security/decorators/current-user.decorator';
import { Public } from '../../common/security/decorators/public.decorator';
import { SkipCsrf } from '../../common/security/decorators/skip-csrf.decorator';
import { AuthService } from './auth.service';
import { CookieService } from './cookie.service';
import { LoginDto } from './dto/login.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookies: CookieService,
  ) {}

  @Get('me')
  @ApiOperation({ summary: 'Return the current safe user profile' })
  me(@CurrentUser() user: AuthPrincipal): Promise<object> {
    return this.auth.me(user.organizationId, user.userId);
  }

  @Post('login')
  @Public()
  @SkipCsrf()
  @Throttle({ sensitive: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Open a secure browser session' })
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Ip() ipAddress: string,
  ): Promise<object> {
    const result = await this.auth.login(dto, {
      ipAddress,
      userAgent: request.get('user-agent'),
    });
    const csrfToken = this.cookies.setSession(response, result.tokens);
    return { user: result.user, csrfToken };
  }

  @Post('refresh')
  @Public()
  @Throttle({ sensitive: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate access and refresh tokens' })
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Ip() ipAddress: string,
  ): Promise<object> {
    const result = await this.auth.refresh(
      this.cookie(request, 'rentease_refresh'),
      {
        ipAddress,
        userAgent: request.get('user-agent'),
      },
    );
    const csrfToken = this.cookies.setSession(response, result.tokens);
    return { user: result.user, csrfToken };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke the current refresh session' })
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @CurrentUser() user: AuthPrincipal,
    @Ip() ipAddress: string,
  ): Promise<void> {
    await this.auth.logout(
      this.cookie(request, 'rentease_refresh'),
      user.organizationId,
      user.userId,
      ipAddress,
    );
    this.cookies.clearSession(response);
  }

  @Get('csrf')
  @Public()
  @SkipCsrf()
  @ApiOperation({ summary: 'Issue a double-submit CSRF token' })
  csrf(@Res({ passthrough: true }) response: Response): { csrfToken: string } {
    return { csrfToken: this.cookies.setCsrf(response) };
  }

  private cookie(request: Request, name: string): string | undefined {
    const cookies = request.cookies as Record<string, unknown> | undefined;
    const value = cookies?.[name];
    return typeof value === 'string' ? value : undefined;
  }
}
