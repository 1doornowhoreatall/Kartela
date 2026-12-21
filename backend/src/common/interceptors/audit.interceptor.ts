import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AuditService } from '../../modules/audit/audit.service.js';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);
  private readonly SENSITIVE_FIELDS = new Set([
    'password', 'password_hash', 'mfa_secret', 'mfa_recovery_codes',
    'refresh_token_hash', 'password_reset_token', 'digital_signature',
    'national_id', 'passport_number', 'insurance_policy_number',
  ]);

  constructor(private readonly auditService: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) {
      return next.handle();
    }

    const { method, url, ip, body } = request;
    const userAgent = request.headers['user-agent'];

    return next.handle().pipe(
      tap((data) => {
        try {
          const audit = this.buildAuditEntry(method, url, user, data, body, ip, userAgent);
          if (audit) {
            this.auditService.log(audit).catch((err) => {
              this.logger.error('Audit log failed', err);
            });
          }
        } catch (err) {
          this.logger.error('Audit interceptor error', err);
        }
      })
    );
  }

  private buildAuditEntry(
    method: string,
    url: string,
    user: any,
    data: any,
    body: any,
    ip: string,
    userAgent: string,
  ): any | null {
    let action = '';
    let targetTable = '';
    let targetId = '';
    let newValue: any = undefined;
    const oldValue: any = undefined;

    const match = (pattern: string) => url.includes(pattern);
    const id = url.split('/').pop() || '';

    // Patients
    if (match('/patients')) {
      targetTable = 'patients';
      if (match('/vitals') && method === 'POST') {
        action = 'CREATE_VITAL_SIGNS';
        targetId = id;
        newValue = body;
      } else if (match('/medical-info') && method === 'PATCH') {
        action = 'UPDATE_MEDICAL_INFO';
        targetId = id;
        newValue = body;
      } else if (method === 'GET' && id && id !== 'patients') {
        action = 'VIEW_PATIENT';
        targetId = id;
      } else if (method === 'POST') {
        action = 'CREATE_PATIENT';
        targetId = data?.id;
        newValue = data;
      } else if (method === 'PATCH') {
        action = 'UPDATE_PATIENT';
        targetId = id;
        newValue = body;
      } else if (method === 'DELETE') {
        action = 'DELETE_PATIENT';
        targetId = id;
      }
    }
    // EMR / SOAP
    else if (match('/emr/soap')) {
      targetTable = 'soap_notes';
      if (method === 'POST') {
        // POST /emr/soap/:id/sign and POST /emr/soap/:id/amendments are audited
        // authoritatively by EmrService with precise actions (SIGN_SOAP_NOTE /
        // AMEND_SOAP_NOTE). Skip the generic CREATE_SOAP_NOTE mapping for these
        // suffixes so no duplicate audit row is produced.
        const isServiceManaged = /\/emr\/soap\/[^\/?#]+\/(sign|amendments)\/?$/.test(
          url.split('?')[0],
        );
        if (!isServiceManaged) {
          action = 'CREATE_SOAP_NOTE';
          targetId = data?.id;
          newValue = data;
        }
      } else if (method === 'PATCH') {
        action = 'UPDATE_SOAP_NOTE';
        targetId = id;
        newValue = body;
      } else if (method === 'DELETE') {
        action = 'DELETE_SOAP_NOTE';
        targetId = id;
      } else if (method === 'GET' && id) {
        action = 'VIEW_SOAP_NOTE';
        targetId = id;
      }
    }
    // Prescriptions
    else if (match('/prescriptions')) {
      targetTable = 'prescriptions';
      if (method === 'POST') {
        action = 'CREATE_PRESCRIPTION';
        targetId = data?.id;
        newValue = data;
      } else if (method === 'PATCH') {
        action = 'UPDATE_PRESCRIPTION';
        targetId = id;
        newValue = body;
      } else if (method === 'DELETE') {
        action = 'DELETE_PRESCRIPTION';
        targetId = id;
      } else if (method === 'GET' && id) {
        action = 'VIEW_PRESCRIPTION';
        targetId = id;
      } else if (method === 'GET') {
        action = 'LIST_PRESCRIPTIONS';
      }
    }
    // Billing / Invoices
    else if (match('/billing/invoices')) {
      targetTable = 'invoices';
      if (match('/fiscalize') && method === 'POST') {
        action = 'FISCALIZE_INVOICE';
        targetId = id;
      } else if (method === 'POST') {
        action = 'CREATE_INVOICE';
        targetId = data?.id;
        newValue = data;
      } else if (method === 'PATCH') {
        action = 'UPDATE_INVOICE';
        targetId = id;
        newValue = body;
      } else if (method === 'DELETE') {
        action = 'DELETE_INVOICE';
        targetId = id;
      } else if (method === 'GET' && id) {
        action = 'VIEW_INVOICE';
        targetId = id;
      } else if (method === 'GET') {
        action = 'LIST_INVOICES';
      }
    }
    // Appointments
    else if (match('/appointments')) {
      targetTable = 'appointments';
      if (method === 'POST') {
        action = 'CREATE_APPOINTMENT';
        targetId = data?.id;
        newValue = data;
      } else if (method === 'PATCH') {
        action = 'UPDATE_APPOINTMENT';
        targetId = id;
        newValue = body;
      } else if (method === 'DELETE') {
        action = 'DELETE_APPOINTMENT';
        targetId = id;
      } else if (method === 'GET' && id) {
        action = 'VIEW_APPOINTMENT';
        targetId = id;
      } else if (method === 'GET') {
        action = 'LIST_APPOINTMENTS';
      }
    }
    // Lab Orders
    else if (match('/labs/orders')) {
      if (match('/results') && method === 'PATCH') {
        targetTable = 'lab_results';
        action = 'UPDATE_LAB_RESULT';
        targetId = id;
        newValue = body;
      } else {
        targetTable = 'lab_orders';
        if (method === 'POST') {
          action = 'CREATE_LAB_ORDER';
          targetId = data?.id;
          newValue = data;
        } else if (method === 'PATCH') {
          action = 'UPDATE_LAB_ORDER';
          targetId = id;
          newValue = body;
        } else if (method === 'DELETE') {
          action = 'DELETE_LAB_ORDER';
          targetId = id;
        } else if (method === 'GET' && id) {
          action = 'VIEW_LAB_ORDER';
          targetId = id;
        } else if (method === 'GET') {
          action = 'LIST_LAB_ORDERS';
        }
      }
    }
    // Documents
    else if (match('/documents')) {
      targetTable = 'documents';
      if (method === 'POST') {
        action = 'UPLOAD_DOCUMENT';
        targetId = data?.id;
        newValue = data;
      } else if (method === 'DELETE') {
        action = 'DELETE_DOCUMENT';
        targetId = id;
      } else if (method === 'GET' && id && !match('/download')) {
        action = 'VIEW_DOCUMENT';
        targetId = id;
      } else if (method === 'GET' && match('/download')) {
        action = 'DOWNLOAD_DOCUMENT';
        targetId = id;
      } else if (method === 'GET') {
        action = 'LIST_DOCUMENTS';
      }
    }
    // Users
    else if (match('/users')) {
      targetTable = 'users';
      if (method === 'POST') {
        action = 'CREATE_USER';
        targetId = data?.id;
        newValue = data;
      } else if (method === 'PATCH') {
        action = 'UPDATE_USER';
        targetId = id;
        newValue = body;
      } else if (method === 'DELETE') {
        action = 'DELETE_USER';
        targetId = id;
      } else if (method === 'GET' && id) {
        action = 'VIEW_USER';
        targetId = id;
      } else if (method === 'GET') {
        action = 'LIST_USERS';
      }
    }
    // Tenant Settings
    else if (match('/tenant') && method === 'PATCH') {
      targetTable = 'tenants';
      action = 'UPDATE_TENANT';
      newValue = body;
    }
    // Auth / MFA
    else if (match('/auth/mfa/enable') && method === 'POST') {
      targetTable = 'users';
      action = 'ENABLE_MFA';
      targetId = user.id;
    } else if (match('/auth/mfa/disable') && method === 'POST') {
      targetTable = 'users';
      action = 'DISABLE_MFA';
      targetId = user.id;
    } else if (match('/auth/change-password') && method === 'POST') {
      targetTable = 'users';
      action = 'CHANGE_PASSWORD';
      targetId = user.id;
    }
    // Consent signatures (SEC-11, Phase 0)
    else if (match('/consent')) {
      targetTable = 'consent_signatures';
      if (match('/sign') && method === 'POST') {
        action = 'SIGN_CONSENT';
        targetId = body?.patient_id || '';
        // Never persist the raw signature blob — only consent metadata.
        newValue = {
          consent_type: body?.consent_type || 'GENERAL',
          appointment_id: body?.appointment_id || null,
        };
      } else if (method === 'GET') {
        action = 'VIEW_CONSENTS';
        targetId = id;
      }
    }
    // Waiting-room queue status transitions (SEC-11, Phase 0)
    else if (match('/queue')) {
      targetTable = 'appointments';
      const queueMatch = url.match(/\/queue\/([^\/?#]+)/);
      targetId = queueMatch ? queueMatch[1] : '';
      if (match('/checkin') && method === 'POST') {
        action = 'QUEUE_CHECK_IN';
      } else if (match('/start') && method === 'POST') {
        action = 'QUEUE_START_CONSULTATION';
      } else if (match('/complete') && method === 'POST') {
        action = 'QUEUE_COMPLETE';
      } else if (match('/noshow') && method === 'POST') {
        action = 'QUEUE_MARK_NO_SHOW';
      } else if (match('/status') && method === 'PATCH') {
        action = 'UPDATE_QUEUE_STATUS';
        newValue = body;
      }
    }
    // Telemedicine sessions (SEC-11, Phase 0)
    else if (match('/telemedicine')) {
      targetTable = 'telemedicine_sessions';
      if (method === 'POST' && !match('/messages')) {
        if (match('/end')) {
          action = 'END_TELESESSION';
          const sessionMatch = url.match(/\/telemedicine\/([^\/?#]+)/);
          targetId = sessionMatch ? sessionMatch[1] : '';
        } else {
          action = 'START_TELESESSION';
          targetId = data?.id;
          newValue = data;
        }
      }
    }
    // Inventory stock changes (SEC-11, Phase 0)
    else if (match('/inventory')) {
      if (match('/movements')) {
        targetTable = 'inventory_movements';
        if (method === 'POST') {
          action = 'RECORD_STOCK_MOVEMENT';
          const itemMatch = url.match(/\/inventory\/items\/([^\/?#]+)/);
          targetId = itemMatch ? itemMatch[1] : '';
          newValue = body;
        }
      } else if (match('/items')) {
        targetTable = 'inventory_items';
        if (method === 'POST') {
          action = 'CREATE_INVENTORY_ITEM';
          targetId = data?.id;
          newValue = data;
        } else if (method === 'PATCH') {
          action = 'UPDATE_INVENTORY_ITEM';
          targetId = id;
          newValue = body;
        } else if (method === 'DELETE') {
          action = 'DELETE_INVENTORY_ITEM';
          targetId = id;
        }
      }
    }

    if (!action) return null;

    return {
      tenantId: user.tenant_id,
      userId: user.id,
      action,
      targetTable,
      targetId,
      ipAddress: ip,
      userAgent,
      newValue: newValue ? JSON.stringify(this.redactSensitiveFields(newValue)).substring(0, 4000) : undefined,
      oldValue: oldValue ? JSON.stringify(this.redactSensitiveFields(oldValue)).substring(0, 4000) : undefined,
    };
  }

  private redactSensitiveFields(data: any): any {
    if (!data || typeof data !== 'object') return data;
    const redacted = { ...data };
    for (const key of Object.keys(redacted)) {
      if (this.SENSITIVE_FIELDS.has(key)) {
        redacted[key] = '[REDACTED]';
      } else if (typeof redacted[key] === 'object' && redacted[key] !== null) {
        redacted[key] = this.redactSensitiveFields(redacted[key]);
      }
    }
    return redacted;
  }
}
