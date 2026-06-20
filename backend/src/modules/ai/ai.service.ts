import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AiService {
  constructor(private readonly configService: ConfigService) {}

  /**
   * De-identifies patient Personal Health Information (PHI) from clinical text before sending to LLM.
   */
  deIdentify(text: string, patientName?: string, nationalId?: string, phone?: string): { deIdentifiedText: string; tokens: Record<string, string> } {
    const tokens: Record<string, string> = {};
    let deIdentifiedText = text;

    if (patientName) {
      const nameParts = patientName.split(' ');
      nameParts.forEach((part, idx) => {
        if (part.length > 2) {
          const regex = new RegExp(part, 'gi');
          deIdentifiedText = deIdentifiedText.replace(regex, `[PATIENT_NAME_PART_${idx}]`);
          tokens[`[PATIENT_NAME_PART_${idx}]`] = part;
        }
      });
      deIdentifiedText = deIdentifiedText.replace(new RegExp(patientName, 'gi'), '[PATIENT_NAME_FULL]');
      tokens['[PATIENT_NAME_FULL]'] = patientName;
    }

    if (nationalId) {
      const regex = new RegExp(nationalId, 'g');
      deIdentifiedText = deIdentifiedText.replace(regex, '[PATIENT_NID]');
      tokens['[PATIENT_NID]'] = nationalId;
    }

    if (phone) {
      const regex = new RegExp(phone.replace(/\+/g, '\\+'), 'g');
      deIdentifiedText = deIdentifiedText.replace(regex, '[PATIENT_PHONE]');
      tokens['[PATIENT_PHONE]'] = phone;
    }

    // Generic NID pattern matching for Albania (e.g., I80514123A)
    const nidPattern = /[A-Z]\d{8}[A-Z]/gi;
    deIdentifiedText = deIdentifiedText.replace(nidPattern, (match) => {
      const token = `[NID_TOKEN_${Math.random().toString(36).substring(2, 5).toUpperCase()}]`;
      tokens[token] = match;
      return token;
    });

    return { deIdentifiedText, tokens };
  }

  /**
   * Re-identifies the LLM output by restoring original PHI values.
   */
  reIdentify(text: string, tokens: Record<string, string>): string {
    let reIdentified = text;
    Object.entries(tokens).forEach(([token, originalValue]) => {
      reIdentified = reIdentified.replaceAll(token, originalValue);
    });
    return reIdentified;
  }

  /**
   * Calls the Gemini API endpoint.
   */
  private async callGemini(prompt: string): Promise<string | null> {
    const apiKey = this.configService.get<string>('ai.geminiApiKey');
    if (!apiKey) {
      return null;
    }
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000); // 8 seconds timeout
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt,
                },
              ],
            },
          ],
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (!response.ok) {
        return null;
      }
      const data = await response.json() as any;
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      return text || null;
    } catch (e) {
      clearTimeout(timeoutId);
      return null;
    }
  }

  /**
   * Translates SOAP notes from Albanian to English or English to Albanian.
   * Utilizes Gemini API if available, fallback to keyword mappings for clinical terms.
   */
  async translateNote(text: string, targetLang: 'sq' | 'en'): Promise<string> {
    const prompt = targetLang === 'en'
      ? `Translate the following clinical/medical text from Albanian to English. Maintain all medical terminology, acronyms, and formatting. Return ONLY the translated text without any conversational prefix or suffix.\n\nText:\n${text}`
      : `Translate the following clinical/medical text from English to Albanian. Maintain all medical terminology, acronyms, and formatting. Return ONLY the translated text without any conversational prefix or suffix.\n\nText:\n${text}`;

    const geminiResult = await this.callGemini(prompt);
    if (geminiResult) {
      return geminiResult.trim();
    }

    // Fallback: Local rule-based dictionary
    const dictionary: [RegExp, string, string][] = [
      [/dhimbje koke/gi, 'headache', 'dhimbje koke'],
      [/tensioni arterial/gi, 'blood pressure', 'tensioni arterial'],
      [/tension arterial/gi, 'blood pressure', 'tension arterial'],
      [/temperatura/gi, 'temperature', 'temperatura'],
      [/ekzaminimi neurologjik/gi, 'neurological examination', 'ekzaminimi neurologjik'],
      [/regjim qetësie/gi, 'rest regime', 'regjim qetësie'],
      [/analiza gjaku të plota/gi, 'complete blood counts', 'analiza gjaku të plota'],
      [/të evitohet kripa/gi, 'avoid salt intake', 'të evitohet kripa'],
      [/takim kontrolli/gi, 'follow-up appointment', 'takim kontrolli'],
      [/hipertension arterial/gi, 'arterial hypertension', 'hipertension arterial'],
      [/i lehtë në observim/gi, 'mild under observation', 'i lehtë në observim'],
      [/pulsi/gi, 'heart rate', 'pulsi'],
      [/rrahje\/min/gi, 'beats/min', 'rrahje/min'],
      [/dhimbje shpine/gi, 'back pain', 'dhimbje shpine'],
      [/regjim pa kripë/gi, 'salt-free diet', 'regjim pa kripë'],
      [/analiza gjaku/gi, 'blood tests', 'analiza gjaku'],
      [/udhëzohet/gi, 'advised', 'udhëzohet'],
      [/ankon/gi, 'complains of', 'ankon'],
      [/forta ballore/gi, 'severe frontal', 'forta ballore'],
      [/prej 3 ditësh/gi, 'for 3 days', 'prej 3 ditësh'],
      [/gjithashtu ndjen/gi, 'also feels', 'gjithashtu ndjen'],
      [/marrje mendsh/gi, 'dizziness', 'marrje mendsh'],
      [/neurologjik normal/gi, 'neurological normal', 'neurologjik normal'],
    ];

    let translated = text;

    for (const [regex, en, sq] of dictionary) {
      if (targetLang === 'en') {
        translated = translated.replace(regex, en);
      } else {
        const escapedEn = en.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
        translated = translated.replace(new RegExp(escapedEn, 'gi'), sq);
      }
    }

    if (targetLang === 'en') {
      translated = translated
        .replace(/\bme\b/gi, 'with')
        .replace(/\bprej\b/gi, 'for')
        .replace(/\bpas\b/gi, 'after')
        .replace(/\bnë\b/gi, 'in')
        .replace(/\bi lehtë\b/gi, 'mild')
        .replace(/\bi plotë\b/gi, 'complete')
        .replace(/\btë forta\b/gi, 'severe');
    } else {
      translated = translated
        .replace(/\bwith\b/gi, 'me')
        .replace(/\bfor\b/gi, 'prej')
        .replace(/\bafter\b/gi, 'pas')
        .replace(/\bin\b/gi, 'në')
        .replace(/\bmild\b/gi, 'i lehtë')
        .replace(/\bcomplete\b/gi, 'i plotë')
        .replace(/\bsevere\b/gi, 'të forta');
    }

    return translated;
  }

  /**
   * Generates a fully structured SOAP note from bullet points.
   */
  async generateSoap(bulletPoints: string): Promise<{ subjective: string; objective: string; assessment: string; plan: string }> {
    const prompt = `Analyze the following clinical bullet points and organize them into a structured SOAP (Subjective, Objective, Assessment, Plan) note format in Albanian language. Return a valid JSON object with the keys 'subjective', 'objective', 'assessment', and 'plan' containing the generated text for each section. Return ONLY raw JSON code. Do not include markdown code block syntax (like \`\`\`json). Just return the JSON object.\n\nBullet points:\n${bulletPoints}`;

    const geminiResult = await this.callGemini(prompt);
    if (geminiResult) {
      try {
        let cleanJson = geminiResult.trim();
        if (cleanJson.startsWith('```')) {
          cleanJson = cleanJson.replace(/^```(json)?/i, '').replace(/```$/, '').trim();
        }
        const parsed = JSON.parse(cleanJson);
        if (
          typeof parsed.subjective === 'string' &&
          typeof parsed.objective === 'string' &&
          typeof parsed.assessment === 'string' &&
          typeof parsed.plan === 'string'
        ) {
          return {
            subjective: parsed.subjective,
            objective: parsed.objective,
            assessment: parsed.assessment,
            plan: parsed.plan,
          };
        }
      } catch (e) {
        // Parse error, fallback to rules engine
      }
    }

    // Fallback: Local rule-based engine
    const lines = bulletPoints.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    let subjective = 'Pacienti paraqitet duke ankuar ';
    let objective = 'Ekzaminimi klinik tregon: ';
    let assessment = 'Vlerësimi klinik: ';
    let plan = 'Plan mjekimi: ';

    lines.forEach((line) => {
      const lower = line.toLowerCase();
      if (lower.startsWith('s:') || lower.includes('dhimbje') || lower.includes('lodhje') || lower.includes('feel')) {
        subjective += line.replace(/^s:\s*/i, '') + '. ';
      } else if (lower.startsWith('o:') || lower.includes('tensioni') || lower.includes('bp ') || lower.includes('temperatura') || lower.includes('temp') || lower.includes('kg')) {
        objective += line.replace(/^o:\s*/i, '') + '. ';
      } else if (lower.startsWith('a:') || lower.includes('hipertension') || lower.includes('diabet') || lower.includes('cefale')) {
        assessment += line.replace(/^a:\s*/i, '') + '. ';
      } else if (lower.startsWith('p:') || lower.includes('paracetamol') || lower.includes('lisinopril') || lower.includes('dietë') || lower.includes('kontroll')) {
        plan += line.replace(/^p:\s*/i, '') + '. ';
      } else {
        subjective += line + '. ';
      }
    });

    if (subjective === 'Pacienti paraqitet duke ankuar ') subjective += 'dhimbje të përgjithshme trupore.';
    if (objective === 'Ekzaminimi klinik tregon: ') objective += 'Vitals normal, ekzaminimi fizik pa veçanti.';
    if (assessment === 'Vlerësimi klinik: ') assessment += 'Observim për simptoma klinike.';
    if (plan === 'Plan mjekimi: ') plan += 'Konsultë kontrolli sipas nevojës.';

    return {
      subjective: subjective.trim(),
      objective: objective.trim(),
      assessment: assessment.trim(),
      plan: plan.trim(),
    };
  }

  /**
   * Verifies prescription drug-drug interactions or general contraindications.
   */
  async checkPrescriptions(medications: string[]): Promise<{ warnings: string[]; safe: boolean }> {
    const prompt = `Review the following list of medications for any potential drug-drug interactions, food interactions, contraindications, or clinical precautions (such as iodinated contrast interaction with Metformin). Return a JSON object with two keys: 'warnings' (an array of strings containing specific, detailed clinical warning messages in Albanian language) and 'safe' (a boolean which is true if there are absolutely no warnings/interactions, and false otherwise). Return ONLY raw JSON code. Do not include markdown code block syntax.\n\nMedications:\n${medications.join(', ')}`;

    const geminiResult = await this.callGemini(prompt);
    if (geminiResult) {
      try {
        let cleanJson = geminiResult.trim();
        if (cleanJson.startsWith('```')) {
          cleanJson = cleanJson.replace(/^```(json)?/i, '').replace(/```$/, '').trim();
        }
        const parsed = JSON.parse(cleanJson);
        if (Array.isArray(parsed.warnings) && typeof parsed.safe === 'boolean') {
          return {
            warnings: parsed.warnings,
            safe: parsed.safe,
          };
        }
      } catch (e) {
        // Parse error, fallback to rules engine
      }
    }

    // Fallback: Local rules-based clinical engine
    const warnings: string[] = [];
    const normalized = medications.map(m => m.toLowerCase());

    const hasBetaBlocker = normalized.some(m => m.includes('metoprolol') || m.includes('carvedilol') || m.includes('atenolol'));
    const hasAceInhibitor = normalized.some(m => m.includes('lisinopril') || m.includes('enalapril') || m.includes('ramipril'));
    const hasNsaid = normalized.some(m => m.includes('ibuprofen') || m.includes('aspirin') || m.includes('naproxen') || m.includes('ketoprofen'));

    if (hasAceInhibitor && hasNsaid) {
      warnings.push(
        'Ndërveprim i rëndësishëm: Kombinimi i ACE-Inhibitorëve (p.sh. Lisinopril) me NSAID (p.sh. Ibuprofen) mund të zvogëlojë efektivitetin antihipertensiv dhe të rrisë rrezikun e dëmtimit të veshkave (nefrotoksicitet).',
      );
    }

    if (normalized.some(m => m.includes('metformin')) && normalized.some(m => m.includes('contrast') || m.includes('dicom'))) {
      warnings.push(
        'Kujdes Klinik: Metformina duhet të ndërpritet përkohësisht përpara ekzaminimeve të imazherisë me kontrast me bazë jodi për të parandaluar acidozën laktike.',
      );
    }

    if (medications.length > 3) {
      warnings.push(
        'Poliprafmaci: Pacientit i janë përshkruar më shumë se 3 medikamente. Ju lutemi verifikoni përputhshmërinë dhe rrezikun e dozimit të tepërt.',
      );
    }

    return {
      warnings,
      safe: warnings.length === 0,
    };
  }
}
