# Kartela.al — Incident Response Runbook

**Scope:** security and clinical-data incidents on the Kartela.al multi-tenant EMR (cross-tenant exposure, credential compromise, signed-record tampering, data loss, availability).
**Grounded in:** the actual controls in this repo — PostgreSQL RLS tenant isolation, append-only `audit_logs`, immutable signed records (`docs/DATABASE.md`), the backup/restore scripts, and the credential-rotation runbook. Where this runbook touches **legal obligations, it deliberately stops short of asserting specifics** — those require qualified counsel (see §5).

---

## 1. Severity levels

| Level | Definition | Examples | Response tempo |
|-------|------------|----------|----------------|
| **SEV-1** | Confirmed or strongly suspected PHI exposure across tenants, or systemic credential compromise | Cross-tenant data leak; prod credentials compromised; RLS bypassed | Immediate; all hands; legal notification track (§5) starts in parallel |
| **SEV-2** | Single-tenant data issue or clinical-record integrity problem | One tenant's records exposed/mutated; signed record altered; demo accounts live in prod | Immediate containment, same-day review |
| **SEV-3** | Availability / degradation without data exposure | Backend down, DB unreachable, cron jobs failing | Business-hours fix; monitor via watchdog |
| **SEV-4** | Minor / no data impact | Single failed login spike, non-sensitive bug | Backlog |

**First question for any incident: which tenant(s) are affected, and is another tenant's data in scope?** Tenant isolation is the key control — see §2.

## 2. Immediate containment

Containment order matters. Do the reversible, evidence-preserving steps first.

1. **Assess the isolation boundary.** RLS (`tenant_isolation` policies, `ENABLE + FORCE`) is the primary containment control **only where it is active**. Check whether the production cutover to the `kartela_app` role has happened (`docs/RLS_ROLLOUT.md` §6–7 verification probes). If RLS is not yet active, isolation rests on application-level tenant scoping — treat any tenant-filter bug as SEV-1 until proven otherwise.
2. **Stop the bleeding at the identity layer** (all reversible, per `docs/CREDENTIAL_ROTATION.md` §2.2):
   - Disable affected user accounts (`users.is_active = false`) — login is rejected for inactive users.
   - Revoke sessions: clear `refresh_token_hash` (kills refresh tokens; access tokens expire within 15 minutes by design).
   - For compromised platform admins: same against `platform_admins`, then rotate `ADMIN_JWT_SECRET`.
3. **Rotate credentials on a compromise suspicion** — follow `docs/CREDENTIAL_ROTATION.md` (Redis, JWT/refresh/admin secrets, `PRESCRIPTION_SIGNING_KEY`, `MFA_ENCRYPTION_KEY`, `CRON_SECRET`). **Note the ordering tension:** rotating JWT secrets invalidates live tokens (good for containment) but also ends attacker sessions you may want to observe — capture session/audit evidence (§3) before rotating where feasible.
4. **Disable exposed cron/internal endpoints** if their secret is compromised: `CRON_SECRET` is fail-closed — unsetting (or weakening) it disables the `/cron/*` endpoints with 401 until restored.
5. **Do NOT delete or mutate data as containment.** Audit logs are append-only by design and signed records are immutable by design; deleting rows destroys evidence and violates the record-integrity model (D-05 in `docs/DECISIONS.md`). The only sanctioned write paths during an incident are the transaction-local `app.bypass_rls` maintenance operations, and each must be logged as an incident action.
6. **Public booking portal abuse** (unauthenticated cancel probing): the HMAC cancellation token + tenant validation (exists+active, generic 404) are the controls; block at the edge (Caddy/proxy) if abuse is ongoing.

## 3. Evidence preservation

- **`audit_logs` is your immutable evidence base:** append-only at the DB level (SELECT + INSERT policies only; **no UPDATE policy**; DELETE only via the maintenance bypass used by the retention purge — `docs/DATABASE.md` §5). Query it early: actions, targets, old/new values, IP, user agent, per tenant.
- **Preserve, don't alter:** export relevant `audit_logs` rows (and `prescription_audits`, `soap_note_amendments`, `appointment_status_history`, `odontogram_history`, `recall_logs` where relevant) to incident storage **before** any retention purge or credential rotation that could disturb the environment.
- **Take a backup snapshot** of the affected database state (`scripts/backup.sh` produces a `pg_dump` + uploads archive; keep the file, do not overwrite) so the pre-incident state is recoverable for forensics.
- **Preserve application logs** (Nest logs, Caddy access logs, watchdog output — `scripts/healthcheck.sh` / `docs/OPERATIONS.md`). Note: audit-write failures are logged loudly by `AuditService` (Logger.error) — check for those; a gap in audit entries during the window is itself evidence.
- **Record every incident action taken** (who, when, what SQL/endpoint, why) in the incident file — including any `app.bypass_rls` usage.

