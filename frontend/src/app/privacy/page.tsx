import LegalDocument, { type LegalSection } from '@/components/legal-document';

const sectionsEn: LegalSection[] = [
  {
    heading: '1. Who we are and what this covers',
    paragraphs: [
      'Kartela.al is an early-access electronic medical record service for Albanian clinics. This Privacy Policy describes what data we actually collect and how we handle it today.',
      'For patient records, your clinic is the data controller and Kartela acts as the data processor. For clinic account data and messages sent through our contact form, Kartela acts as the controller.',
    ],
  },
  {
    heading: '2. Data we collect',
    bullets: [
      'Clinic account data: clinic name, fiscal code (NIPT) if provided, staff names, email addresses, phone numbers, role and login/security data.',
      'Patient data entered by your clinic: names, contact details, dates of birth, clinical notes, prescriptions, invoices, lab and imaging orders, and uploaded documents.',
      'Contact-form messages: name, email, optional clinic/organisation, inquiry type and the message you send.',
      'Technical data: request logs, IP address, user agent, audit-log entries and error logs needed to run and secure the service.',
      'Backups: local database and uploaded-file backups kept for operational recovery.',
    ],
  },
  {
    heading: '3. Why we use it',
    bullets: [
      'To provide, secure and maintain the service and your clinic account.',
      'To respond to contact-form messages and arrange paid-plan onboarding.',
      'To keep audit logs and investigate security incidents or abuse.',
      'To meet legal obligations that apply to us.',
    ],
    paragraphs: [
      'Your clinic is responsible for the lawful basis for processing patient data and for giving patients any required notices.',
    ],
  },
  {
    heading: '4. Payments',
    paragraphs: [
      'Online card payments are not enabled. We do not collect card numbers through Kartela. If a paid plan is arranged manually, billing details are exchanged directly and used only to invoice and account for the subscription.',
    ],
  },
  {
    heading: '5. Security measures',
    bullets: [
      'PostgreSQL row-level security isolates each clinic\'s rows.',
      'Role-based access control and MFA (TOTP) are available.',
      'Finalized prescriptions and signed SOAP notes are protected by database triggers; sensitive actions are audit-logged.',
      'The origin server accepts web traffic only from Cloudflare; SSH is key-only.',
      'Daily local backups are taken and restores are tested against a throwaway database.',
    ],
    paragraphs: [
      'HTTPS protects the browser-to-Cloudflare leg. The Cloudflare-to-origin leg is encrypted only when the Cloudflare zone is set to Full or Full (strict); we are working to enforce Full (strict). We do not claim ISO 27001 certification or full GDPR compliance. Offsite encrypted backups and a formal certification programme are not yet in place.',
    ],
  },
  {
    heading: '6. Subprocessors and locations',
    bullets: [
      'YottaSrc — dedicated virtual server hosting, Istanbul, Turkey.',
      'Cloudflare — CDN/proxy, TLS edge and security filtering, global network.',
      "Let's Encrypt — TLS certificates for the origin.",
    ],
    paragraphs: [
      'Because Cloudflare operates globally and the server is in Turkey, data may be processed outside Albania. Your clinic should assess whether that transfer is appropriate for its data.',
    ],
  },
  {
    heading: '7. Retention',
    bullets: [
      'Patient and clinic records: kept while the clinic account is active and as instructed by the clinic, then handled according to retention instructions and applicable law.',
      'Local backups: 14 days by default.',
      'Audit logs: 365 days by default.',
      'Contact messages: kept until the request is handled and for a reasonable follow-up period.',
    ],
  },
  {
    heading: '8. Your rights',
    paragraphs: [
      'You can ask to access, correct, export, delete or restrict the processing of personal data we hold about you, or object to processing. For patient data, we will refer the request to your clinic as controller unless the law requires us to act directly.',
      'To make a request, use the contact form and choose "Privacy / data request". We do not currently have a statutory Data Protection Officer or a public support email address; the contact form is our privacy channel.',
    ],
  },
  {
    heading: '9. Breaches, changes and contact',
    paragraphs: [
      'If we become aware of a personal-data breach, we will notify affected clinics without undue delay and provide the information we have. We may update this policy as the service changes; the "Last updated" date shows when.',
      'For privacy questions, use the contact form. Do not include patient data in a contact-form message.',
    ],
  },
];

