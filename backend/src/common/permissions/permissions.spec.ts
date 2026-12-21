import 'reflect-metadata';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { UserRole } from '@prisma/client';
import {
  ALL_PERMISSIONS,
  PERMISSIONS,
  ROLE_PERMISSIONS,
  getPermissionsForRole,
  hasPermission,
  sharedStaffPermissions,
} from './permissions.js';
import { RolesGuard } from '../guards/rbac.guard.js';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator.js';
import {
  assertCanAssignRole,
  assertCanManageUser,
} from '../utils/role-policy.js';

const STAFF_ROLES: UserRole[] = [
  UserRole.CLINIC_OWNER,
  UserRole.DOCTOR,
  UserRole.NURSE,
  UserRole.RECEPTIONIST,
  UserRole.ACCOUNTANT,
  UserRole.LABORATORY_STAFF,
];

describe('Role → permission matrix', () => {
  it('every role has account.self, clinic.read and dashboard.read', () => {
    for (const role of Object.values(UserRole)) {
      const perms = getPermissionsForRole(role);
      expect(perms).toEqual(expect.arrayContaining(['account.self', 'clinic.read', 'dashboard.read']));
      // no duplicate assignments
      expect(new Set(perms).size).toBe(perms.length);
    }
  });

  it('no role holds an unknown permission', () => {
    for (const role of Object.values(UserRole)) {
      for (const p of ROLE_PERMISSIONS[role]) {
        expect(PERMISSIONS).toContain(p);
      }
    }
  });

  it('SUPER_ADMIN holds every permission (tenant break-glass role)', () => {
    expect(new Set(getPermissionsForRole(UserRole.SUPER_ADMIN))).toEqual(new Set(ALL_PERMISSIONS));
  });

  it('only PATIENT holds portal.self; only PATIENT holds documents.upload.self', () => {
    for (const role of Object.values(UserRole)) {
      const isPatientOrBreakGlass = role === UserRole.PATIENT || role === UserRole.SUPER_ADMIN;
      expect(getPermissionsForRole(role).includes('portal.self')).toBe(isPatientOrBreakGlass);
      expect(getPermissionsForRole(role).includes('documents.upload.self')).toBe(isPatientOrBreakGlass);
    }
  });

  it('CLINIC_OWNER is business/admin only and cannot open clinical records', () => {
    const owner = getPermissionsForRole(UserRole.CLINIC_OWNER);
    for (const clinical of [
      'clinical.read',
      'clinical.write',
      'prescriptions.read',
      'prescriptions.write',
      'labs.read',
      'imaging.read',
      'appointments.read',
      'patients.medical.write',
      'patients.vitals.write',
      'documents.read',
      'consent.read',
    ]) {
      expect(owner).not.toContain(clinical);
    }
    for (const business of [
      'staff.manage',
      'settings.manage',
      'subscription.manage',
      'billing.read',
      'billing.reports',
      'reports.read',
      'analytics.read',
      'inventory.manage',
      'audit.read',
      'patients.portal.manage',
    ]) {
      expect(owner).toContain(business);
    }
  });

  it('owner does not write finances (accountant owns billing writes)', () => {
    expect(hasPermission(UserRole.CLINIC_OWNER, 'billing.manage')).toBe(false);
    expect(hasPermission(UserRole.ACCOUNTANT, 'billing.manage')).toBe(true);
    expect(hasPermission(UserRole.RECEPTIONIST, 'billing.manage')).toBe(false);
    expect(hasPermission(UserRole.RECEPTIONIST, 'billing.read')).toBe(true);
  });

  it.each([
    UserRole.CLINIC_OWNER,
    UserRole.RECEPTIONIST,
    UserRole.ACCOUNTANT,
  ])('%s cannot read clinical notes / diagnoses / prescriptions / labs', (role) => {
    const perms = getPermissionsForRole(role);
    for (const p of [
      'clinical.read',
      'clinical.write',
      'prescriptions.read',
      'prescriptions.write',
      'labs.read',
      'imaging.read',
      'patients.medical.write',
      'patients.vitals.write',
      'allergies.read',
      'odontogram.write',
    ]) {
      expect(perms).not.toContain(p);
    }
  });

  it('LABORATORY_STAFF reads only their diagnostics workflow + patient identity, never clinical notes or prescriptions', () => {
    const lab = getPermissionsForRole(UserRole.LABORATORY_STAFF);
    expect(lab).toEqual(expect.arrayContaining(['labs.read', 'labs.process', 'imaging.read', 'imaging.process']));
    for (const p of ['clinical.read', 'clinical.write', 'prescriptions.read', 'prescriptions.write', 'patients.medical.write', 'patients.vitals.write', 'allergies.read', 'odontogram.write', 'billing.read', 'documents.read', 'patients.demographics.read', 'staff.read']) {
      expect(lab).not.toContain(p);
    }
  });

  it('doctor writes clinical; nurse writes vitals/allergies/dispensing only', () => {
    const doctor = getPermissionsForRole(UserRole.DOCTOR);
    const nurse = getPermissionsForRole(UserRole.NURSE);
    expect(doctor).toEqual(expect.arrayContaining(['clinical.write', 'prescriptions.write', 'labs.order', 'imaging.order']));
    expect(doctor).not.toContain('patients.vitals.write');
    expect(doctor).not.toContain('allergies.write');
    expect(doctor).not.toContain('billing.manage');
    expect(doctor).not.toContain('reports.read');
    expect(nurse).toEqual(
      expect.arrayContaining(['patients.vitals.write', 'allergies.write', 'medications.administer', 'clinical.read']),
    );
    expect(nurse).not.toContain('clinical.write');
    expect(nurse).not.toContain('prescriptions.write');
    expect(nurse).not.toContain('labs.order');
    expect(nurse).not.toContain('queue.consult');
  });

  it('reception owns front-desk writes; lab owns diagnostics processing', () => {
    const reception = getPermissionsForRole(UserRole.RECEPTIONIST);
    const lab = getPermissionsForRole(UserRole.LABORATORY_STAFF);
    expect(reception).toEqual(
      expect.arrayContaining([
        'patients.create',
        'patients.update',
        'appointments.write',
        'queue.frontdesk',
        'intake.create',
        'consent.sign',
        'recall.send',
        'recurring.write',
        'sms.send',
        'documents.read',
      ]),
    );
    expect(reception).not.toContain('documents.write'); // doctor owns clinical uploads
    expect(lab).toEqual(expect.arrayContaining(['labs.read', 'labs.process', 'imaging.read', 'imaging.process']));
    expect(lab).not.toContain('labs.order');
    expect(lab).not.toContain('imaging.order');
    expect(lab).not.toContain('patients.create');
    expect(lab).not.toContain('staff.manage');
  });

  it('accountant owns finance writes and cannot touch clinical or staff management', () => {
    const accountant = getPermissionsForRole(UserRole.ACCOUNTANT);
    expect(accountant).toEqual(
      expect.arrayContaining([
        'billing.read',
        'billing.manage',
        'billing.reports',
        'payment_plans.manage',
        'reports.read',
        'analytics.read',
        'subscription.read',
      ]),
    );
    for (const p of ['clinical.read', 'clinical.write', 'staff.manage', 'staff.read', 'labs.read', 'documents.read', 'appointments.read']) {
      expect(accountant).not.toContain(p);
    }
  });

  it('PATIENT permissions are self-service only (no staff write permission)', () => {
    const patient = getPermissionsForRole(UserRole.PATIENT);
    const staffWritePrefixes = [
      'staff.manage',
      'clinical.write',
      'prescriptions.write',
      'labs.order',
      'labs.process',
      'imaging.order',
      'imaging.process',
      'billing.manage',
      'appointments.write',
      'queue.',
      'settings.manage',
      'audit.purge',
      'patients.create',
      'patients.update',
      'patients.delete',
      'patients.merge',
      'patients.medical.write',
      'patients.vitals.write',
      'medications.',
      'allergies.write',
      'consent.sign',
      'documents.write',
      'documents.delete',
      'subscription.manage',
      'inventory.',
      'sms.send',
      'recall.send',
      'recurring.write',
    ];
    for (const p of patient) {
      expect(staffWritePrefixes.some((prefix) => p === prefix || p.startsWith(prefix) && prefix.endsWith('.'))).toBe(false);
    }
    expect(patient).toEqual(expect.arrayContaining(['portal.self', 'documents.upload.self']));
  });

  it('every shared permission between staff roles is a read-only permission', () => {
    const shared = sharedStaffPermissions();
    // Permissions whose name does not end in .read but which are read/self only.
    const READ_ONLY_NON_SUFFIX = new Set<string>([
      'account.self',
      'patients.export',
      'billing.reports',
    ]);
    for (const [perm, roles] of Object.entries(shared)) {
      const staffRoles = roles.filter((r) => r !== UserRole.PATIENT);
      if (staffRoles.length <= 1) continue;
      const isRead = perm.endsWith('.read') || READ_ONLY_NON_SUFFIX.has(perm);
      expect({ perm, isRead }).toEqual({ perm, isRead: true });
    }
  });

  it('every staff write permission is exclusive to one staff role (SUPER_ADMIN break-glass excepted)', () => {
    const writePermissions = ALL_PERMISSIONS.filter((p) => {
      if (p.endsWith('.read') || p.endsWith('.reports')) return false;
      if (['account.self', 'patients.export', 'documents.upload.self', 'portal.self'].includes(p)) return false;
      return true;
    });
    for (const perm of writePermissions) {
      const holders = STAFF_ROLES.filter((r) => hasPermission(r, perm));
      expect({ perm, holders: holders.length }).toEqual({ perm, holders: holders.length <= 1 ? holders.length : 1 });
    }
  });
});

