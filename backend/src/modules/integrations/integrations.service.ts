import { Injectable } from '@nestjs/common';

@Injectable()
export class IntegrationsService {
  status() {
    return {
      fiscalization: {
        provider: process.env.FISCALIZATION_PROVIDER || 'stub',
        ready: Boolean(process.env.DPT_ENDPOINT && process.env.DPT_CERT_PATH && process.env.DPT_KEY_PATH),
        required_for_live: ['DPT_ENDPOINT', 'DPT_CERT_PATH', 'DPT_KEY_PATH', 'DPT_NIPT'],
      },
      signature: {
        provider: process.env.SIGNATURE_PROVIDER || 'local',
        ready: Boolean(process.env.PRESCRIPTION_SIGNING_KEY),
        required_for_live: ['PRESCRIPTION_SIGNING_KEY', 'PRESCRIPTION_CERT_SUBJECT'],
      },
      sms: {
        provider: process.env.SMS_PROVIDER || 'stub',
        ready: Boolean(process.env.SMS_API_KEY),
        required_for_live: ['SMS_API_KEY', 'SMS_SENDER_ID'],
      },
      storage: {
        provider: process.env.STORAGE_PROVIDER || 'local',
        ready: Boolean(process.env.STORAGE_BUCKET || process.env.LOCAL_UPLOAD_DIR),
        required_for_live: ['STORAGE_BUCKET', 'STORAGE_REGION'],
      },
      pacs: {
        provider: process.env.PACS_PROVIDER || 'planned',
        ready: Boolean(process.env.PACS_VIEWER_URL),
        required_for_live: ['PACS_VIEWER_URL', 'DICOM_STORAGE_BUCKET'],
      },
      telemedicine: {
        // HONESTY LABEL (Phase 0): the telemedicine module records sessions and
        // generates a room name + random entry token ONLY. No video/media provider
        // is wired, so this is metadata-only until a provider is integrated.
        provider: process.env.TELEMEDICINE_PROVIDER || 'none',
        ready: Boolean(process.env.TELEMEDICINE_PROVIDER),
        required_for_live: ['TELEMEDICINE_PROVIDER'],
        note: 'Session + room-token records only; no video/media provider connected. Treat as metadata-only.',
      },
    };
  }
}
