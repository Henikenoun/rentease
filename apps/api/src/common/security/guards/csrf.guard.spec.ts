import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CsrfGuard } from './csrf.guard';

function contextWith(tokens: {
  cookie?: string;
  header?: string;
}): ExecutionContext {
  return {
    getHandler: () => function handler() {},
    getClass: () => class TestController {},
    switchToHttp: () => ({
      getRequest: () => ({
        method: 'POST',
        cookies: {
          rentease_access: 'access-token',
          rentease_csrf: tokens.cookie,
        },
        headers: { 'x-csrf-token': tokens.header },
      }),
    }),
  } as unknown as ExecutionContext;
}

describe('CsrfGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue(false),
  } as unknown as Reflector;
  const guard = new CsrfGuard(reflector);

  it('allows matching double-submit tokens', () => {
    expect(
      guard.canActivate(contextWith({ cookie: 'token', header: 'token' })),
    ).toBe(true);
  });

  it('rejects a cookie-authenticated mutation without matching header', () => {
    expect(() =>
      guard.canActivate(contextWith({ cookie: 'token', header: 'wrong' })),
    ).toThrow(ForbiddenException);
  });
});
