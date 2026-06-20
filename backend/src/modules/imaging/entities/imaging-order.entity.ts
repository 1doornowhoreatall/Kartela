import { Modality } from '@prisma/client';

export class ImagingOrder {
  id!: string;
  tenant_id!: string;
  patient_id!: string;
  ordered_by_id!: string;
  modality!: Modality;
  body_part!: string;
  status!: string;
  notes?: string | null;
  pacs_study_uid?: string | null;
  pacs_url?: string | null;
  created_at!: Date;
  updated_at!: Date;
  created_by?: string | null;
  updated_by?: string | null;
}
