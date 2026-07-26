import Joi from 'joi';

type Environment = Record<string, unknown>;

const schema = Joi.object<Environment>({
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),
  PORT: Joi.number().port().default(3001),
  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgres', 'postgresql'] })
    .required(),
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  ACCESS_TOKEN_TTL_SECONDS: Joi.number().integer().min(60).default(900),
  REFRESH_TOKEN_TTL_SECONDS: Joi.number()
    .integer()
    .min(3600)
    .default(604800),
  CORS_ORIGINS: Joi.string().default('http://localhost:3000'),
  COOKIE_SECURE: Joi.boolean().default(false),
  COOKIE_DOMAIN: Joi.string().allow('').optional(),
  REDIS_URL: Joi.string()
    .uri({ scheme: ['redis', 'rediss'] })
    .default('redis://localhost:6379'),
  AI_QUEUE_TIMEOUT_MS: Joi.number().integer().min(100).max(10_000).default(1500),
  AI_MAX_RETRIES: Joi.number().integer().min(0).max(5).default(2),
  AI_AUTO_TRIAGE: Joi.boolean().default(false),
  CHAT_AI_ENABLED: Joi.boolean().default(false),
  GEMINI_MODEL: Joi.string().min(1).default('gemini-3.5-flash-lite'),
  AI_PROVIDER_TIMEOUT_MS: Joi.number()
    .integer()
    .min(1_000)
    .max(120_000)
    .default(12_000),
  GEMINI_API_KEY: Joi.string().allow('').optional(),
  MINIO_ENDPOINT: Joi.string().allow('').default(''),
  MINIO_REGION: Joi.string().default('us-east-1'),
  MINIO_ACCESS_KEY: Joi.string().allow('').default(''),
  MINIO_SECRET_KEY: Joi.string().allow('').default(''),
  MINIO_BUCKET_DOCUMENTS: Joi.string()
    .pattern(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/)
    .default('rentease-documents'),
  MINIO_BUCKET_MEDIA: Joi.string()
    .pattern(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/)
    .default('rentease-media'),
  PROPERTY_MEDIA_REMOTE_HOSTS: Joi.string()
    .pattern(/^[a-z0-9.-]+(?:,[a-z0-9.-]+)*$/)
    .default('images.unsplash.com'),
  SWAGGER_ENABLED: Joi.boolean().default(true),
}).unknown(true);

export function validateEnvironment(input: Environment): Environment {
  const { error, value } = schema.validate(input, {
    abortEarly: false,
    convert: true,
  });
  if (error) {
    throw new Error(`Invalid environment configuration: ${error.message}`);
  }
  if (value.JWT_ACCESS_SECRET === value.JWT_REFRESH_SECRET) {
    throw new Error('JWT access and refresh secrets must be different');
  }
  if (value.NODE_ENV === 'production' && value.COOKIE_SECURE !== true) {
    throw new Error('COOKIE_SECURE must be true in production');
  }
  if (
    String(value.CORS_ORIGINS)
      .split(',')
      .some((origin) => origin.trim() === '*')
  ) {
    throw new Error('CORS_ORIGINS cannot contain a wildcard');
  }
  const minioValues = [
    value.MINIO_ENDPOINT,
    value.MINIO_ACCESS_KEY,
    value.MINIO_SECRET_KEY,
  ].map((entry) => String(entry ?? '').trim());
  if (minioValues.some(Boolean) && !minioValues.every(Boolean)) {
    throw new Error(
      'MINIO_ENDPOINT, MINIO_ACCESS_KEY and MINIO_SECRET_KEY must be configured together',
    );
  }
  return value;
}