const sectionsSq: LegalSection[] = [
  {
    heading: '1. Kush jemi dhe çfarë mbulon kjo politikë',
    paragraphs: [
      'Kartela.al është një shërbim regjistrash elektronike mjekësore në akses të hershëm për klinikat shqiptare. Kjo Politikë e Privatësisë përshkruan të dhënat që mbledhim vërtet dhe mënyrën se si i trajtojmë sot.',
      'Për kartelat e pacientëve, klinika juaj është kontrolluese e të dhënave dhe Kartela vepron si përpunuese. Për të dhënat e llogarisë së klinikës dhe mesazhet e dërguara përmes formularit të kontaktit, Kartela vepron si kontrolluese.',
    ],
  },
  {
    heading: '2. Të dhënat që mbledhim',
    bullets: [
      'Të dhëna të llogarisë së klinikës: emri i klinikës, kodi fiskal (NIPT) nëse jepet, emrat e stafit, adresat email, telefonat, roli dhe të dhënat e hyrjes/sigurisë.',
      'Të dhëna pacienti të futura nga klinika: emra, kontakte, data lindjeje, shënime klinike, receta, fatura, porosi laboratorike dhe imazherie, dokumente të ngarkuara.',
      'Mesazhet e formularit të kontaktit: emri, emaili, klinika/organizata opsionale, lloji i pyetjes dhe mesazhi.',
      'Të dhëna teknike: regjistra kërkesash, IP, user agent, regjistra auditimi dhe gabimesh që nevojiten për funksionimin dhe sigurinë.',
      'Backup-e: kopje lokale të bazës së të dhënave dhe skedarëve të ngarkuar për rikthim operacional.',
    ],
  },
  {
    heading: '3. Pse i përdorim',
    bullets: [
      'Për të ofruar, siguruar dhe mirëmbajtur shërbimin dhe llogarinë e klinikës.',
      'Për t\'u përgjigjur mesazheve të kontaktit dhe për të organizuar aktivizimin e planeve me pagesë.',
      'Për të mbajtur regjistra auditimi dhe për të hetuar incidente sigurie ose abuzime.',
      'Për të përmbushur detyrimet ligjore që na zbatohen.',
    ],
    paragraphs: [
      'Klinika juaj është përgjegjëse për bazën ligjore të përpunimit të të dhënave të pacientëve dhe për njoftimet e nevojshme ndaj pacientëve.',
    ],
  },
  {
    heading: '4. Pagesat',
    paragraphs: [
      'Pagesat online me kartë nuk janë aktivizuar. Nuk mbledhim numra kartash përmes Kartela. Nëse një plan me pagesë organizohet manualisht, të dhënat e faturimit shkëmbehen drejtpërdrejt dhe përdoren vetëm për faturimin dhe kontabilitetin e abonimit.',
    ],
  },
  {
    heading: '5. Masat e sigurisë',
    bullets: [
      'Siguria në nivel rreshti (RLS) e PostgreSQL izolon të dhënat e secilës klinikë.',
      'Kontroll aksesi sipas roleve dhe MFA (TOTP) janë të disponueshme.',
      'Recetat e finalizuara dhe shënimet e nënshkruara SOAP mbrohen nga trigger-a; veprimet e ndjeshme auditohen.',
      'Serveri i origjinës pranon trafik web vetëm nga Cloudflare; SSH është vetëm me çelës.',
      'Marrim backup lokal ditor dhe testojmë rikthimet në një bazë të përkohshme.',
    ],
    paragraphs: [
      'HTTPS mbron lidhjen browser–Cloudflare. Lidhja Cloudflare–origjinë kriptohet vetëm kur zona e Cloudflare është në modalitetin Full ose Full (strict); po punojmë për të detyruar Full (strict). Nuk pretendojmë certifikim ISO 27001 apo pajtueshmëri të plotë me GDPR. Backup-et e kriptuara jashtë serverit dhe një program formal certifikimi nuk janë ende në vend.',
    ],
  },
  {
    heading: '6. Nën-përpunuesit dhe vendndodhja',
    bullets: [
      'YottaSrc — server virtual i dedikuar, Stamboll, Turqi.',
      'Cloudflare — CDN/proxy, TLS dhe filtrim sigurie, rrjet global.',
      "Let's Encrypt — certifikata TLS për origjinën.",
    ],
    paragraphs: [
      'Meqenëse Cloudflare operon globalisht dhe serveri ndodhet në Turqi, të dhënat mund të përpunohen jashtë Shqipërisë. Klinika juaj duhet të vlerësojë nëse ky transferim është i përshtatshëm për të dhënat e saj.',
    ],
  },
  {
    heading: '7. Ruajtja',
    bullets: [
      'Të dhënat e pacientëve dhe klinikës: ruhen sa llogaria është aktive dhe sipas udhëzimeve të klinikës, pastaj trajtohen sipas udhëzimeve të ruajtjes dhe ligjit në fuqi.',
      'Backup-et lokale: 14 ditë si parazgjedhje.',
      'Regjistrat e auditimit: 365 ditë si parazgjedhje.',
      'Mesazhet e kontaktit: ruhen derisa kërkesa të trajtohet dhe për një periudhë të arsyeshme ndjekjeje.',
    ],
  },
  {
    heading: '8. Të drejtat tuaja',
    paragraphs: [
      'Mund të kërkoni akses, korrigjim, eksportim, fshirje ose kufizim të përpunimit të të dhënave personale që mbajmë për ju, ose të kundërshtoni përpunimin. Për të dhënat e pacientëve, kërkesën do t\'ia referojmë klinikës tuaj si kontrolluese, përveç kur ligji kërkon të veprojmë drejtpërdrejt.',
      'Për të bërë një kërkesë, përdorni formularin e kontaktit dhe zgjidhni "Privatësi / kërkesë të dhënash". Aktualisht nuk kemi një Zyrtar të Mbrojtjes së të Dhënave të emëruar ligjërisht apo adresë publike email-i; formulari i kontaktit është kanali ynë i privatësisë.',
    ],
  },
  {
    heading: '9. Shkeljet, ndryshimet dhe kontakti',
    paragraphs: [
      'Nëse bëhemi të vetëdijshëm për një shkelje të të dhënave personale, do të njoftojmë klinikat e prekura pa vonesë të panevojshme dhe do t\'u japim informacionin që kemi. Mund ta përditësojmë këtë politikë me ndryshimet e shërbimit; data "Përditësuar së fundmi" tregon kur.',
      'Për pyetje privatësie, përdorni formularin e kontaktit. Mos përfshini të dhëna pacientësh në një mesazh kontakti.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <LegalDocument
      titleSq="Politika e Privatësisë"
      titleEn="Privacy Policy"
      updatedSq="21 dhjetor 2026"
      updatedEn="21 December 2026"
      sectionsSq={sectionsSq}
      sectionsEn={sectionsEn}
    />
  );
}
