import { BadRequestException } from '@nestjs/common';

/**
 * Configurable clinical template engine — master-spec section 8 (Phase-4 foundation).
 *
 * A template's `content` is a JSON array of SECTION descriptors consumed by the
 * encounter renderer (frontend follow-up). Each section:
 *   {
 *     key: string,            // stable field key, unique within the template
 *     label: string,          // display label
 *     type: FieldType,        // text | textarea | select | number | date
 *     required?: boolean,     // default false
 *     options?: string[],     // REQUIRED when type = 'select' (and only allowed then)
 *     defaultValue?: string | number | boolean
 *   }
 *
 * validateTemplateContent enforces this shape and returns a NORMALIZED copy
 * (fixed key order, undefined stripped) so content comparisons for the version
 * bump are stable regardless of the client's JSON key ordering.
 */
export const CLINICAL_TEMPLATE_FIELD_TYPES = ['text', 'textarea', 'select', 'number', 'date'] as const;
export type ClinicalTemplateFieldType = (typeof CLINICAL_TEMPLATE_FIELD_TYPES)[number];

export interface ClinicalTemplateSection {
  key: string;
  label: string;
  type: ClinicalTemplateFieldType;
  required?: boolean;
  options?: string[];
  defaultValue?: string | number | boolean;
}

const ALLOWED_SECTION_KEYS = new Set(['key', 'label', 'type', 'required', 'options', 'defaultValue']);
// Stable field keys: identifiers the renderer binds values to. Letters, digits,
// underscores; must not start with a digit.
const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Validate + normalize a template content array. Throws BadRequestException (400)
 * on any malformed structure. Returns the normalized sections array.
 */
export function validateTemplateContent(content: unknown): ClinicalTemplateSection[] {
  if (!Array.isArray(content)) {
    throw new BadRequestException('content must be an array of section objects');
  }
  if (content.length === 0) {
    throw new BadRequestException('content must contain at least one section');
  }

  const seenKeys = new Set<string>();

  return content.map((raw, index) => {
    const at = `content[${index}]`;
    if (!isPlainObject(raw)) {
      throw new BadRequestException(`${at} must be an object`);
    }

    for (const field of Object.keys(raw)) {
      if (!ALLOWED_SECTION_KEYS.has(field)) {
        throw new BadRequestException(
          `${at} has unknown field '${field}'. Allowed fields: key, label, type, required, options, defaultValue`,
        );
      }
    }

    const { key, label, type, required, options, defaultValue } = raw;

    if (typeof key !== 'string' || key.trim() === '') {
      throw new BadRequestException(`${at}.key must be a non-empty string`);
    }
    if (!KEY_PATTERN.test(key)) {
      throw new BadRequestException(
        `${at}.key must match /^[A-Za-z_][A-Za-z0-9_]*$/ (stable renderer field key)`,
      );
    }
    if (seenKeys.has(key)) {
      throw new BadRequestException(`${at}.key '${key}' is duplicated — section keys must be unique within a template`);
    }
    seenKeys.add(key);

    if (typeof label !== 'string' || label.trim() === '') {
      throw new BadRequestException(`${at}.label must be a non-empty string`);
    }

    if (typeof type !== 'string' || !CLINICAL_TEMPLATE_FIELD_TYPES.includes(type as ClinicalTemplateFieldType)) {
      throw new BadRequestException(
        `${at}.type must be one of: ${CLINICAL_TEMPLATE_FIELD_TYPES.join(', ')}`,
      );
    }

    if (required !== undefined && typeof required !== 'boolean') {
      throw new BadRequestException(`${at}.required must be a boolean`);
    }

    if (options !== undefined) {
      if (type !== 'select') {
        throw new BadRequestException(`${at}.options is only allowed when type = 'select'`);
      }
      if (
        !Array.isArray(options) ||
        options.length === 0 ||
        options.some((o) => typeof o !== 'string' || o.trim() === '')
      ) {
        throw new BadRequestException(`${at}.options must be a non-empty array of strings when type = 'select'`);
      }
    }
    if (type === 'select' && options === undefined) {
      throw new BadRequestException(`${at}.options is required when type = 'select'`);
    }

    if (defaultValue !== undefined) {
      if (type === 'number') {
        if (typeof defaultValue !== 'number' || !Number.isFinite(defaultValue)) {
          throw new BadRequestException(`${at}.defaultValue must be a finite number when type = 'number'`);
        }
      } else if (type === 'select') {
        if (typeof defaultValue !== 'string' || !(options as string[]).includes(defaultValue)) {
          throw new BadRequestException(`${at}.defaultValue must be one of the section options when type = 'select'`);
        }
      } else {
        // text / textarea / date
        if (typeof defaultValue !== 'string') {
          throw new BadRequestException(`${at}.defaultValue must be a string when type = '${type}'`);
        }
      }
    }

    // Normalized section with a FIXED key order so JSON.stringify comparisons
    // (version-bump detection) are stable.
    const normalized: ClinicalTemplateSection = {
      key,
      label: label.trim(),
      type: type as ClinicalTemplateFieldType,
    };
    if (required !== undefined) normalized.required = required;
    if (options !== undefined) normalized.options = [...(options as string[])];
    if (defaultValue !== undefined) normalized.defaultValue = defaultValue;
    return normalized;
  });
}

/**
 * Stable JSON stringify (object keys sorted recursively) for content comparison.
 */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return '[' + value.map(stableStringify).join(',') + ']';
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort();
    return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableStringify((value as any)[k])).join(',') + '}';
  }
  return JSON.stringify(value) ?? 'null';
}
