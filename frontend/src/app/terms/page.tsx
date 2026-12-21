import LegalDocument, { type LegalSection } from '@/components/legal-document';

const sectionsEn: LegalSection[] = [
  {
    heading: '1. Acceptance of terms',
    paragraphs: [
      'These Terms of Service govern your access to and use of Kartela.al (the "Service"). By creating an account or using the Service, you agree to these terms on behalf of your clinic. If you do not agree, do not use the Service.',
    ],
  },
  {
    heading: '2. What Kartela is — and what it is not',
    paragraphs: [
      'Kartela is an early-access electronic medical record (EMR) platform for clinics in Albania. It currently includes patient records, appointment scheduling, prescriptions, billing, lab orders and imaging orders, with different features enabled on different plans.',
      'Kartela is not a medical device and does not provide medical advice, diagnosis or treatment. Your clinic remains responsible for all clinical decisions, for the accuracy of the records it enters, and for compliance with the healthcare and data-protection rules that apply to it.',
      'We do not currently provide DPT fiscalization, AKSHI qualified electronic signatures, telemedicine, AI assistance, SMS delivery or PACS integration. Invoices created in Kartela are not fiscal invoices. Do not treat any output of the Service as legally valid until you have verified it with your own advisers.',
    ],
  },
  {
    heading: '3. Accounts and access',
    paragraphs: [
      'You are responsible for the clinic account and for all users you create under it. Keep credentials confidential, enable MFA where available, and tell us through the contact form if you believe an account has been accessed without authorisation.',
      'We may suspend or limit access to protect the Service, investigate abuse, or comply with law. Where reasonably possible, we will tell you first.',
    ],
  },
  {
    heading: '4. Data protection',
    paragraphs: [
      'Your clinic is the data controller for patient data entered into Kartela. Kartela acts as a data processor and processes that data on your instructions. Our current practices are described in the Privacy Policy and the Data Protection page.',
      'We do not claim ISO 27001 certification or full GDPR compliance. We apply the controls described on the Security section of our website, but the Service is provided on a best-effort basis while in early access.',
    ],
  },
  {
    heading: '5. Plans, payments and cancellation',
    paragraphs: [
      'The Free plan is free of charge, has no time limit, and does not require a card. Paid plans (Basic and Premium) are activated manually after an onboarding call; online card checkout and automatic recurring billing are not live yet.',
      'Where a paid plan has been agreed in writing, fees are payable in advance for the agreed period. You may cancel by contacting us; we will stop future billing from the next period. Refunds are handled case by case and in line with applicable Albanian consumer law.',
      'We may change plan limits or prices for future periods with reasonable notice. Changes do not apply retroactively to a period already paid for.',
    ],
  },
  {
    heading: '6. Availability, backups and early access',
    paragraphs: [
      'The Service is provided "as is" and "as available". We do not offer an uptime SLA. We take daily local backups and test restores, but offsite encrypted backups are not yet enabled. Do not treat Kartela as your only copy of critical records until you have validated your own continuity plan.',
      'We may change, suspend or discontinue features while in early access. We will try to give reasonable notice of material changes that affect clinical work.',
    ],
  },
  {
    heading: '7. Limitation of liability',
    paragraphs: [
      'To the maximum extent permitted by law, Kartela.al is not liable for indirect, incidental, special or consequential damages, or for loss of data, revenue or reputation, arising from your use of the Service. Nothing in these terms limits liability that cannot be limited under applicable law.',
    ],
  },
  {
    heading: '8. Termination',
    paragraphs: [
      'You may stop using the Service at any time and ask us to close your clinic account. We may terminate an account for material breach, abuse or legal risk. On closure we will handle clinic and patient data according to the Privacy Policy and your instructions as controller.',
    ],
  },
  {
    heading: '9. Changes and contact',
    paragraphs: [
      'We may update these terms as the Service changes; the "Last updated" date shows when. For questions or notices, use the contact form on this site. We do not currently publish a support phone number or support email address.',
    ],
  },
];

