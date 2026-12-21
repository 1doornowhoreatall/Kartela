import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface SafetyAlert {
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  type: 'DRUG_ALLERGY' | 'DRUG_INTERACTION' | 'DOSAGE_WARNING' | 'DUPLICATE_THERAPY';
  message: string;
  details: string;
  override_allowed: boolean;
}

export interface SafetyCheckResult {
  safe: boolean;
  alerts: SafetyAlert[];
  blocking_alerts: SafetyAlert[];
}

/**
 * Common drug-allergy cross-references.
 * Maps allergen keywords to medication classes/ingredients that should be flagged.
 */
const ALLERGY_CROSS_REFERENCES: Record<string, string[]> = {
  'penicillin': ['amoxicillin', 'ampicillin', 'penicillin', 'amoxil', 'augmentin', 'amoclan'],
  'sulfa': ['sulfamethoxazole', 'sulfasalazine', 'sulfadiazine', 'co-trimoxazole', 'bactrim', 'septra'],
  'aspirin': ['aspirin', 'acetylsalicylic acid', 'asa', 'disprin'],
  'ibuprofen': ['ibuprofen', 'advil', 'motrin', 'brufen', 'naproxen', 'diclofenac', 'meloxicam', 'celecoxib'],
  'codeine': ['codeine', 'tramadol', 'morphine', 'oxycodone', 'hydrocodone', 'fentanyl'],
  'iodine': ['iodine', 'contrast dye', 'amiodarone', 'povidone-iodine'],
  'latex': ['latex'], // Not medication but clinical alert
  'shellfish': ['iodine', 'contrast dye'], // Cross-reactivity
  'nsaid': ['ibuprofen', 'naproxen', 'diclofenac', 'meloxicam', 'celecoxib', 'piroxicam', 'ketorolac'],
  'statin': ['atorvastatin', 'simvastatin', 'rosuvastatin', 'pravastatin', 'lovastatin'],
  'ace inhibitor': ['lisinopril', 'enalapril', 'ramipril', 'captopril', 'perindopril'],
  'beta blocker': ['metoprolol', 'atenolol', 'propranolol', 'bisoprolol', 'carvedilol'],
};

/**
 * Common drug-drug interactions with severity.
 * Format: [drugA_keyword, drugB_keyword, severity, description]
 */
const DRUG_INTERACTIONS: Array<[string, string, 'CRITICAL' | 'HIGH' | 'MEDIUM', string]> = [
  // CRITICAL — Life-threatening
  ['warfarin', 'aspirin', 'CRITICAL', 'Severe bleeding risk — concurrent anticoagulant and antiplatelet therapy'],
  ['warfarin', 'ibuprofen', 'CRITICAL', 'Severe bleeding risk — NSAID increases warfarin effect'],
  ['warfarin', 'naproxen', 'CRITICAL', 'Severe bleeding risk — NSAID increases warfarin effect'],
  ['warfarin', 'diclofenac', 'CRITICAL', 'Severe bleeding risk — NSAID increases warfarin effect'],
  ['maoi', 'ssri', 'CRITICAL', 'Serotonin syndrome risk — potentially fatal combination'],
  ['maoi', 'tramadol', 'CRITICAL', 'Serotonin syndrome and seizure risk'],
  ['methotrexate', 'trimethoprim', 'CRITICAL', 'Severe bone marrow suppression — fatal pancytopenia reported'],
  ['lithium', 'ibuprofen', 'CRITICAL', 'Lithium toxicity — NSAID reduces lithium clearance'],
  ['lithium', 'naproxen', 'CRITICAL', 'Lithium toxicity — NSAID reduces lithium clearance'],
  ['digoxin', 'amiodarone', 'CRITICAL', 'Digoxin toxicity — amiodarone increases digoxin levels by 70-100%'],
  ['clopidogrel', 'omeprazole', 'HIGH', 'Reduced clopidogrel efficacy — CYP2C19 inhibition'],
  ['simvastatin', 'amiodarone', 'HIGH', 'Rhabdomyolysis risk — dose-dependent statin toxicity'],
  ['simvastatin', 'clarithromycin', 'HIGH', 'Rhabdomyolysis risk — macrolide inhibits statin metabolism'],
  ['atorvastatin', 'clarithromycin', 'HIGH', 'Rhabdomyolysis risk — macrolide inhibits statin metabolism'],
  ['metformin', 'contrast dye', 'HIGH', 'Lactic acidosis risk — hold metformin 48h after contrast'],
  ['ace inhibitor', 'potassium', 'HIGH', 'Hyperkalemia risk — ACE inhibitors retain potassium'],
  ['lisinopril', 'potassium', 'HIGH', 'Hyperkalemia risk — ACE inhibitors retain potassium'],
  ['ramipril', 'potassium', 'HIGH', 'Hyperkalemia risk — ACE inhibitors retain potassium'],
  ['ssri', 'tramadol', 'HIGH', 'Serotonin syndrome risk and seizure threshold lowering'],
  ['fluoxetine', 'tramadol', 'HIGH', 'Serotonin syndrome risk and seizure threshold lowering'],
  ['sertraline', 'tramadol', 'HIGH', 'Serotonin syndrome risk and seizure threshold lowering'],
  ['ciprofloxacin', 'theophylline', 'HIGH', 'Theophylline toxicity — fluoroquinolone inhibits metabolism'],
  ['erythromycin', 'theophylline', 'HIGH', 'Theophylline toxicity — macrolide inhibits metabolism'],
  ['aspirin', 'ibuprofen', 'MEDIUM', 'Reduced cardioprotective effect of aspirin — NSAID competes for binding site'],
  ['aspirin', 'naproxen', 'MEDIUM', 'Reduced cardioprotective effect of aspirin'],
  ['metformin', 'alcohol', 'MEDIUM', 'Lactic acidosis risk with chronic alcohol use'],
  ['warfarin', 'alcohol', 'MEDIUM', 'Variable effect — acute use increases INR, chronic use decreases INR'],
  ['ciprofloxacin', 'antacid', 'MEDIUM', 'Reduced antibiotic absorption — chelation with magnesium/aluminum'],
  ['tetracycline', 'antacid', 'MEDIUM', 'Reduced antibiotic absorption — chelation with calcium/magnesium'],
  ['levothyroxine', 'calcium', 'MEDIUM', 'Reduced thyroid hormone absorption — separate by 4 hours'],
  ['levothyroxine', 'iron', 'MEDIUM', 'Reduced thyroid hormone absorption — separate by 4 hours'],
  ['ssri', 'nsaid', 'MEDIUM', 'Increased GI bleeding risk — combined antiplatelet and GI effects'],
  ['fluoxetine', 'aspirin', 'MEDIUM', 'Increased GI and CNS bleeding risk'],
  ['sertraline', 'aspirin', 'MEDIUM', 'Increased GI and CNS bleeding risk'],
];

