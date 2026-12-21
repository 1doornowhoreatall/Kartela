import LegalDocument, { type LegalSection } from '@/components/legal-document';

const sectionsEn: LegalSection[] = [
  {
    heading: 'Our current position',
    paragraphs: [
      'Kartela.al is working towards compliance with the GDPR and Albanian data-protection law. We do not hold a certification and we do not claim "full compliance". This page explains the roles, the controls we have today, and how to exercise data-subject rights.',
      'Kartela is in early access. A formal data-processing agreement (DPA) and a statutory Data Protection Officer are not yet in place; we can provide a written description of our processing on request through the contact form.',
    ],
  },
  {
    heading: 'Controller and processor',
    paragraphs: [
      'For patient data entered into Kartela, your clinic is the data controller and Kartela.al is the data processor. We process patient data only on your documented instructions, except where the law requires otherwise.',
      'For clinic account data and contact-form messages, Kartela.al is the controller.',
    ],
  },
  {
    heading: 'Technical and organisational measures in place',
    bullets: [
      'PostgreSQL row-level security isolates each clinic\'s rows; the application connects as a non-superuser, non-BYPASSRLS role.',
      'Role-based access control across clinic owner, doctor, nurse, reception, laboratory, accountant and patient roles.',
      'MFA (TOTP) available for staff and patient accounts; failed-login lockout.',
      'Audit logging for sensitive actions; 365-day retention.',
      'Database triggers lock finalized prescriptions and signed SOAP notes against modification.',
      'Origin ports accept traffic only from Cloudflare; SSH is key-only; fail2ban and unattended upgrades are active.',
      'Daily local backups with tested restores; the backup archive is owner-only (0600).',
      'HTTPS between browsers and Cloudflare; the origin has publicly trusted Let\'s Encrypt certificates. The Cloudflare-to-origin leg is encrypted only when the zone is in Full or Full (strict) mode; we are working to enforce Full (strict).',
    ],
  },
  {
    heading: 'What is not in place yet',
    bullets: [
      'ISO 27001 certification or any independent security certification.',
      'Encryption at rest at the disk level (not verified).',
      'Offsite encrypted backups.',
      'A signed DPA, a named DPO, or a formal records-of-processing register.',
      'A self-service data-export or deletion portal. Requests are handled manually through the contact form.',
    ],
  },
  {
    heading: 'Data-subject rights',
    paragraphs: [
      'You can request access, rectification, erasure, restriction, portability or objection to processing. For patient data, we will usually refer the request to your clinic as controller and assist it; we will act directly where the law requires.',
      'To exercise a right, use the contact form and choose "Privacy / data request". Tell us which clinic you are from and what you need; do not include patient clinical details in the message. We may need to verify your identity before acting.',
    ],
  },
  {
    heading: 'Subprocessors and transfers',
    bullets: [
      'YottaSrc — dedicated server hosting, Istanbul, Turkey.',
      'Cloudflare — CDN/proxy, TLS edge and security filtering.',
      "Let's Encrypt — origin TLS certificates.",
    ],
    paragraphs: [
      'Data may be processed outside Albania because Cloudflare operates globally and the server is in Turkey. Your clinic, as controller, should assess whether that transfer is appropriate for its data.',
    ],
  },
  {
    heading: 'Breach notification',
    paragraphs: [
      'If we become aware of a personal-data breach, we will notify affected clinics without undue delay and provide the information we have. Clinics remain responsible for notifying their own patients or supervisory authorities where required.',
    ],
  },
];

