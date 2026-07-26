import {
  ArgumentsHost,
  Catch,
  ConflictException,
  ExceptionFilter,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(
    exception: Prisma.PrismaClientKnownRequestError,
    host: ArgumentsHost,
  ): void {
    if (exception.code === 'P2002') {
      throw new ConflictException('A record with these values already exists');
    }
    if (exception.code === 'P2025') {
      throw new NotFoundException('Record not found');
    }

    const response = host.switchToHttp().getResponse<{
      status(status: number): { json(body: unknown): void };
    }>();
    response.status(500).json({
      statusCode: 500,
      message: 'Database operation failed',
    });
  }
}
