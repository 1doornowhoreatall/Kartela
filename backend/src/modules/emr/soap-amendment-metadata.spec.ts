import * as fs from 'fs';
import * as path from 'path';

/**
 * Contract guard for migration 20261221800000_soap_amendment_metadata.
 *
 * The unit suite mocks Prisma, so the storage-layer immutability trigger is
 * verified here statically: the replacement function must keep blocking
 * clinical-content UPDATEs and DELETEs on SIGNED soap notes (original
 * exception message + app.bypass_rls escape hatch) while permitting
 * metadata-only UPDATEs (amendment_reason / superseded_by / updated_at).
 * Live-database behaviour is additionally covered by tests/rls/
 * 03_immutability_triggers.sql (T1/T2/T3/T7) when a PostgreSQL instance is
 * available.
 */
describe('20261221800000_soap_amendment_metadata migration contract', () => {
  const migrationPath = path.resolve(__dirname, '../../../../prisma/migrations/20261221800000_soap_amendment_metadata/migration.sql');
  let sql: string;

  beforeAll(() => {
    sql = fs.readFileSync(migrationPath, 'utf8');
  });

  it('migration file exists', () => {
    expect(fs.existsSync(migrationPath)).toBe(true);
  });

  it('replaces the prevent_signed_soap_note_modification function idempotently', () => {
    expect(sql).toMatch(/DROP TRIGGER IF EXISTS "prevent_signed_soap_note_modification" ON "soap_notes";/);
    expect(sql).toMatch(/DROP FUNCTION IF EXISTS "prevent_signed_soap_note_modification"\(\);/);
    expect(sql).toMatch(/CREATE OR REPLACE FUNCTION "prevent_signed_soap_note_modification"\(\)/);
  });

  it('re-installs the BEFORE UPDATE OR DELETE row trigger on soap_notes', () => {
    expect(sql).toMatch(/CREATE TRIGGER "prevent_signed_soap_note_modification"\s+BEFORE UPDATE OR DELETE ON "soap_notes"\s+FOR EACH ROW/);
  });

  it('keeps the app.bypass_rls maintenance escape hatch', () => {
    expect(sql).toMatch(/current_setting\('app\.bypass_rls', true\) = 'true'/);
  });

  it('keeps the original immutability exception message', () => {
    expect(sql).toContain('is SIGNED and cannot be modified or deleted');
    expect(sql).toContain('File an amendment (POST /emr/soap/%/amendments) instead.');
  });

  it('blocks clinical content and status changes on SIGNED notes', () => {
    for (const col of ['subjective', 'objective', 'assessment', 'plan', 'status']) {
      expect(sql).toMatch(new RegExp(`NEW\\.${col} IS DISTINCT FROM OLD\\.${col}`));
    }
    // Signature integrity is protected too.
    expect(sql).toMatch(/NEW\.signed_by IS DISTINCT FROM OLD\.signed_by/);
    expect(sql).toMatch(/NEW\.signed_at IS DISTINCT FROM OLD\.signed_at/);
  });

  it('still refuses DELETE on SIGNED notes', () => {
    const deleteBranch = sql.slice(sql.indexOf("IF TG_OP = 'DELETE' THEN"), sql.indexOf('END IF;', sql.indexOf("IF TG_OP = 'DELETE' THEN")));
    expect(deleteBranch).toContain('RAISE EXCEPTION');
  });

  it('permits metadata-only UPDATEs by comparing only the reserved columns as writable', () => {
    // amendment_reason / superseded_by must NOT appear in any IS DISTINCT FROM guard:
    // they are the columns the amendment flow is allowed to stamp on SIGNED rows.
    const guardStart = Math.max(0, sql.indexOf('IS DISTINCT FROM OLD.subjective') - 200);
    const guardBlock = sql.slice(guardStart, sql.indexOf('THEN', sql.indexOf('NEW.updated_by IS DISTINCT FROM OLD.updated_by')));
    expect(guardBlock).not.toMatch(/NEW\.amendment_reason IS DISTINCT FROM/);
    expect(guardBlock).not.toMatch(/NEW\.superseded_by IS DISTINCT FROM/);
    expect(guardBlock).not.toMatch(/NEW\.updated_at IS DISTINCT FROM/);
  });

  it('does not alter table schema (metadata-only, additive migration)', () => {
    expect(sql).not.toMatch(/ALTER TABLE "soap_notes"/);
    expect(sql).not.toMatch(/UPDATE "?soap_notes"?\s+SET/i);
  });
});
