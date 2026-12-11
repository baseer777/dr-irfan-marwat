export interface EpiVaccineSpec {
  id: string;
  name: string;
  nameUr: string;
  ageWeeks: number;
  ageLabel: string;
  ageLabelUr: string;
  protectsAgainst: string;
  sourceNote: string;
}

// Official Pakistan Federal Expanded Programme on Immunization (EPI) Schedule (Routine Childhood)
export const PAKISTAN_EPI_SCHEDULE: EpiVaccineSpec[] = [
  {
    id: 'birth-bcg-opv0',
    name: 'BCG + OPV-0 + Hep-B (Birth Dose)',
    nameUr: 'بی سی جی + پولیو قطرے (پیدائش)',
    ageWeeks: 0,
    ageLabel: 'At Birth',
    ageLabelUr: 'پیدائش کے وقت',
    protectsAgainst: 'Tuberculosis, Polio, Hepatitis B',
    sourceNote: 'Pakistan EPI Schedule',
  },
  {
    id: 'w6-penta1-pcv1-opv1-rota1',
    name: 'Pentavalent-1 + PCV-1 + OPV-1 + Rotavirus-1',
    nameUr: 'پینٹاویلنٹ 1 + نمونیا 1 + پولیو 1 + روٹا وائرس 1',
    ageWeeks: 6,
    ageLabel: '6 Weeks',
    ageLabelUr: '6 ہفتے',
    protectsAgainst: 'Diphtheria, Pertussis, Tetanus, Hib, Hep-B, Pneumonia, Polio, Diarrhea',
    sourceNote: 'Pakistan EPI Schedule',
  },
  {
    id: 'w10-penta2-pcv2-opv2-rota2',
    name: 'Pentavalent-2 + PCV-2 + OPV-2 + Rotavirus-2',
    nameUr: 'پینٹاویلنٹ 2 + نمونیا 2 + پولیو 2 + روٹا وائرس 2',
    ageWeeks: 10,
    ageLabel: '10 Weeks',
    ageLabelUr: '10 ہفتے',
    protectsAgainst: 'Diphtheria, Pertussis, Tetanus, Hib, Hep-B, Pneumonia, Polio, Diarrhea',
    sourceNote: 'Pakistan EPI Schedule',
  },
  {
    id: 'w14-penta3-pcv3-opv3-ipv1',
    name: 'Pentavalent-3 + PCV-3 + OPV-3 + IPV-1',
    nameUr: 'پینٹاویلنٹ 3 + نمونیا 3 + پولیو 3 + آئی پی وی 1',
    ageWeeks: 14,
    ageLabel: '14 Weeks',
    ageLabelUr: '14 ہفتے',
    protectsAgainst: 'Diphtheria, Pertussis, Tetanus, Hib, Hep-B, Pneumonia, Polio',
    sourceNote: 'Pakistan EPI Schedule',
  },
  {
    id: 'm9-mr1-tcv-ipv2',
    name: 'Measles-Rubella 1 + Typhoid (TCV) + IPV-2',
    nameUr: 'خسرہ روبیلا 1 + ٹائیفائیڈ + آئی پی وی 2',
    ageWeeks: 39,
    ageLabel: '9 Months',
    ageLabelUr: '9 ماہ',
    protectsAgainst: 'Measles, Rubella, Typhoid Fever, Polio',
    sourceNote: 'Pakistan EPI Schedule',
  },
  {
    id: 'm15-mr2',
    name: 'Measles-Rubella 2 (Booster)',
    nameUr: 'خسرہ روبیلا 2 (بوسٹر)',
    ageWeeks: 65,
    ageLabel: '15 Months',
    ageLabelUr: '15 ماہ',
    protectsAgainst: 'Measles & Rubella long-term immunity',
    sourceNote: 'Pakistan EPI Schedule',
  },
];

// Simplified WHO Child Growth Standards reference medians & -2SD / +2SD bounds (0-60 months)
export interface WhoGrowthReferencePoint {
  month: number;
  boysWeightMedian: number;
  boysWeightLow: number;
  boysWeightHigh: number;
  girlsWeightMedian: number;
  girlsWeightLow: number;
  girlsWeightHigh: number;
  boysHeightMedian: number;
  girlsHeightMedian: number;
}