@Injectable()
export class PrescriptionSafetyService {
  private readonly logger = new Logger(PrescriptionSafetyService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Perform comprehensive safety checks before creating a prescription.
   * Returns alerts — caller decides whether to block or warn.
   */
  async checkPrescriptionSafety(
    tenantId: string,
    patientId: string,
    items: Array<{ medication_name: string; active_ingredient?: string; medication_id?: string; dosage: string; frequency: string; duration_days: number }>,
  ): Promise<SafetyCheckResult> {
    const alerts: SafetyAlert[] = [];

    // 1. Fetch patient allergies — from both structured Allergy model and legacy MedicalInfo
    const [structuredAllergies, medicalInfo] = await Promise.all([
      this.prisma.client.allergy.findMany({
        where: { tenant_id: tenantId, patient_id: patientId },
        select: { allergen: true, severity: true, reaction: true },
      }),
      this.prisma.client.medicalInfo.findUnique({
        where: { patient_id: patientId },
        select: { allergies: true, medications: true, chronic_diseases: true },
      }),
    ]);

    // Merge structured allergies with legacy free-text allergies
    const structuredAllergenNames = structuredAllergies.map(a => a.allergen.toLowerCase().trim());
    const legacyAllergies = (medicalInfo?.allergies || []).map(a => a.toLowerCase().trim());
    const patientAllergies = [...new Set([...structuredAllergenNames, ...legacyAllergies])];

    // Check for SEVERE/FATAL allergies that should block prescribing
    const severeAllergies = structuredAllergies.filter(a =>
      a.severity === 'SEVERE' || a.severity === 'FATAL'
    );

    const currentMedications = (medicalInfo?.medications || []).map(m => m.toLowerCase().trim());

    // 1b. Catalog enrichment (Phase 0): items may reference a tenant medication-catalog
    // entry. When they do, allergies are ALSO matched against the catalog medication's
    // name + generic_name — in addition to the free-text medication_name — so structured
    // prescribing benefits from catalog data (brand vs generic spelling, etc.).
    const catalogMedications = new Map<string, { name: string; generic_name: string | null }>();
    const catalogIds = [
      ...new Set(items.map(i => i.medication_id).filter((x): x is string => Boolean(x))),
    ];
    if (catalogIds.length > 0) {
      const catalog = await this.prisma.client.medication.findMany({
        where: { tenant_id: tenantId, id: { in: catalogIds } },
        select: { id: true, name: true, generic_name: true },
      });
      for (const med of catalog) {
        catalogMedications.set(med.id, { name: med.name, generic_name: med.generic_name });
      }
    }

    // 2. Check each prescribed item against allergies
    for (const item of items) {
      const medName = item.medication_name.toLowerCase().trim();
      const ingredient = (item.active_ingredient || '').toLowerCase().trim();

      // Catalog names (name + generic_name) join the allergy match set when the item
      // references a catalog entry (additive — free-text matching above is unchanged).
      const catalogEntry = item.medication_id ? catalogMedications.get(item.medication_id) : undefined;
      const catalogNames = catalogEntry
        ? [catalogEntry.name, catalogEntry.generic_name || '']
            .map(n => n.toLowerCase().trim())
            .filter(Boolean)
        : [];

      for (const allergy of patientAllergies) {
        const allergyTriggers = ALLERGY_CROSS_REFERENCES[allergy] || [allergy];

        const isAllergen = allergyTriggers.some(trigger =>
          medName.includes(trigger) || ingredient.includes(trigger)
          || catalogNames.some(catalogName => catalogName.includes(trigger))
        );

        if (isAllergen) {
          const structuredMatch = structuredAllergies.find(
            a => a.allergen.toLowerCase().trim() === allergy
          );
          const isSevere = structuredMatch?.severity === 'SEVERE' || structuredMatch?.severity === 'FATAL';
          alerts.push({
            severity: isSevere ? 'CRITICAL' : 'CRITICAL',
            type: 'DRUG_ALLERGY',
            message: `ALERGJI: ${item.medication_name} mund të shkaktojë reaksion alergjik te pacienti me alergji ndaj "${allergy}"`,
            details: `Pacienti ka alergji të dokumentuar ndaj: ${allergy}${structuredMatch?.severity ? ` (Rëndësia: ${structuredMatch.severity})` : ''}${structuredMatch?.reaction ? ` — Reaksioni: ${structuredMatch.reaction}` : ''}. ${item.medication_name} (${ingredient || 'pa përbërës aktiv'}) përmban ose është i lidhur me këtë alergjen.`,
            override_allowed: !isSevere, // SEVERE/FATAL allergies cannot be overridden
          });
        }
      }

      // 3. Check drug-drug interactions with current medications
      for (const currentMed of currentMedications) {
        for (const [drugA, drugB, severity, description] of DRUG_INTERACTIONS) {
          const matchesCurrent = currentMed.includes(drugA) || currentMed.includes(drugB);
          const matchesNew = medName.includes(drugA) || medName.includes(drugB)
            || ingredient.includes(drugA) || ingredient.includes(drugB);

          if (matchesCurrent && matchesNew && !this.isSameDrug(currentMed, medName)) {
            alerts.push({
              severity,
              type: 'DRUG_INTERACTION',
              message: `Ndërveprim barnash: ${item.medication_name} + medikamenti aktual`,
              details: description,
              override_allowed: severity !== 'CRITICAL',
            });
          }
        }
      }

      // 4. Check drug-drug interactions between items in THIS prescription
      for (const otherItem of items) {
        if (otherItem === item) continue;
        const otherName = otherItem.medication_name.toLowerCase();

        for (const [drugA, drugB, severity, description] of DRUG_INTERACTIONS) {
          const aMatch = medName.includes(drugA) || ingredient.includes(drugA);
          const bMatch = otherName.includes(drugB) || (otherItem.active_ingredient || '').toLowerCase().includes(drugB);
          const bMatchReverse = medName.includes(drugB) || ingredient.includes(drugB);
          const aMatchReverse = otherName.includes(drugA) || (otherItem.active_ingredient || '').toLowerCase().includes(drugA);

          if ((aMatch && bMatch) || (bMatchReverse && aMatchReverse)) {
            alerts.push({
              severity,
              type: 'DRUG_INTERACTION',
              message: `Ndërveprim: ${item.medication_name} + ${otherItem.medication_name}`,
              details: description,
              override_allowed: severity !== 'CRITICAL',
            });
          }
        }
      }

      // 5. Basic dosage sanity checks
      this.checkDosageWarnings(item, alerts);
    }

    // 6. Check for duplicate therapy (same medication class)
    this.checkDuplicateTherapy(items, currentMedications, alerts);

    // Deduplicate alerts
    const uniqueAlerts = this.deduplicateAlerts(alerts);
    const blockingAlerts = uniqueAlerts.filter(a => a.severity === 'CRITICAL' && !a.override_allowed);

    return {
      safe: blockingAlerts.length === 0,
      alerts: uniqueAlerts,
      blocking_alerts: blockingAlerts,
    };
  }

  private checkDosageWarnings(
    item: { medication_name: string; dosage: string; frequency: string; duration_days: number },
    alerts: SafetyAlert[],
  ) {
    const dosage = item.dosage.toLowerCase();

    // Extract numeric dosage if possible
    const dosageMatch = dosage.match(/(\d+(?:\.\d+)?)\s*(mg|g|ml|mcg|iu)/i);
    if (dosageMatch) {
      const value = parseFloat(dosageMatch[1]);
      const unit = dosageMatch[2].toLowerCase();

      // Flag extremely high single doses
      if (unit === 'mg') {
        const highDoseAlerts: Record<string, number> = {
          'paracetamol': 1000, 'acetaminophen': 1000,
          'ibuprofen': 800, 'aspirin': 1000,
          'metformin': 2000, 'amoxicillin': 1000,
          'omeprazole': 80, 'simvastatin': 80,
          'atorvastatin': 80, 'lisinopril': 80,
          'warfarin': 15, 'digoxin': 0.5,
        };

        for (const [med, maxDose] of Object.entries(highDoseAlerts)) {
          if (item.medication_name.toLowerCase().includes(med) && value > maxDose) {
            alerts.push({
              severity: 'HIGH',
              type: 'DOSAGE_WARNING',
              message: `Dozë e lartë: ${item.medication_name} ${value}mg`,
              details: `Doza e rekomanduar maksimale për ${med} është ${maxDose}mg. Doza e dhënë (${value}mg) e tejkalon këtë limit. Ju lutemi verifikoni.`,
              override_allowed: true,
            });
          }
        }
      }
    }

    // Flag extremely long durations
    if (item.duration_days > 365) {
      alerts.push({
        severity: 'MEDIUM',
        type: 'DOSAGE_WARNING',
        message: `Kohëzgjatje e gjatë: ${item.medication_name} (${item.duration_days} ditë)`,
        details: `Receta është për ${item.duration_days} ditë. Shumica e recetave janë për 7-30 ditë. Ju lutemi verifikoni.`,
        override_allowed: true,
      });
    }
  }

  private checkDuplicateTherapy(
    items: Array<{ medication_name: string; active_ingredient?: string }>,
    currentMedications: string[],
    alerts: SafetyAlert[],
  ) {
    const medicationClasses: Record<string, string[]> = {
      'statin': ['atorvastatin', 'simvastatin', 'rosuvastatin', 'pravastatin', 'lovastatin', 'fluvastatin'],
      'ppi': ['omeprazole', 'esomeprazole', 'lansoprazole', 'pantoprazole', 'rabeprazole'],
      'ace inhibitor': ['lisinopril', 'enalapril', 'ramipril', 'captopril', 'perindopril', 'quinapril'],
      'arb': ['losartan', 'valsartan', 'irbesartan', 'candesartan', 'olmesartan'],
      'beta blocker': ['metoprolol', 'atenolol', 'propranolol', 'bisoprolol', 'carvedilol', 'nebivolol'],
      'ssri': ['fluoxetine', 'sertraline', 'paroxetine', 'citalopram', 'escitalopram', 'fluvoxamine'],
      'nsaid': ['ibuprofen', 'naproxen', 'diclofenac', 'meloxicam', 'celecoxib', 'piroxicam', 'ketorolac'],
    };

    const allMeds = [
      ...items.map(i => i.medication_name.toLowerCase()),
      ...currentMedications,
    ];

    for (const [className, classMembers] of Object.entries(medicationClasses)) {
      const matchingMeds = allMeds.filter(med =>
        classMembers.some(member => med.includes(member))
      );

      if (matchingMeds.length > 1) {
        alerts.push({
          severity: 'MEDIUM',
          type: 'DUPLICATE_THERAPY',
          message: `Terapi e dyfishtë: ${matchingMeds.join(' + ')}`,
          details: `Këto medikamente janë në të njëjtën klasë terapeutike (${className}). Përshkrimi i tyre së bashku mund të rrisë rrezikun e efekteve anësore pa përfitim shtesë.`,
          override_allowed: true,
        });
      }
    }
  }

  private isSameDrug(med1: string, med2: string): boolean {
    // Simple check to avoid flagging a med against itself
    const clean1 = med1.replace(/\s+/g, '');
    const clean2 = med2.replace(/\s+/g, '');
    return clean1 === clean2 || clean1.includes(clean2) || clean2.includes(clean1);
  }

  private deduplicateAlerts(alerts: SafetyAlert[]): SafetyAlert[] {
    const seen = new Set<string>();
    return alerts.filter(alert => {
      const key = `${alert.type}:${alert.message}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
}
