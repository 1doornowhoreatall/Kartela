import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

/** Criterion that caused two patient records to be flagged as likely duplicates. */
export type DuplicateCriterion = 'national_id' | 'phone' | 'name_and_dob';

/** Minimal, PHI-masked patient summary included in a duplicate group. */
export interface DuplicatePatientSummary {
  id: string;
  full_name: string;
  date_of_birth: Date;
  national_id: string | null;
  phone: string | null;
  created_at: Date;
}

/** A group of patient records that likely represent the same person. */
export interface DuplicateGroup {
  criterion: DuplicateCriterion;
  /** Matched value (masked for national_id/phone; normalized name + DOB otherwise). */
  match_key: string;
  patients: DuplicatePatientSummary[];
  /** Id of the record suggested as the merge survivor (earliest created_at). NOT applied. */
  suggested_primary_id: string;
}

/** Read-only duplicate detection report for one tenant. */
export interface DuplicateReport {
  generated_at: string;
  total_groups: number;
  groups: DuplicateGroup[];
}

/**
 * Mask an identifier for a diagnostic endpoint: only the last 4 characters
 * are ever exposed; shorter values are fully masked so their content (and
 * length) is not leaked. Null/empty values stay null.
 */
export function maskIdentifier(value: string | null | undefined, visible = 4): string | null {
  if (value == null) return null;
  const v = value.trim();
  if (!v) return null;
  if (v.length <= visible) return '*'.repeat(visible);
  return '*'.repeat(visible) + v.slice(-visible);
}

/** Normalize a name for comparison: trim, collapse internal whitespace, lowercase. */
export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Stable date key for date_of_birth comparison (ignores time components). */
export function dateKey(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/**
 * READ-ONLY duplicate patient detection (cycle-8 carryover).
 *
 * Detects likely duplicate patient records WITHIN a single tenant using three
 * criteria:
 *   1. same national_id (non-null)
 *   2. same phone (non-null)
 *   3. same normalized full_name AND same date_of_birth
 *
 * Patients already merged into another record (merged_into_patient_id != null — see the
 * cycle-10 merge operation, POST /patients/merge) are EXCLUDED: a retired source is
 * never offered as a duplicate suggestion again.
 *
 * This service NEVER merges or mutates records — it only produces a
 * diagnostic report. Merge/write operations are deferred to a later schema
 * cycle. national_id and phone are masked in the response to limit PHI
 * exposure. All queries go through `prisma.client.*` so the tenant RLS
 * transaction established by TenantInterceptor applies; the explicit
 * tenant_id filter is kept as defense in depth.
 */
@Injectable()
export class PatientDuplicateService {
  constructor(private readonly prisma: PrismaService) {}

  async findDuplicates(tenantId: string): Promise<DuplicateReport> {
    const patients = await this.prisma.client.patient.findMany({
      where: { tenant_id: tenantId, merged_into_patient_id: null },
      select: {
        id: true,
        full_name: true,
        date_of_birth: true,
        national_id: true,
        phone: true,
        created_at: true,
      },
      orderBy: { created_at: 'asc' },
    });

    // Defensive sort: even though the query orders by created_at asc, group
    // building must not depend on DB row order for the suggested primary.
    const ordered = [...patients].sort(
      (a, b) => a.created_at.getTime() - b.created_at.getTime() || a.id.localeCompare(b.id),
    );

    const groups: DuplicateGroup[] = [];

    // Criterion 1: same national_id (non-null).
    const byNationalId = this.groupBy(
      ordered.filter((p) => p.national_id != null && p.national_id.trim() !== ''),
      (p) => p.national_id!.trim(),
    );
    for (const [key, members] of byNationalId) {
      if (members.length > 1) {
        groups.push(this.buildGroup('national_id', maskIdentifier(key) ?? key, members));
      }
    }

    // Criterion 2: same phone (non-null).
    const byPhone = this.groupBy(
      ordered.filter((p) => p.phone != null && p.phone.trim() !== ''),
      (p) => p.phone!.trim(),
    );
    for (const [key, members] of byPhone) {
      if (members.length > 1) {
        groups.push(this.buildGroup('phone', maskIdentifier(key) ?? key, members));
      }
    }

    // Criterion 3: same normalized full_name AND same date_of_birth.
    const byNameAndDob = this.groupBy(ordered, (p) => `${normalizeName(p.full_name)}|${dateKey(p.date_of_birth)}`);
    for (const members of byNameAndDob.values()) {
      if (members.length > 1) {
        // Derive a human-readable key from the first member (all members share
        // the same normalized name + DOB by construction).
        const first = members[0];
        const matchKey = `${normalizeName(first.full_name)} (${dateKey(first.date_of_birth)})`;
        groups.push(this.buildGroup('name_and_dob', matchKey, members));
      }
    }

    return {
      generated_at: new Date().toISOString(),
      total_groups: groups.length,
      groups,
    };
  }

  private buildGroup(
    criterion: DuplicateCriterion,
    matchKey: string,
    members: Array<{
      id: string;
      full_name: string;
      date_of_birth: Date;
      national_id: string | null;
      phone: string | null;
      created_at: Date;
    }>,
  ): DuplicateGroup {
    // Patients are fetched ordered by created_at asc, so the first member is
    // the earliest-created record: the suggested merge survivor. Detection
    // only — nothing is merged or mutated here.
    const patients: DuplicatePatientSummary[] = members.map((p) => ({
      id: p.id,
      full_name: p.full_name,
      date_of_birth: p.date_of_birth,
      national_id: maskIdentifier(p.national_id),
      phone: maskIdentifier(p.phone),
      created_at: p.created_at,
    }));
    return {
      criterion,
      match_key: matchKey,
      patients,
      suggested_primary_id: patients[0].id,
    };
  }

  private groupBy<T>(items: T[], keyFn: (item: T) => string): Map<string, T[]> {
    const map = new Map<string, T[]>();
    for (const item of items) {
      const key = keyFn(item);
      const bucket = map.get(key);
      if (bucket) bucket.push(item);
      else map.set(key, [item]);
    }
    return map;
  }
}