const sectionsSq: LegalSection[] = [
  {
    heading: 'Qëndrimi ynë aktual',
    paragraphs: [
      'Kartela.al po punon për t\'u afruar me pajtueshmërinë me GDPR dhe ligjin shqiptar të mbrojtjes së të dhënave. Nuk kemi certifikim dhe nuk pretendojmë "pajtueshmëri të plotë". Kjo faqe shpjegon rolet, kontrollet që kemi sot dhe si të ushtroni të drejtat e subjekteve të të dhënave.',
      'Kartela është në akses të hershëm. Një marrëveshje formale e përpunimit të të dhënave (DPA) dhe një Zyrtar i Mbrojtjes së të Dhënave i emëruar ligjërisht nuk janë ende në vend; mund të japim një përshkrim me shkrim të përpunimit tonë me kërkesë përmes formularit të kontaktit.',
    ],
  },
  {
    heading: 'Kontrolluesi dhe përpunuesi',
    paragraphs: [
      'Për të dhënat e pacientëve të futura në Kartela, klinika juaj është kontrolluese e të dhënave dhe Kartela.al është përpunuese. I përpunojmë të dhënat e pacientëve vetëm sipas udhëzimeve tuaja të dokumentuara, përveç kur ligji kërkon ndryshe.',
      'Për të dhënat e llogarisë së klinikës dhe mesazhet e kontaktit, Kartela.al është kontrolluese.',
    ],
  },
  {
    heading: 'Masat teknike dhe organizative në fuqi',
    bullets: [
      'Siguria në nivel rreshti (RLS) e PostgreSQL izolon të dhënat e secilës klinikë; aplikacioni lidhet me një rol jo-superuser dhe jo-BYPASSRLS.',
      'Kontroll aksesi sipas roleve: pronar klinike, mjek, infermier, recepsion, laborator, kontabilist dhe pacient.',
      'MFA (TOTP) i disponueshëm për stafin dhe pacientët; bllokim pas tentativave të dështuara.',
      'Regjistrim auditimi për veprimet e ndjeshme; ruajtje 365 ditë.',
      'Trigger-a të bazës së të dhënave mbyllin recetat e finalizuara dhe shënimet SOAP të nënshkruara.',
      'Portat e origjinës pranojnë trafik vetëm nga Cloudflare; SSH vetëm me çelës; fail2ban dhe përditësime automatike aktive.',
      'Backup lokal ditor me rikthime të testuara; arkivi i backup-it është vetëm për pronarin (0600).',
      'HTTPS mes shfletuesve dhe Cloudflare; origjina ka certifikata Let\'s Encrypt të besuara publikisht. Lidhja Cloudflare–origjinë kriptohet vetëm kur zona është në modalitetin Full ose Full (strict); po punojmë për të detyruar Full (strict).',
    ],
  },
  {
    heading: 'Çfarë nuk është ende në vend',
    bullets: [
      'Certifikim ISO 27001 ose ndonjë certifikim i pavarur sigurie.',
      'Enkriptim i të dhënave në pushim në nivel disku (i paverifikuar).',
      'Backup-e të kriptuara jashtë serverit.',
      'Një DPA e nënshkruar, një DPO i emëruar ose një regjistër formal i veprimeve të përpunimit.',
      'Një portal vetëshërbimi për eksportim ose fshirje të dhënash. Kërkesat trajtohen manualisht përmes formularit të kontaktit.',
    ],
  },
  {
    heading: 'Të drejtat e subjekteve të të dhënave',
    paragraphs: [
      'Mund të kërkoni akses, korrigjim, fshirje, kufizim, portabilitet ose kundërshtim të përpunimit. Për të dhënat e pacientëve, zakonisht kërkesën do t\'ia referojmë klinikës tuaj si kontrolluese dhe do ta ndihmojmë; do të veprojmë drejtpërdrejt kur ligji e kërkon.',
      'Për të ushtruar një të drejtë, përdorni formularin e kontaktit dhe zgjidhni "Privatësi / kërkesë të dhënash". Na tregoni se nga cila klinikë jeni dhe çfarë ju nevojitet; mos përfshini detaje klinike të pacientëve në mesazh. Mund të na duhet të verifikojmë identitetin para se të veprojmë.',
    ],
  },
  {
    heading: 'Nën-përpunuesit dhe transferimet',
    bullets: [
      'YottaSrc — hosting në server të dedikuar, Stamboll, Turqi.',
      'Cloudflare — CDN/proxy, TLS dhe filtrim sigurie.',
      "Let's Encrypt — certifikata TLS për origjinën.",
    ],
    paragraphs: [
      'Të dhënat mund të përpunohen jashtë Shqipërisë sepse Cloudflare operon globalisht dhe serveri ndodhet në Turqi. Klinika juaj, si kontrolluese, duhet të vlerësojë nëse ky transferim është i përshtatshëm për të dhënat e saj.',
    ],
  },
  {
    heading: 'Njoftimi i shkeljeve',
    paragraphs: [
      'Nëse bëhemi të vetëdijshëm për një shkelje të të dhënave personale, do të njoftojmë klinikat e prekura pa vonesë të panevojshme dhe do t\'u japim informacionin që kemi. Klinikat mbeten përgjegjëse për njoftimin e pacientëve të tyre ose autoriteteve mbikëqyrëse kur kërkohet.',
    ],
  },
];

export default function GdprPage() {
  return (
    <LegalDocument
      titleSq="Mbrojtja e të dhënave (GDPR)"
      titleEn="Data protection (GDPR)"
      updatedSq="21 dhjetor 2026"
      updatedEn="21 December 2026"
      sectionsSq={sectionsSq}
      sectionsEn={sectionsEn}
    />
  );
}