const sectionsSq: LegalSection[] = [
  {
    heading: '1. Pranimi i kushteve',
    paragraphs: [
      'Këto Kushte të Shërbimit rregullojnë aksesin dhe përdorimin e Kartela.al ("Shërbimi"). Duke krijuar një llogari ose duke përdorur Shërbimin, ju pranoni këto kushte në emër të klinikës tuaj. Nëse nuk jeni dakord, mos e përdorni Shërbimin.',
    ],
  },
  {
    heading: '2. Çfarë është Kartela — dhe çfarë nuk është',
    paragraphs: [
      'Kartela është një platformë regjistrash elektronike mjekësore (EMR) në akses të hershëm për klinikat në Shqipëri. Aktualisht përfshin kartelat e pacientëve, planifikimin e takimeve, recetat, faturimin, porositë laboratorike dhe të imazherisë, me veçori të ndryshme sipas planit.',
      'Kartela nuk është pajisje mjekësore dhe nuk ofron këshilla, diagnoza ose trajtim mjekësor. Klinika juaj mbetet përgjegjëse për të gjitha vendimet klinike, për saktësinë e të dhënave që regjistron dhe për pajtueshmërinë me rregullat e kujdesit shëndetësor dhe të mbrojtjes së të dhënave që i zbatohen.',
      'Aktualisht nuk ofrojmë fiskalizim DPT, nënshkrim elektronik të kualifikuar AKSHI, telemedicinë, asistent AI, dërgim SMS ose integrim PACS. Faturat e krijuara në Kartela nuk janë fatura fiskale. Mos e trajtoni asnjë rezultat të Shërbimit si ligjërisht të vlefshëm derisa ta verifikoni me këshilltarët tuaj.',
    ],
  },
  {
    heading: '3. Llogaritë dhe aksesi',
    paragraphs: [
      'Ju jeni përgjegjës për llogarinë e klinikës dhe për të gjithë përdoruesit që krijoni nën të. Ruani kredencialet në mënyrë konfidenciale, aktivizoni MFA kur është e disponueshme dhe na njoftoni përmes formularit të kontaktit nëse mendoni se një llogari është përdorur pa autorizim.',
      'Mund të pezullojmë ose kufizojmë aksesin për të mbrojtur Shërbimin, për të hetuar abuzime ose për të respektuar ligjin. Kur është e mundur, do t\'ju njoftojmë më parë.',
    ],
  },
  {
    heading: '4. Mbrojtja e të dhënave',
    paragraphs: [
      'Klinika juaj është kontrolluese e të dhënave të pacientëve që futen në Kartela. Kartela vepron si përpunuese e të dhënave dhe i përpunon ato sipas udhëzimeve tuaja. Praktikat tona aktuale përshkruhen në Politikën e Privatësisë dhe në faqen e Mbrojtjes së të Dhënave.',
      'Nuk pretendojmë certifikim ISO 27001 apo pajtueshmëri të plotë me GDPR. Zbatojmë kontrollet e përshkruara në seksionin e Sigurisë së faqes, por Shërbimi ofrohet me përpjekje maksimale gjatë aksesit të hershëm.',
    ],
  },
  {
    heading: '5. Planet, pagesat dhe anulimi',
    paragraphs: [
      'Plani Falas është falas, pa afat dhe nuk kërkon kartë. Planet me pagesë (Bazik dhe Premium) aktivizohen manualisht pas një bisede; pagesa online me kartë dhe faturimi automatik periodik nuk janë aktivë ende.',
      'Kur një plan me pagesë është rënë dakord me shkrim, tarifat paguhen paraprakisht për periudhën e rënë dakord. Mund të anuloni duke na kontaktuar; do të ndalojmë faturimin e mëtejshëm nga periudha e ardhshme. Rimbursimet trajtohen rast pas rasti dhe në përputhje me ligjin shqiptar të mbrojtjes së konsumatorit.',
      'Mund të ndryshojmë kufizimet ose çmimet e planeve për periudhat e ardhshme me njoftim të arsyeshëm. Ndryshimet nuk zbatohen retroaktivisht për një periudhë të paguar tashmë.',
    ],
  },
  {
    heading: '6. Disponueshmëria, backup-et dhe aksesi i hershëm',
    paragraphs: [
      'Shërbimi ofrohet "siç është" dhe "sipas disponueshmërisë". Nuk ofrojmë garanci SLA për disponueshmërinë. Marrim backup lokal ditor dhe testojmë rikthimet, por backup-et e kriptuara jashtë serverit nuk janë aktivizuar ende. Mos e trajtoni Kartela si kopjen e vetme të regjistrave kritikë derisa të keni verifikuar planin tuaj të vazhdimësisë.',
      'Mund të ndryshojmë, pezullojmë ose ndërpresim veçori gjatë aksesit të hershëm. Do të përpiqemi të njoftojmë me kohë për ndryshime të rëndësishme që ndikojnë punën klinike.',
    ],
  },
  {
    heading: '7. Kufizimi i përgjegjësisë',
    paragraphs: [
      'Në masën maksimale të lejuar nga ligji, Kartela.al nuk përgjigjet për dëme indirekte, të rastësishme, të veçanta ose pasuese, apo për humbje të dhënash, të ardhurash ose reputacioni, që rrjedhin nga përdorimi i Shërbimit. Asgjë në këto kushte nuk kufizon përgjegjësinë që nuk mund të kufizohet sipas ligjit në fuqi.',
    ],
  },
  {
    heading: '8. Përfundimi',
    paragraphs: [
      'Mund të ndaloni përdorimin e Shërbimit në çdo kohë dhe të kërkoni mbylljen e llogarisë së klinikës. Mund të mbyllim një llogari për shkelje të rëndësishme, abuzim ose rrezik ligjor. Në mbyllje, të dhënat e klinikës dhe të pacientëve do të trajtohen sipas Politikës së Privatësisë dhe udhëzimeve tuaja si kontrollues.',
    ],
  },
  {
    heading: '9. Ndryshimet dhe kontakti',
    paragraphs: [
      'Mund t\'i përditësojmë këto kushte me ndryshimet e Shërbimit; data "Përditësuar së fundmi" tregon kur. Për pyetje ose njoftime, përdorni formularin e kontaktit në këtë faqe. Aktualisht nuk publikojmë numër telefoni apo adresë email mbështetjeje.',
    ],
  },
];

export default function TermsPage() {
  return (
    <LegalDocument
      titleSq="Kushtet e Shërbimit"
      titleEn="Terms of Service"
      updatedSq="21 dhjetor 2026"
      updatedEn="21 December 2026"
      sectionsSq={sectionsSq}
      sectionsEn={sectionsEn}
    />
  );
}