export const WHO_GROWTH_REFERENCE: WhoGrowthReferencePoint[] = [
  { month: 0, boysWeightMedian: 3.3, boysWeightLow: 2.5, boysWeightHigh: 4.4, girlsWeightMedian: 3.2, girlsWeightLow: 2.4, girlsWeightHigh: 4.2, boysHeightMedian: 49.9, girlsHeightMedian: 49.1 },
  { month: 3, boysWeightMedian: 6.4, boysWeightLow: 5.0, boysWeightHigh: 8.0, girlsWeightMedian: 5.8, girlsWeightLow: 4.5, girlsWeightHigh: 7.5, boysHeightMedian: 61.4, girlsHeightMedian: 59.8 },
  { month: 6, boysWeightMedian: 7.9, boysWeightLow: 6.4, boysWeightHigh: 9.8, girlsWeightMedian: 7.3, girlsWeightLow: 5.7, girlsWeightHigh: 9.3, boysHeightMedian: 67.6, girlsHeightMedian: 65.7 },
  { month: 9, boysWeightMedian: 8.9, boysWeightLow: 7.1, boysWeightHigh: 11.0, girlsWeightMedian: 8.2, girlsWeightLow: 6.5, girlsWeightHigh: 10.5, boysHeightMedian: 72.0, girlsHeightMedian: 70.1 },
  { month: 12, boysWeightMedian: 9.6, boysWeightLow: 7.7, boysWeightHigh: 12.0, girlsWeightMedian: 8.9, girlsWeightLow: 7.0, girlsWeightHigh: 11.5, boysHeightMedian: 75.7, girlsHeightMedian: 74.0 },
  { month: 18, boysWeightMedian: 10.9, boysWeightLow: 8.8, boysWeightHigh: 13.7, girlsWeightMedian: 10.2, girlsWeightLow: 8.1, girlsWeightHigh: 13.2, boysHeightMedian: 82.3, girlsHeightMedian: 80.7 },
  { month: 24, boysWeightMedian: 12.2, boysWeightLow: 9.7, boysWeightHigh: 15.3, girlsWeightMedian: 11.5, girlsWeightLow: 9.0, girlsWeightHigh: 14.8, boysHeightMedian: 87.8, girlsHeightMedian: 86.4 },
  { month: 36, boysWeightMedian: 14.3, boysWeightLow: 11.3, boysWeightHigh: 18.3, girlsWeightMedian: 13.9, girlsWeightLow: 10.8, girlsWeightHigh: 18.1, boysHeightMedian: 96.1, girlsHeightMedian: 95.1 },
  { month: 48, boysWeightMedian: 16.3, boysWeightLow: 12.7, boysWeightHigh: 21.2, girlsWeightMedian: 16.1, girlsWeightLow: 12.3, girlsWeightHigh: 21.5, boysHeightMedian: 103.3, girlsHeightMedian: 102.7 },
  { month: 60, boysWeightMedian: 18.3, boysWeightLow: 14.1, boysWeightHigh: 24.2, girlsWeightMedian: 18.2, girlsWeightLow: 13.7, girlsWeightHigh: 24.9, boysHeightMedian: 110.0, girlsHeightMedian: 109.4 },
];

export interface MilestoneAgeGroup {
  ageLabel: string;
  ageLabelUr: string;
  movement: string[];
  communication: string[];
  learning: string[];
  social: string[];
}

export const DEVELOPMENTAL_MILESTONES: MilestoneAgeGroup[] = [
  {
    ageLabel: '2 – 4 Months',
    ageLabelUr: '2 تا 4 ماہ',
    movement: ['Holds head steadier during tummy time', 'Pushes up on elbows', 'Brings hands toward mouth'],
    communication: ['Coos and makes vowel-like sounds', 'Turns head toward familiar voices'],
    learning: ['Follows moving faces and bright objects with eyes', 'Recognizes caregiver routines'],
    social: ['Smiles responsively when talked to', 'Enjoys gentle eye contact'],
  },
  {
    ageLabel: '6 – 9 Months',
    ageLabelUr: '6 تا 9 ماہ',
    movement: ['Rolls in both directions', 'Sits with minimal or no support', 'Transfers toys between hands'],
    communication: ['Babbles consonant sounds (ba, ma, da)', 'Responds when name is called'],
    learning: ['Explores safe objects curiously', 'Looks for dropped toys'],
    social: ['Knows familiar family faces', 'May show shyness around strangers'],
  },
  {
    ageLabel: '12 – 18 Months',
    ageLabelUr: '12 تا 18 ماہ',
    movement: ['Pulls to stand and takes independent steps', 'Uses thumb and finger to pick up small foods'],
    communication: ['Uses single meaningful words', 'Points to show interest or request items'],
    learning: ['Follows simple 1-step spoken directions', 'Imitates daily actions like brushing'],
    social: ['Plays simple back-and-forth games', 'Seeks comfort from parents'],
  },
  {
    ageLabel: '2 – 3 Years',
    ageLabelUr: '2 تا 3 سال',
    movement: ['Runs steadily, kicks a ball, walks up stairs with support', 'Draws lines or circles with crayons'],
    communication: ['Combines 2–4 words into short phrases', 'Names common pictures and body parts'],
    learning: ['Sorts shapes and colors', 'Engages in simple pretend play'],
    social: ['Plays alongside other children', 'Shows growing independence'],
  },
  {
    ageLabel: '4 – 5 Years',
    ageLabelUr: '4 تا 5 سال',
    movement: ['Hops on one foot, catches bounced ball', 'Holds pencil with improved control'],
    communication: ['Speaks in full sentences clearly', 'Tells simple stories about their day'],
    learning: ['Counts objects and recognizes letters/colors', 'Understands basic time concepts'],
    social: ['Takes turns and cooperates in group play', 'Shows empathy when a friend is upset'],
  },
];
