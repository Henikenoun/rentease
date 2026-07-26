import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { AiController } from './ai.controller';
import { AI_QUEUE_NAME } from './ai.constants';
import { AiQueueService } from './ai-queue.service';

@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const redisUrl = new URL(config.getOrThrow<string>('REDIS_URL'));
        return {
          connection: {
            host: redisUrl.hostname,
            port: Number(redisUrl.port || 6379),
            username: redisUrl.username
              ? decodeURIComponent(redisUrl.username)
              : undefined,
            password: redisUrl.password
              ? decodeURIComponent(redisUrl.password)
              : undefined,
            tls:
              redisUrl.protocol === 'rediss:'
                ? { servername: redisUrl.hostname }
                : undefined,
            connectTimeout: config.getOrThrow<number>('AI_QUEUE_TIMEOUT_MS'),
            maxRetriesPerRequest: 1,
          },
        };
      },
    }),
    BullModule.registerQueueAsync({
      name: AI_QUEUE_NAME,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        defaultJobOptions: {
          attempts: config.getOrThrow<number>('AI_MAX_RETRIES') + 1,
          backoff: { type: 'exponential' as const, delay: 1_000 },
          removeOnComplete: 100,
          removeOnFail: 1_000,
        },
      }),
    }),
  ],
  controllers: [AiController],
  providers: [AiQueueService],
  exports: [AiQueueService],
})
export class AiModule {}
