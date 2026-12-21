/**
 * Dentistry odontogram constants (master-spec cycle 4 — first specialty template).
 *
 * Notation: FDI two-digit (Albania uses FDI):
 *   - Permanent dentition: quadrants 1-4, positions 1-8
 *     (11-18, 21-28, 31-38, 41-48 — 32 teeth)
 *   - Primary dentition: quadrants 5-8, positions 1-5
 *     (51-55, 61-65, 71-75, 81-85 — 20 teeth)
 */

export const ODONTOGRAM_CONDITIONS = [
  'HEALTHY',
  'CARIES',
  'FILLED',
  'ROOT_CANAL',
  'CROWN',
  'MISSING',
  'EXTRACTED',
  'IMPLANT',
] as const;

export const ODONTOGRAM_PROCEDURES = [
  'FILLING',
  'EXTRACTION',
  'ROOT_CANAL',
  'CROWN',
  'IMPLANT',
] as const;

/** All 52 valid FDI tooth numbers in chart order (permanent 11..48, then primary 51..85). */
export const ALL_FDI_TEETH: string[] = (() => {
  const teeth: string[] = [];
  for (let quadrant = 1; quadrant <= 8; quadrant++) {
    const maxPosition = quadrant <= 4 ? 8 : 5;
    for (let position = 1; position <= maxPosition; position++) {
      teeth.push(`${quadrant}${position}`);
    }
  }
  return teeth;
})();

/** True when `tooth` is a valid FDI two-digit tooth number. */
export function isValidFdiTooth(tooth: string): boolean {
  if (typeof tooth !== 'string' || !/^[1-8][1-8]$/.test(tooth)) return false;
  const quadrant = Number(tooth[0]);
  const position = Number(tooth[1]);
  return quadrant <= 4 ? position >= 1 && position <= 8 : position >= 1 && position <= 5;
}