describe('Permission decorator migration', () => {
  const modulesDir = join(process.cwd(), 'src', 'modules');
  const publicOrPlatformControllers = new Set([
    'admin/admin.controller.ts',
    'admin/csrf.controller.ts',
    'blog/blog-admin.controller.ts',
    'blog/blog.controller.ts',
    'booking/booking.controller.ts',
    'contact/contact.controller.ts',
    'cron/cron.controller.ts',
    'health/health.controller.ts',
    'help/help-admin.controller.ts',
    'help/help.controller.ts',
    'webhook/webhook.controller.ts',
  ]);

  function walk(dir: string, out: string[] = []): string[] {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walk(full, out);
      else if (entry.endsWith('.controller.ts')) out.push(full);
    }
    return out;
  }

  const files = walk(modulesDir).map((f) => relative(modulesDir, f).replace(/\\/g, '/'));

  it('no tenant controller still uses @Roles', () => {
    for (const rel of files) {
      if (publicOrPlatformControllers.has(rel)) continue;
      const src = readFileSync(join(modulesDir, rel), 'utf8');
      expect({ file: rel, hasRoles: /@Roles\(/.test(src) }).toEqual({ file: rel, hasRoles: false });
    }
  });

  it('every tenant controller has at least one @Permissions decorator', () => {
    for (const rel of files) {
      if (publicOrPlatformControllers.has(rel)) continue;
      const src = readFileSync(join(modulesDir, rel), 'utf8');
      expect({ file: rel, hasPermissions: /@Permissions\(/.test(src) }).toEqual({ file: rel, hasPermissions: true });
    }
  });

  it('every permission string used in a controller exists in the catalog', () => {
    const used = new Set<string>();
    for (const rel of files) {
      const src = readFileSync(join(modulesDir, rel), 'utf8');
      for (const m of src.matchAll(/@Permissions\(([^)]*)\)/g)) {
        for (const lit of m[1].matchAll(/'([^']+)'/g)) used.add(lit[1]);
      }
    }
    expect(used.size).toBeGreaterThan(40);
    for (const p of used) {
      expect({ perm: p, known: (PERMISSIONS as readonly string[]).includes(p) }).toEqual({ perm: p, known: true });
    }
  });

  it('every protected endpoint has a permission (no deny-by-default holes)', () => {
    // Parse method decorators in both orders: @Get/@Post before @Permissions and
    // @Permissions before @Get/@Post (auth/mfa uses the latter). A handler
    // without @Permissions or @Public fails closed at runtime and would be a
    // broken feature; this catches it at test time.
    const gaps: string[] = [];
    for (const rel of files) {
      if (publicOrPlatformControllers.has(rel)) continue;
      const src = readFileSync(join(modulesDir, rel), 'utf8');
      const methods = [...src.matchAll(/@(Get|Post|Patch|Put|Delete)\(([^)]*)\)/g)];
      for (const m of methods) {
        const after = m.index! + m[0].length;
        const next = src.slice(after).search(/\n\s{2}(?:async\s+)?[a-zA-Z_]\w*\s*\(/);
        if (next < 0) continue;
        const nextBlock = src.slice(after, after + next);
        // look back to the previous method decorator to catch @Permissions/@Public placed before @Get
        const prevMethod = [...src.slice(0, m.index!).matchAll(/@(Get|Post|Patch|Put|Delete)\(/g)].pop();
        const prevEnd = prevMethod ? prevMethod.index! + prevMethod[0].length : 0;
        const beforeBlock = src.slice(prevEnd, m.index!);
        const guarded =
          nextBlock.includes('@Permissions(') ||
          nextBlock.includes('@Public(') ||
          beforeBlock.includes('@Permissions(') ||
          beforeBlock.includes('@Public(');
        if (!guarded) gaps.push(`${rel} ${m[1].toUpperCase()} ${(m[2] || '').trim()}`);
      }
    }
    expect(gaps).toEqual([]);
  });
});

describe('Role management boundaries', () => {
  it('only SUPER_ADMIN can assign CLINIC_OWNER or SUPER_ADMIN; nobody can assign PATIENT via staff management', () => {
    for (const role of [UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF]) {
      expect(() => assertCanAssignRole(role, UserRole.CLINIC_OWNER)).toThrow();
      expect(() => assertCanAssignRole(role, UserRole.SUPER_ADMIN)).toThrow();
      expect(() => assertCanAssignRole(role, UserRole.PATIENT)).toThrow();
    }
    expect(() => assertCanAssignRole(UserRole.CLINIC_OWNER, UserRole.DOCTOR)).not.toThrow();
    expect(() => assertCanAssignRole(UserRole.SUPER_ADMIN, UserRole.CLINIC_OWNER)).not.toThrow();
    expect(() => assertCanAssignRole(UserRole.SUPER_ADMIN, UserRole.SUPER_ADMIN)).not.toThrow();
  });

  it('an owner can never manage or deactivate an owner/super-admin account', () => {
    expect(() => assertCanManageUser(UserRole.CLINIC_OWNER, UserRole.DOCTOR)).not.toThrow();
    expect(() => assertCanManageUser(UserRole.CLINIC_OWNER, UserRole.PATIENT)).not.toThrow();
    expect(() => assertCanManageUser(UserRole.CLINIC_OWNER, UserRole.CLINIC_OWNER)).toThrow();
    expect(() => assertCanManageUser(UserRole.CLINIC_OWNER, UserRole.SUPER_ADMIN)).toThrow();
    expect(() => assertCanManageUser(UserRole.SUPER_ADMIN, UserRole.CLINIC_OWNER)).not.toThrow();
  });
});

describe('RolesGuard permission semantics', () => {
  const reflector = (perms: string[] | undefined, roles?: UserRole[] | undefined) => ({
    getAllAndOverride: (key: string) => {
      if (key === PERMISSIONS_KEY) return perms;
      if (key === 'roles') return roles;
      if (key === 'isPublic') return false;
      if (key === 'isPlatformAdminRoute') return false;
      return undefined;
    },
  });
  const ctx = (user: any) => ({
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
    getHandler: () => ({}),
    getClass: () => ({}),
  }) as any;

  it('allows a user holding any listed permission', () => {
    const guard = new RolesGuard(reflector(['patients.create']) as any);
    expect(guard.canActivate(ctx({ role: 'RECEPTIONIST', permissions: getPermissionsForRole('RECEPTIONIST') }))).toBe(true);
    const guard2 = new RolesGuard(reflector(['documents.write', 'documents.upload.self']) as any);
    expect(guard2.canActivate(ctx({ role: 'PATIENT', permissions: getPermissionsForRole('PATIENT') }))).toBe(true);
  });

  it('denies a user without the permission even with a high rank', () => {
    const guard = new RolesGuard(reflector(['billing.manage']) as any);
    expect(guard.canActivate(ctx({ role: 'CLINIC_OWNER', permissions: getPermissionsForRole('CLINIC_OWNER') }))).toBe(false);
    expect(guard.canActivate(ctx({ role: 'DOCTOR', permissions: getPermissionsForRole('DOCTOR') }))).toBe(false);
  });

  it('super-admin passes only because the role matrix grants every permission', () => {
    const guard = new RolesGuard(reflector(['billing.manage']) as any);
    expect(guard.canActivate(ctx({ role: 'SUPER_ADMIN', permissions: getPermissionsForRole('SUPER_ADMIN') }))).toBe(true);
    // A malformed token claiming SUPER_ADMIN without permissions is not magic.
    expect(guard.canActivate(ctx({ role: 'SUPER_ADMIN', permissions: [] }))).toBe(false);
  });

  it('denies by default when neither @Permissions nor @Roles is present', () => {
    const guard = new RolesGuard(reflector(undefined, undefined) as any);
    expect(guard.canActivate(ctx({ role: 'CLINIC_OWNER', permissions: getPermissionsForRole('CLINIC_OWNER') }))).toBe(false);
  });

  it('platform admin bypass remains separate from tenant permissions', () => {
    const guard = new RolesGuard(reflector(['audit.purge']) as any);
    expect(guard.canActivate(ctx({ is_platform_admin: true }))).toBe(true);
  });
});
