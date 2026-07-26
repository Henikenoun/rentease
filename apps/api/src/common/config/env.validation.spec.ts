import { validateEnvironment } from './env.validation';

const validEnvironment = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://user:password@localhost:5432/rentease',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
};

describe('validateEnvironment', () => {
  it('applies safe runtime defaults', () => {
    const environment = validateEnvironment(validEnvironment);
    expect(environment.PORT).toBe(3001);
    expect(environment.ACCESS_TOKEN_TTL_SECONDS).toBe(900);
    expect(environment.AI_AUTO_TRIAGE).toBe(false);
    expect(environment.PROPERTY_MEDIA_REMOTE_HOSTS).toBe(
      'images.unsplash.com',
    );
  });

  it('enables automatic triage only when explicitly configured', () => {
    const environment = validateEnvironment({
      ...validEnvironment,
      AI_AUTO_TRIAGE: 'true',
    });
    expect(environment.AI_AUTO_TRIAGE).toBe(true);
  });

  it('rejects a shared JWT secret', () => {
    expect(() =>
      validateEnvironment({
        ...validEnvironment,
        JWT_REFRESH_SECRET: validEnvironment.JWT_ACCESS_SECRET,
      }),
    ).toThrow('must be different');
  });

  it('requires secure cookies in production', () => {
    expect(() =>
      validateEnvironment({
        ...validEnvironment,
        NODE_ENV: 'production',
        COOKIE_SECURE: false,
      }),
    ).toThrow('COOKIE_SECURE must be true');
  });

  it('rejects malformed remote media host allowlists', () => {
    expect(() =>
      validateEnvironment({
        ...validEnvironment,
        PROPERTY_MEDIA_REMOTE_HOSTS: 'images.unsplash.com,http://localhost',
      }),
    ).toThrow('PROPERTY_MEDIA_REMOTE_HOSTS');
  });
});
