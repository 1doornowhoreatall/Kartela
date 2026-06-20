import { ExceptionFilter, Catch, ArgumentsHost, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response, Request } from 'express';

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('PrismaError');

  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const requestId = request['requestId'];

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'A database error occurred';
    let error = 'Database Error';

    switch (exception.code) {
      case 'P2002':
        status = HttpStatus.CONFLICT;
        error = 'Conflict';
        message = 'A record with the provided details already exists';
        break;
      case 'P2025':
        status = HttpStatus.NOT_FOUND;
        error = 'Not Found';
        message = 'The requested record was not found';
        break;
      case 'P2003':
        status = HttpStatus.BAD_REQUEST;
        error = 'Foreign Key Constraint Failed';
        message = 'The referenced record does not exist';
        break;
      case 'P2014':
        status = HttpStatus.CONFLICT;
        error = 'Relation Violation';
        message = 'Cannot delete this record because it is referenced by other records';
        break;
      case 'P2016':
        status = HttpStatus.NOT_FOUND;
        error = 'Not Found';
        message = 'The requested record could not be found';
        break;
      case 'P2024':
        status = HttpStatus.GATEWAY_TIMEOUT;
        error = 'Database Timeout';
        message = 'The operation timed out while communicating with the database';
        break;
      default:
        break;
    }

    this.logger.error(
      `[${exception.code}] ${request.method} ${request.url} - ${message}`,
      exception instanceof Error ? exception.stack : undefined,
      { requestId },
    );

    response.status(status).json({
      statusCode: status,
      error,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
      requestId,
    });
  }
}
