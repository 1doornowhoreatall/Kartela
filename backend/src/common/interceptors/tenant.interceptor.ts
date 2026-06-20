import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable, from } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TenantContext } from '../context/tenant-context.js';

@Injectable()
export class TenantInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.tenant_id) {
      return next.handle();
    }

    return from(
      this.prisma.runWithTenant(user.tenant_id, async (tx) => {
        return new Promise<any>((resolve, reject) => {
          TenantContext.run({ tenantId: user.tenant_id, userId: user.id, tx }, async () => {
            try {
              const result = await next.handle().toPromise();
              resolve(result);
            } catch (err) {
              reject(err);
            }
          });
        });
      })
    );
  }
}
