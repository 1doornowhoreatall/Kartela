import { Logger } from '@nestjs/common';
import { of } from 'rxjs';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { AuditService } from './audit.service.js';

/**
 * SEC-11 (Phase 0) coverage: the URL allowlist inside AuditInterceptor must
 * produce audit entries for consent signing, queue status changes,
 * telemedicine session start/end, and inventory stock changes.
 */
function makeContext(method: string, url: string, body: any, responseData: any) {
  const request = {
    method,
    url,
    ip: '10.0.0.1',
    headers: { 'user-agent': 'jest-test' },
    body,
    user: { id: 'user-1', tenant_id: 'tenant-1', role: 'DOCTOR' },
  };
  const context = { switchToHttp: () => ({ getRequest: () => request }) } as any;
  const next = { handle: () => of(responseData) } as any;
  return { context, next };
}

describe('AuditInterceptor SEC-11 coverage', () => {
  let auditService: Record<string, jest.Mock>;
  let interceptor: AuditInterceptor;

  beforeEach(() => {
    jest.clearAllMocks();
    auditService = { log: jest.fn().mockResolvedValue(undefined) };
    interceptor = new AuditInterceptor(auditService as unknown as AuditService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  function run(method: string, url: string, body: any, data: any): Promise<void> {
    const { context, next } = makeContext(method, url, body, data);
    return new Promise<void>((resolve) => {
      interceptor.intercept(context, next).subscribe({
        complete: () => resolve(),
        error: () => resolve(),
      });
    });
  }

  describe('consent signing', () => {
    it('audits POST /consent/sign without persisting the signature blob', async () => {
      await run(
        'POST',
        '/consent/sign',
        { patient_id: 'pat-1', signature_data: 'data:image/png;base64,SECRETBLOB', consent_type: 'TREATMENT', appointment_id: 'apt-1' },
        { id: 'consent-1' },
      );

      expect(auditService.log).toHaveBeenCalledTimes(1);
      const entry = auditService.log.mock.calls[0][0];
      expect(entry).toMatchObject({
        tenantId: 'tenant-1',
        userId: 'user-1',
        action: 'SIGN_CONSENT',
        targetTable: 'consent_signatures',
        targetId: 'pat-1',
      });
      expect(entry.newValue).toContain('TREATMENT');
      expect(entry.newValue).not.toContain('SECRETBLOB');
    });

    it('audits GET /consent/patient/:patientId', async () => {
      await run('GET', '/consent/patient/pat-9', undefined, []);
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'VIEW_CONSENTS', targetTable: 'consent_signatures', targetId: 'pat-9' }),
      );
    });
  });

  describe('queue operations', () => {
    it.each([
      ['/queue/apt-1/checkin', 'QUEUE_CHECK_IN'],
      ['/queue/apt-1/start', 'QUEUE_START_CONSULTATION'],
      ['/queue/apt-1/complete', 'QUEUE_COMPLETE'],
      ['/queue/apt-1/noshow', 'QUEUE_MARK_NO_SHOW'],
    ])('audits POST %s as %s', async (url, expectedAction) => {
      await run('POST', url, undefined, { id: 'apt-1' });
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: expectedAction,
          targetTable: 'appointments',
          targetId: 'apt-1',
        }),
      );
    });

    it('audits PATCH /queue/:id/status', async () => {
      await run('PATCH', '/queue/apt-2/status', { status: 'CHECKED_IN', notes: 'n' }, { id: 'apt-2' });
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'UPDATE_QUEUE_STATUS', targetTable: 'appointments', targetId: 'apt-2' }),
      );
    });

    it('does not audit read-only queue listings', async () => {
      await run('GET', '/queue', undefined, []);
      await run('GET', '/queue/stats', undefined, {});
      expect(auditService.log).not.toHaveBeenCalled();
    });
  });

  describe('telemedicine sessions', () => {
    it('audits session start (POST /telemedicine)', async () => {
      await run('POST', '/telemedicine', { appointment_id: 'apt-1' }, { id: 'sess-1' });
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'START_TELESESSION', targetTable: 'telemedicine_sessions', targetId: 'sess-1' }),
      );
    });

    it('audits session end (POST /telemedicine/:id/end)', async () => {
      await run('POST', '/telemedicine/sess-2/end', undefined, { id: 'sess-2', status: 'ENDED' });
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'END_TELESESSION', targetTable: 'telemedicine_sessions', targetId: 'sess-2' }),
      );
    });
  });

  describe('inventory stock changes', () => {
    it('audits POST /inventory/items/:id/movements', async () => {
      await run('POST', '/inventory/items/item-1/movements', { movement_type: 'OUT', quantity: 5 }, { id: 'mov-1' });
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'RECORD_STOCK_MOVEMENT',
          targetTable: 'inventory_movements',
          targetId: 'item-1',
        }),
      );
    });

    it('audits item create/update/delete', async () => {
      await run('POST', '/inventory/items', { name: 'Syrup' }, { id: 'item-1' });
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'CREATE_INVENTORY_ITEM', targetTable: 'inventory_items', targetId: 'item-1' }),
      );

      await run('PATCH', '/inventory/items/item-2', { quantity: 3 }, { id: 'item-2' });
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'UPDATE_INVENTORY_ITEM', targetTable: 'inventory_items', targetId: 'item-2' }),
      );

      await run('DELETE', '/inventory/items/item-3', undefined, { id: 'item-3' });
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'DELETE_INVENTORY_ITEM', targetTable: 'inventory_items', targetId: 'item-3' }),
      );
    });
  });

  describe('SOAP note actions (duplicate audit regression)', () => {
    it('still maps plain note creation POST /emr/soap to CREATE_SOAP_NOTE', async () => {
      await run('POST', '/emr/soap', { subjective: 's' }, { id: 'soap-1' });
      expect(auditService.log).toHaveBeenCalledTimes(1);
      expect(auditService.log.mock.calls[0][0]).toMatchObject({
        action: 'CREATE_SOAP_NOTE',
        targetTable: 'soap_notes',
      });
    });

    it('does NOT map POST /emr/soap/:id/sign — EmrService writes SIGN_SOAP_NOTE itself', async () => {
      await run('POST', '/emr/soap/soap-9/sign', undefined, { id: 'soap-9', status: 'SIGNED' });
      expect(auditService.log).not.toHaveBeenCalled();
    });

    it('does NOT map POST /emr/soap/:id/amendments — EmrService writes AMEND_SOAP_NOTE itself', async () => {
      await run('POST', '/emr/soap/soap-9/amendments', { reason: 'typo' }, { amendment: { id: 'am-1' } });
      expect(auditService.log).not.toHaveBeenCalled();
    });

    it('still skips sign when a query string is present', async () => {
      await run('POST', '/emr/soap/soap-9/sign?force=1', undefined, { id: 'soap-9' });
      expect(auditService.log).not.toHaveBeenCalled();
    });

    it('keeps UPDATE_SOAP_NOTE mapping for PATCH /emr/soap/:id', async () => {
      await run('PATCH', '/emr/soap/soap-9', { plan: 'updated' }, { id: 'soap-9' });
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'UPDATE_SOAP_NOTE', targetTable: 'soap_notes', targetId: 'soap-9' }),
      );
    });
  });

  describe('failure handling', () => {
    it('does not break the request when the audit write fails, and logs the failure', async () => {
      const errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
      auditService.log.mockRejectedValue(new Error('audit db down'));

      await expect(run('POST', '/consent/sign', { patient_id: 'pat-1', signature_data: 'x' }, { id: 'c1' })).resolves.toBeUndefined();
      expect(errorSpy).toHaveBeenCalledWith('Audit log failed', expect.any(Error));
    });

    it('skips auditing for unauthenticated requests', async () => {
      const request = { method: 'POST', url: '/consent/sign', ip: '10.0.0.1', headers: {}, body: {}, user: undefined };
      const context = { switchToHttp: () => ({ getRequest: () => request }) } as any;
      await new Promise<void>((resolve) => {
        interceptor.intercept(context, { handle: () => of({}) } as any).subscribe({
          complete: () => resolve(),
          error: () => resolve(),
        });
      });
      expect(auditService.log).not.toHaveBeenCalled();
    });
  });

  describe('redaction (regression)', () => {
    it('still redacts sensitive fields in audit payloads', async () => {
      await run('PATCH', '/users/user-9', { password: 'sup3rsecret', email: 'x@y.z' }, { id: 'user-9' });
      const entry = auditService.log.mock.calls[0][0];
      expect(entry.newValue).toContain('[REDACTED]');
      expect(entry.newValue).not.toContain('sup3rsecret');
    });
  });
});