## 4. Recovery

1. **Restore from backup when data is lost or corrupted.** Tooling: `scripts/backup.sh` (daily cron, 14-day retention, optional offsite upload via `AWS_S3_BUCKET` / `RCLONE_REMOTE` / `BACKUP_UPLOAD_COMMAND` — `docs/OPERATIONS.md`), `scripts/verify-backup.sh`, and `scripts/restore-drill.sh` (restores a `pg_dump` into a **throwaway** database `restore_drill_<timestamp>`, runs sanity queries, drops it; never touches the production DB).
   - **Honest status:** the restore drill is tooling-ready but has **not been run against a real production backup** — that execution is a launch gate (`docs/PHASE1_LAUNCH_READINESS.md` §3 item 4). Offsite **encrypted** backups are also a launch gate (item 5). Until then, recovery capability is unproven — treat any data-loss incident as high-risk and escalate immediately.
2. **Re-verify isolation after recovery:** run `scripts/test-rls.sh` (12 isolation + 7 immutability assertions) against the restored environment; confirm the app role is still non-superuser and RLS flags are set (`docs/RLS_ROLLOUT.md` §7 probes).
3. **Re-enable services** in dependency order: DB → backend health (`GET /health/live`, `/health/ready`) → cron jobs (with a fresh, strong `CRON_SECRET`) → frontend.
4. **Confirm the fix with tests, not vibes:** the repo's gates are the regression net — unit suite, `rls-isolation` CI job, immutability suite, e2e journeys (`docs/E2E_CI.md`). Add a regression test for the incident class before closing.

## 5. Notification & legal obligations — qualified review required

**This runbook does not state statutory deadlines, thresholds, or authorities. Those determinations require qualified legal review.**

- **Albania:** Kartela.al processes personal data (health data = special category) of Albanian data subjects under the national personal-data-protection framework (Law no. 124/2024 on the protection of personal data and related secondary legislation). **Whether and how a given incident triggers notification obligations — to the supervisory authority, to affected data subjects, and within what timeframe — must be assessed by qualified Albanian legal counsel for each incident.** Do not rely on this document for that determination.
- **GDPR (where applicable):** if any affected data subjects or operations fall under GDPR scope, breach-notification duties (supervisory authority / data subjects) may apply on different timelines. Again: counsel decides scope and timing per incident.
- **Clinical/professional angle:** altered or exposed medical records may additionally implicate medical-professional record-keeping duties and clinic (tenant) obligations — the affected clinic's owner and counsel should be informed for SEV-1/SEV-2.
- **Internal notification:** for SEV-1/SEV-2, notify the project owner and the affected tenant(s) promptly regardless of the legal analysis; keep a dated log of every notification decision and its rationale.

## 6. Post-incident review

Blameless, within 5 business days of containment for SEV-1/SEV-2:

1. **Timeline reconstruction** from `audit_logs` + app logs + the incident action log (§3).
2. **Root cause** — map it to the repo's risk register and Phase 0 reports (`audit-reports/phase0-2026-12/00-CONSOLIDATED-PLAN.md` §2 and the numbered reports); name the control that should have caught it.
3. **Remediation with regression tests** — every fix ships with a test in the appropriate gate (unit, `tests/rls/`, e2e) so the class cannot silently regress (the guard-chain lockout fix is the model: fix + regression spec + e2e).
4. **Update this runbook and the docs** if the incident exposed a gap in containment, evidence, or recovery steps; record the change in `CHANGELOG.md`.
5. **Close the loop on gates:** if the incident revealed a production-gated item that was actually skipped (e.g. credential rotation, RLS cutover, restore drill), escalate it in `docs/PHASE1_LAUNCH_READINESS.md` tracking rather than re-deferring silently.

## 7. Quick reference

| Need | Where |
|------|-------|
| Account/session kill + secret rotation | `docs/CREDENTIAL_ROTATION.md` |
| RLS state probes / cutover / rollback | `docs/RLS_ROLLOUT.md` |
| Isolation + immutability verification | `scripts/test-rls.sh`, `tests/rls/` |
| Backup / verify / restore drill | `scripts/backup.sh`, `scripts/verify-backup.sh`, `scripts/restore-drill.sh` |
| Health watchdog | `scripts/healthcheck.sh`, `docs/OPERATIONS.md` |
| Audit schema & append-only guarantees | `docs/DATABASE.md` §5 |
| Security control inventory | `docs/SECURITY.md` |
| Launch gates & ordering | `docs/PHASE1_LAUNCH_READINESS.md` |
