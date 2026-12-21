/**
 * Shared types + helpers for the clinical template engine (Phase 4).
 *
 * Backend contract (FINALIZED):
 *  - GET /emr/clinical-templates?specialty=<S> -> tenant's active templates:
 *    { id, specialty, name, version, content: Section[], is_active, created_at, updated_at }.
 *  - Section = { key, label, type: 'text'|'textarea'|'select'|'number'|'date',
 *              required?, options?, defaultValue? } — form values bind by `key`.
 *  - POST /emr/soap and PATCH /emr/soap/:id accept optional template_id,
 *    template_version (omit to let the server snapshot the current version) and
 *    template_data ({ [sectionKey]: string | number | boolean }).
 */

export type ClinicalTemplateFieldType = 'text' | 'textarea' | 'select' | 'number' | 'date';

export interface ClinicalTemplateSection {
  key: string;
  label: string;
  type: ClinicalTemplateFieldType;
  required?: boolean;
  options?: string[];
  defaultValue?: string | number | boolean;
}

export interface ClinicalTemplate {
  id: string;
  specialty: string;
  name: string;
  version: number;
  content: ClinicalTemplateSection[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** template_data shape: section key -> recorded value. */
export type TemplateData = Record<string, string | number | boolean>;

/** A template the clinician picked and filled in, ready to attach to a SOAP note. */
export interface SelectedTemplate {
  template_id: string;
  name: string;
  version: number;
  data: TemplateData;
}

/**
 * Build the SOAP create/update payload fragment for a selected template.
 * template_version is intentionally OMITTED so the server snapshots the
 * template's current version. Returns {} when no template is in use, so
 * existing save behavior is unchanged.
 */
export function templatePayload(
  sel: SelectedTemplate | null | undefined,
): { template_id: string; template_data: TemplateData } | Record<string, never> {
  if (!sel) return {};
  return { template_id: sel.template_id, template_data: sel.data };
}