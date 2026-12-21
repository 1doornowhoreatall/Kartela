import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Response, Request } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('HttpError');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const requestId = request['requestId'];

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse =
      exception instanceof HttpException
        ? exception.getResponse()
        : null;

    let message: any = 'Internal server error';
    let error = 'Internal Server Error';

    if (exceptionResponse) {
      if (typeof exceptionResponse === 'object') {
        const resObj = exceptionResponse as Record<string, any>;
        message = resObj.message || resObj;
        error = resObj.error || error;
      } else {
        message = exceptionResponse;
      }
    }

    const errorPayload = {
      statusCode: status,
      error,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
      ...(requestId && { requestId }),
    };

    // Preserve rate-limit metadata for service-thrown 429s (not only the
    // guard, which sets Retry-After itself).
    if (exceptionResponse && typeof exceptionResponse === 'object') {
      const retryAfter = Number((exceptionResponse as Record<string, any>).retry_after);
      if (status === HttpStatus.TOO_MANY_REQUESTS && Number.isFinite(retryAfter) && retryAfter > 0) {
        response.setHeader('Retry-After', String(Math.ceil(retryAfter)));
        (errorPayload as any).retry_after = Math.ceil(retryAfter);
      }
    }

    if (status === HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `[UnhandledException] ${request.method} ${request.url}`,
        exception instanceof Error ? exception.stack : undefined,
        { requestId },
      );
    } else {
      this.logger.warn(
        `[HttpException] ${request.method} ${request.url} - Status: ${status}`,
        { requestId, message: typeof message === 'string' ? message : JSON.stringify(message) },
      );
    }

    response.status(status).json(errorPayload);
  }
}
