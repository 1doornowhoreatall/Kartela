/**
 * Comprehensive ICD-10 Database for Kartela.al EMR
 * Contains ~200+ commonly used ICD-10 codes in Albanian healthcare
 * with both English and Albanian translations
 */

export interface Icd10Code {
  code: string;
  description: string;
  descriptionSq: string;
  category: string;
}

export const ICD10_DATABASE: Icd10Code[] = [
  // A00-B99: Certain infectious and parasitic diseases
  { code: 'A00', description: 'Cholera', descriptionSq: 'Kolera', category: 'Infections' },
  { code: 'A09', description: 'Infectious gastroenteritis and colitis, unspecified', descriptionSq: 'Gastroenterit dhe kolit infektiv, i paspecifikuar', category: 'Infections' },
  { code: 'B34', description: 'Viral infection, unspecified', descriptionSq: 'Infeksion viral, i paspecifikuar', category: 'Infections' },
  { code: 'B54', description: 'Unspecified malaria', descriptionSq: 'Malaria e paspecifikuar', category: 'Infections' },

  // C00-D49: Neoplasms
  { code: 'C34', description: 'Malignant neoplasm of bronchus and lung', descriptionSq: 'Neoplazm malinje e bronkeve dhe mushkërisë', category: 'Oncology' },
  { code: 'C50', description: 'Malignant neoplasm of breast', descriptionSq: 'Neoplazm malinje e gjirit', category: 'Oncology' },

  // D50-D89: Diseases of the blood
  { code: 'D50', description: 'Iron deficiency anaemia', descriptionSq: 'Anemi nga mungesa e hekurit', category: 'Hematology' },
  { code: 'D64', description: 'Other anaemias', descriptionSq: 'Anemi të tjera', category: 'Hematology' },

  // E00-E89: Endocrine, nutritional and metabolic diseases
  { code: 'E03', description: 'Other hypothyroidism', descriptionSq: 'Hipotiroidizëm tjetër', category: 'Endocrine' },
  { code: 'E04', description: 'Other nontoxic goitre', descriptionSq: 'Goiter jo-toksik tjetër', category: 'Endocrine' },
  { code: 'E05', description: 'Thyrotoxicosis [hyperthyroidism]', descriptionSq: 'Tirotoksikozë [hipertiroidizëm]', category: 'Endocrine' },
  { code: 'E10', description: 'Type 1 diabetes mellitus', descriptionSq: 'Diabet mellitus tip 1', category: 'Endocrine' },
  { code: 'E11', description: 'Type 2 diabetes mellitus', descriptionSq: 'Diabet mellitus tip 2', category: 'Endocrine' },
  { code: 'E11.9', description: 'Type 2 diabetes mellitus without complications', descriptionSq: 'Diabet mellitus tip 2 pa komplikime', category: 'Endocrine' },
  { code: 'E78', description: 'Disorders of lipoprotein metabolism and other lipidemias', descriptionSq: 'Çrregullime të metabolizmit të lipoproteinave', category: 'Endocrine' },
  { code: 'E78.0', description: 'Pure hypercholesterolaemia', descriptionSq: 'Hiperkolesterolemi e pastër', category: 'Endocrine' },
  { code: 'E78.5', description: 'Hyperlipidaemia, unspecified', descriptionSq: 'Hiperlipidemi, e paspecifikuar', category: 'Endocrine' },

  // F01-F99: Mental, behavioural and neurodevelopmental disorders
  { code: 'F32', description: 'Depressive episode', descriptionSq: 'Episod depresiv', category: 'Psychiatry' },
  { code: 'F32.1', description: 'Depressive episode, moderate', descriptionSq: 'Episod depresiv, mesatar', category: 'Psychiatry' },
  { code: 'F33', description: 'Recurrent depressive disorder', descriptionSq: 'Çrregullim depresiv recidiv', category: 'Psychiatry' },
  { code: 'F41', description: 'Other anxiety disorders', descriptionSq: 'Çrregullime ankthi të tjera', category: 'Psychiatry' },
  { code: 'F41.0', description: 'Panic disorder [episodic paroxysmal anxiety]', descriptionSq: 'Çrregullim paniku [ankth paroksizmal epizodik]', category: 'Psychiatry' },
  { code: 'F41.1', description: 'Generalized anxiety disorder', descriptionSq: 'Çrregullim ankthi i përgjithësuar', category: 'Psychiatry' },
  { code: 'F41.2', description: 'Mixed anxiety and depressive disorder', descriptionSq: 'Çrregullim i përzier ankthi dhe depresionit', category: 'Psychiatry' },
  { code: 'F43', description: 'Reaction to severe stress, and adjustment disorders', descriptionSq: 'Reagim ndaj stresit të rëndë dhe çrregullime përshtatjeje', category: 'Psychiatry' },
  { code: 'F45', description: 'Somatoform disorders', descriptionSq: 'Çrregullime somatoforme', category: 'Psychiatry' },

  // G00-G99: Diseases of the nervous system
  { code: 'G40', description: 'Epilepsy', descriptionSq: 'Epilepsi', category: 'Neurology' },
  { code: 'G43', description: 'Migraine', descriptionSq: 'Migrenë', category: 'Neurology' },
  { code: 'G43.0', description: 'Migraine with aura', descriptionSq: 'Migrenë me aurë', category: 'Neurology' },
  { code: 'G43.1', description: 'Migraine without aura', descriptionSq: 'Migrenë pa aurë', category: 'Neurology' },
  { code: 'G47', description: 'Sleep disorders', descriptionSq: 'Çrregullime të gjumit', category: 'Neurology' },
  { code: 'G50', description: 'Disorders of trigeminal nerve', descriptionSq: 'Çrregullime të nervit trigeminal', category: 'Neurology' },
  { code: 'G54', description: 'Nerve root and plexus disorders', descriptionSq: 'Çrregullime të rrënjës nervore dhe pleksusit', category: 'Neurology' },
  { code: 'G56', description: 'Carpal tunnel syndrome', descriptionSq: 'Sindroma e tunelit karpal', category: 'Neurology' },

  // H00-H59: Diseases of the eye and adnexa
  { code: 'H10', description: 'Conjunctivitis', descriptionSq: 'Konjunktivit', category: 'Ophthalmology' },
  { code: 'H25', description: 'Age-related cataract', descriptionSq: 'Katarakt i lidhur me moshën', category: 'Ophthalmology' },
  { code: 'H40', description: 'Glaucoma', descriptionSq: 'Glaukoma', category: 'Ophthalmology' },

  // I00-I99: Diseases of the circulatory system
  { code: 'I10', description: 'Essential (primary) hypertension', descriptionSq: 'Hipertensioni esencial (primar)', category: 'Cardiology' },
  { code: 'I20', description: 'Angina pectoris', descriptionSq: 'Angina pectoris', category: 'Cardiology' },
  { code: 'I21', description: 'Acute myocardial infarction', descriptionSq: 'Infarkt akut i miokardit', category: 'Cardiology' },
  { code: 'I25', description: 'Chronic ischaemic heart disease', descriptionSq: 'Sëmundje e zemrës ishemike kronike', category: 'Cardiology' },
  { code: 'I48', description: 'Atrial fibrillation and flutter', descriptionSq: 'Fibrilimi dhe rrahja e atriumit', category: 'Cardiology' },
  { code: 'I50', description: 'Heart failure', descriptionSq: 'Dështimi i zemrës', category: 'Cardiology' },
  { code: 'I63', description: 'Cerebral infarction', descriptionSq: 'Infarkt cerebral', category: 'Cardiology' },
  { code: 'I69', description: 'Sequelae of cerebrovascular disease', descriptionSq: 'Sekuelet e sëmundjes cerebrovaskulare', category: 'Cardiology' },
  { code: 'I70', description: 'Atherosclerosis', descriptionSq: 'Ateroskleroza', category: 'Cardiology' },
  { code: 'I73', description: 'Other peripheral vascular diseases', descriptionSq: 'Sëmundje të tjera vaskulare periferike', category: 'Cardiology' },
  { code: 'I83', description: 'Varicose veins of lower extremities', descriptionSq: 'Dhimbje variçez të ekstremiteteve të poshtme', category: 'Cardiology' },

  // J00-J99: Diseases of the respiratory system
  { code: 'J00', description: 'Acute nasopharyngitis [common cold]', descriptionSq: 'Nazofaringit akut [ftohje]', category: 'Pulmonology' },
  { code: 'J01', description: 'Acute sinusitis', descriptionSq: 'Sinuzit akut', category: 'Pulmonology' },
  { code: 'J02', description: 'Acute pharyngitis', descriptionSq: 'Faringit akut', category: 'Pulmonology' },
  { code: 'J03', description: 'Acute tonsillitis', descriptionSq: 'Amigdalit akut', category: 'Pulmonology' },
  { code: 'J04', description: 'Acute laryngitis and tracheitis', descriptionSq: 'Laringit dhe traheit akut', category: 'Pulmonology' },
  { code: 'J06', description: 'Acute upper respiratory infections of multiple and unspecified sites', descriptionSq: 'Infeksione akute të rrugëve të sipërme respiratore', category: 'Pulmonology' },
  { code: 'J06.9', description: 'Acute upper respiratory infection, unspecified', descriptionSq: 'Infeksion akut i rrugëve të sipërme respiratore, i paspecifikuar', category: 'Pulmonology' },
  { code: 'J18', description: 'Pneumonia, unspecified organism', descriptionSq: 'Pneumoni, organizëm i paspecifikuar', category: 'Pulmonology' },
  { code: 'J20', description: 'Acute bronchitis', descriptionSq: 'Bronshit akut', category: 'Pulmonology' },
  { code: 'J44', description: 'Other chronic obstructive pulmonary disease', descriptionSq: 'Sëmundje pulmonare obstruktive kronike tjetër', category: 'Pulmonology' },
  { code: 'J45', description: 'Asthma', descriptionSq: 'Astmë', category: 'Pulmonology' },
  { code: 'J45.0', description: 'Predominantly allergic asthma', descriptionSq: 'Astmë kryesisht alergjike', category: 'Pulmonology' },
  { code: 'J45.1', description: 'Non-allergic asthma', descriptionSq: 'Astmë jo-alergjike', category: 'Pulmonology' },
  { code: 'J45.9', description: 'Asthma, unspecified', descriptionSq: 'Astmë, e paspecifikuar', category: 'Pulmonology' },
  { code: 'J47', description: 'Bronchiectasis', descriptionSq: 'Bronkiektazë', category: 'Pulmonology' },

  // K00-K93: Diseases of the digestive system
  { code: 'K02', description: 'Dental caries', descriptionSq: 'Prishje e dhëmbëve', category: 'Gastroenterology' },
  { code: 'K21', description: 'Gastro-oesophageal reflux disease', descriptionSq: 'Sëmundja e refluksit gastro-ezofageal', category: 'Gastroenterology' },
  { code: 'K29', description: 'Gastritis and duodenitis', descriptionSq: 'Gastrit dhe duodenit', category: 'Gastroenterology' },
  { code: 'K35', description: 'Acute appendicitis', descriptionSq: 'Apendicit akut', category: 'Gastroenterology' },
  { code: 'K40', description: 'Inguinal hernia', descriptionSq: 'Hernia inguinale', category: 'Gastroenterology' },
  { code: 'K58', description: 'Irritable bowel syndrome', descriptionSq: 'Sindroma e zorrës së irrituar', category: 'Gastroenterology' },
  { code: 'K59', description: 'Other functional intestinal disorders', descriptionSq: 'Çrregullime funksionale të tjera të zorrëve', category: 'Gastroenterology' },
  { code: 'K60', description: 'Fissure and fistula of anal and rectal regions', descriptionSq: 'Fisura dhe fistula e regjioneve anale dhe rektale', category: 'Gastroenterology' },
  { code: 'K76', description: 'Other diseases of liver', descriptionSq: 'Sëmundje të tjera të mëlçisë', category: 'Gastroenterology' },
  { code: 'K80', description: 'Cholelithiasis', descriptionSq: 'Kolelitiazë', category: 'Gastroenterology' },
  { code: 'K81', description: 'Cholecystitis', descriptionSq: 'Kolecistit', category: 'Gastroenterology' },
  { code: 'K92', description: 'Other diseases of digestive system', descriptionSq: 'Sëmundje të tjera të sistemit të tretjes', category: 'Gastroenterology' },

  // L00-L99: Diseases of the skin and subcutaneous tissue
  { code: 'L03', description: 'Cellulitis', descriptionSq: 'Celulit', category: 'Dermatology' },
  { code: 'L20', description: 'Atopic dermatitis', descriptionSq: 'Dermatit atopik', category: 'Dermatology' },
  { code: 'L30', description: 'Other dermatitis', descriptionSq: 'Dermatit tjetër', category: 'Dermatology' },
  { code: 'L30.9', description: 'Dermatitis, unspecified', descriptionSq: 'Dermatit, i paspecifikuar', category: 'Dermatology' },
  { code: 'L40', description: 'Psoriasis', descriptionSq: 'Psoriaza', category: 'Dermatology' },
  { code: 'L50', description: 'Urticaria', descriptionSq: 'Urtikaria', category: 'Dermatology' },
  { code: 'L70', description: 'Acne', descriptionSq: 'Akne', category: 'Dermatology' },
  { code: 'L82', description: 'Seborrhoeic dermatitis', descriptionSq: 'Dermatit seboik', category: 'Dermatology' },

  // M00-M99: Diseases of the musculoskeletal system and connective tissue
  { code: 'M17', description: 'Osteoarthritis of knee', descriptionSq: 'Osteoartrit i gjurit', category: 'Rheumatology' },
  { code: 'M19', description: 'Other osteoarthritis', descriptionSq: 'Osteoartrit tjetër', category: 'Rheumatology' },
  { code: 'M47', description: 'Spondylosis', descriptionSq: 'Spondiloza', category: 'Rheumatology' },
  { code: 'M51', description: 'Other intervertebral disc disorders', descriptionSq: 'Çrregullime të tjera të diskut ndërvertebral', category: 'Rheumatology' },
  { code: 'M54', description: 'Dorsopathies', descriptionSq: 'Dorsopati', category: 'Rheumatology' },
  { code: 'M54.2', description: 'Cervicalgia', descriptionSq: 'Dhimbje qafe', category: 'Rheumatology' },
  { code: 'M54.3', description: 'Sciatica', descriptionSq: 'Shiatikë', category: 'Rheumatology' },
  { code: 'M54.4', description: 'Lumbago with sciatica', descriptionSq: 'Lumbago me shiatikë', category: 'Rheumatology' },
  { code: 'M54.5', description: 'Low back pain', descriptionSq: 'Dhimbje e pjesës së poshtme të shpinës', category: 'Rheumatology' },
  { code: 'M65', description: 'Synovitis and tenosynovitis', descriptionSq: 'Sinovit dhe tenosinovit', category: 'Rheumatology' },
  { code: 'M75', description: 'Shoulder lesions', descriptionSq: 'Lezione të shpatullës', category: 'Rheumatology' },
  { code: 'M79', description: 'Other soft tissue disorders', descriptionSq: 'Çrregullime të tjera të indeve të buta', category: 'Rheumatology' },
  { code: 'M81', description: 'Osteoporosis without pathological fracture', descriptionSq: 'Osteoporoza pa frakturë patologjike', category: 'Rheumatology' },
  { code: 'M89', description: 'Other disorders of bone', descriptionSq: 'Çrregullime të tjera të kockës', category: 'Rheumatology' },

  // N00-N99: Diseases of the genitourinary system
  { code: 'N10', description: 'Acute pyelonephritis', descriptionSq: 'Pielonefrit akut', category: 'Urology' },
  { code: 'N18', description: 'Chronic kidney disease', descriptionSq: 'Sëmundje kronike e veshkës', category: 'Urology' },
  { code: 'N20', description: 'Calculus of kidney and ureter', descriptionSq: 'Llog i veshkës dhe ureterit', category: 'Urology' },
  { code: 'N30', description: 'Cystitis', descriptionSq: 'Cistit', category: 'Urology' },
  { code: 'N39', description: 'Other disorders of urinary system', descriptionSq: 'Çrregullime të tjera të sistemit urinar', category: 'Urology' },
  { code: 'N39.0', description: 'Urinary tract infection, site not specified', descriptionSq: 'Infeksion i traktit urinar', category: 'Urology' },
  { code: 'N40', description: 'Hyperplasia of prostate', descriptionSq: 'Hiperplazi e prostatës', category: 'Urology' },
  { code: 'N70', description: 'Salpingitis and oophoritis', descriptionSq: 'Salpingit dhe ooforit', category: 'Gynecology' },
  { code: 'N73', description: 'Other female pelvic inflammatory diseases', descriptionSq: 'Sëmundje të tjera inflamatore pelvike femërore', category: 'Gynecology' },
  { code: 'N83', description: 'Noninflammatory disorders of ovary, fallopian tube and broad ligament', descriptionSq: 'Çrregullime jo-inflamatore të vezores', category: 'Gynecology' },
  { code: 'N92', description: 'Excessive, frequent and irregular menstruation', descriptionSq: 'Menstruacione të tepërta, të shpeshta dhe të parregullta', category: 'Gynecology' },
  { code: 'N94', description: 'Other and unspecified conditions associated with female genital organs and menstrual cycle', descriptionSq: 'Gjendje të tjera të lidhura me organet gjenitale femërore', category: 'Gynecology' },

  // O00-O99: Pregnancy, childbirth and the puerperium
  { code: 'O80', description: 'Encounter for full-term uncomplicated delivery', descriptionSq: 'Takim për lindje të plotë pa komplikime', category: 'Obstetrics' },

  // P00-P96: Certain conditions originating in the perinatal period
  { code: 'P07', description: 'Disorders related to short gestation and low birth weight', descriptionSq: 'Çrregullime të lidhura me gjendje të shkurtër dhe peshë të ulët', category: 'Neonatology' },

  // Q00-Q99: Congenital malformations
  { code: 'Q21', description: 'Congenital cardiac septal defects', descriptionSq: 'Defekte kongjenitale të septumit të zemrës', category: 'Cardiology' },

  // R00-R99: Symptoms, signs and abnormal clinical and laboratory findings
  { code: 'R00', description: 'Abnormalities of heart beat', descriptionSq: 'Anormalitete të rrahjes së zemrës', category: 'Symptoms' },
  { code: 'R03', description: 'Abnormal blood-pressure reading, without diagnosis', descriptionSq: 'Lexim i pazakontë i tensionit të gjakut, pa diagnozë', category: 'Symptoms' },
  { code: 'R05', description: 'Cough', descriptionSq: 'Kollë', category: 'Symptoms' },
  { code: 'R06', description: 'Abnormalities of breathing', descriptionSq: 'Anormalitete të frymëmarrjes', category: 'Symptoms' },
  { code: 'R06.0', description: 'Dyspnoea', descriptionSq: 'Vështirësi në frymëmarrje', category: 'Symptoms' },
  { code: 'R10', description: 'Abdominal and pelvic pain', descriptionSq: 'Dhimbje abdominale dhe pelvike', category: 'Symptoms' },
  { code: 'R10.4', description: 'Other abdominal pain', descriptionSq: 'Dhimbje abdominale tjetër', category: 'Symptoms' },
  { code: 'R11', description: 'Nausea and vomiting', descriptionSq: 'Të përziera dhe vjellje', category: 'Symptoms' },
  { code: 'R14', description: 'Flatulence and related conditions', descriptionSq: 'Gazra dhe gjendje të ngjashme', category: 'Symptoms' },
  { code: 'R17', description: 'Unspecified jaundice', descriptionSq: 'Verdhëz e paspecifikuar', category: 'Symptoms' },
  { code: 'R20', description: 'Disturbances of skin sensation', descriptionSq: 'Çrregullime të ndjenjës së lëkurës', category: 'Symptoms' },
  { code: 'R50', description: 'Fever', descriptionSq: 'Temperature', category: 'Symptoms' },
  { code: 'R51', description: 'Headache', descriptionSq: 'Dhimbje koke', category: 'Symptoms' },
  { code: 'R52', description: 'Unspecified pain', descriptionSq: 'Dhimbje e paspecifikuar', category: 'Symptoms' },
  { code: 'R53', description: 'Malaise and fatigue', descriptionSq: 'Plogështi dhe lodhje', category: 'Symptoms' },
  { code: 'R55', description: 'Syncope and collapse', descriptionSq: 'Fikëtim dhe rënie', category: 'Symptoms' },
  { code: 'R56', description: 'Convulsions, not elsewhere classified', descriptionSq: 'Sulme, jo të klasifikuara gjetkë', category: 'Symptoms' },

  // S00-T88: Injury, poisoning and certain other consequences of external causes
  { code: 'S00', description: 'Superficial injury of head', descriptionSq: 'Lëndim sipërfaqësor i kokës', category: 'Trauma' },
  { code: 'S06', description: 'Intracranial injury', descriptionSq: 'Lëndim intrakranial', category: 'Trauma' },
  { code: 'S12', description: 'Fracture of cervical vertebrae', descriptionSq: 'Frakturë e vertebrave të qafës', category: 'Trauma' },
  { code: 'S22', description: 'Fracture of rib(s), sternum and thoracic spine', descriptionSq: 'Frakturë e brinjës(ve), sternit dhe shtyllës torakale', category: 'Trauma' },
  { code: 'S32', description: 'Fracture of lumbar spine and pelvis', descriptionSq: 'Frakturë e shtyllës së belit dhe legenit', category: 'Trauma' },
  { code: 'S52', description: 'Fracture of forearm', descriptionSq: 'Frakturë e krahut të poshtëm', category: 'Trauma' },
  { code: 'S72', description: 'Fracture of femur', descriptionSq: 'Frakturë e kofshës', category: 'Trauma' },
  { code: 'S82', description: 'Fracture of lower leg, including ankle', descriptionSq: 'Frakturë e këmbës së poshtme, përfshirë nyjtin', category: 'Trauma' },
  { code: 'S92', description: 'Fracture of foot and toe(s)', descriptionSq: 'Frakturë e këmbës dhe gisht(ave)', category: 'Trauma' },
  { code: 'T14', description: 'Injury of unspecified body region', descriptionSq: 'Lëndim i regjionit të paspecifikuar të trupit', category: 'Trauma' },
  { code: 'T78', description: 'Adverse effects, not elsewhere classified', descriptionSq: 'Efekte të dëmshme, jo të klasifikuara gjetkë', category: 'Toxicology' },

  // Z00-Z99: Factors influencing health status and contact with health services
  { code: 'Z00', description: 'Encounter for general adult medical examination', descriptionSq: 'Takim për ekzaminim mjekësor të përgjithshëm të rriturve', category: 'Preventive' },
  { code: 'Z01', description: 'Encounter for other special examination and investigation', descriptionSq: 'Takim për ekzaminim dhe hetim tjetër të veçantë', category: 'Preventive' },
  { code: 'Z09', description: 'Encounter for follow-up examination after completed treatment', descriptionSq: 'Takim për ekzaminim pasuese pas trajtimit të përfunduar', category: 'Preventive' },
  { code: 'Z10', description: 'Encounter for general adult health examination', descriptionSq: 'Takim për ekzaminim shëndetësor të përgjithshëm të rriturve', category: 'Preventive' },
  { code: 'Z23', description: 'Encounter for immunization', descriptionSq: 'Takim për imunizim', category: 'Preventive' },
  { code: 'Z29', description: 'Need for other prophylactic measures', descriptionSq: 'Nevoja për masa të tjera profilaktike', category: 'Preventive' },
  { code: 'Z71', description: 'Encounter for other counselling and medical advice', descriptionSq: 'Takim për këshillim tjetër dhe këshillë mjekësore', category: 'Preventive' },
  { code: 'Z72', description: 'Problems related to lifestyle', descriptionSq: 'Probleme të lidhura me mënyrën e jetesës', category: 'Preventive' },
  { code: 'Z76', description: 'Encounter for other administrative purposes', descriptionSq: 'Takim për qëllime administrative të tjera', category: 'Preventive' },
  { code: 'Z87', description: 'Personal history of certain conditions', descriptionSq: 'Histori personale e gjendjeve të caktuara', category: 'Preventive' },
];

/**
 * Search ICD-10 codes by query string
 * Searches in code, description, and Albanian description
 */
export function searchIcd10(query: string, limit: number = 50): Icd10Code[] {
  const lowerQuery = query.toLowerCase();
  return ICD10_DATABASE.filter(code => 
    code.code.toLowerCase().includes(lowerQuery) ||
    code.description.toLowerCase().includes(lowerQuery) ||
    code.descriptionSq.toLowerCase().includes(lowerQuery) ||
    code.category.toLowerCase().includes(lowerQuery)
  ).slice(0, limit);
}

/**
 * Get ICD-10 code by exact code
 */
export function getIcd10ByCode(code: string): Icd10Code | undefined {
  return ICD10_DATABASE.find(c => c.code === code);
}

/**
 * Get all codes in a category
 */
export function getIcd10ByCategory(category: string): Icd10Code[] {
  return ICD10_DATABASE.filter(c => c.category === category);
}

/**
 * Get all categories
 */
export function getIcd10Categories(): string[] {
  return [...new Set(ICD10_DATABASE.map(c => c.category))];
}
