import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { RAW_RESPONSE_KEY } from '../decorators/raw-response.decorator';

export interface WrappedResponse<T> {
  success: true;
  data: T;
  meta: {
    timestamp: string;
    requestId?: string;
  };
}

@Injectable()
export class ResponseTransformInterceptor<T> implements NestInterceptor<T, WrappedResponse<T>> {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<WrappedResponse<T>> {
    // Routes marked @RawResponse() (e.g. the FHIR R4 layer) bypass the envelope
    // and receive their handler value verbatim. Backward-compatible: every other
    // route is wrapped exactly as before.
    const isRaw = this.reflector.getAllAndOverride<boolean>(RAW_RESPONSE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isRaw) {
      return next.handle() as unknown as Observable<WrappedResponse<T>>;
    }

    const request = context.switchToHttp().getRequest();
    const requestId = request['requestId'];

    return next.handle().pipe(
      map((data) => ({
        success: true as const,
        data,
        meta: {
          timestamp: new Date().toISOString(),
          ...(requestId && { requestId }),
        },
      })),
    );
  }
}
