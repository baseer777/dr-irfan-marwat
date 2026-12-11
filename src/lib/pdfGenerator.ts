import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type {
  Appointment,
  ClinicSettings,
  PaymentSubmission,
  Prescription,
  VaccinationEntry,
} from '../types/clinic.ts';

export function downloadReceiptPdf(
  appointment: Appointment,
  payment: PaymentSubmission | undefined,
  settings: ClinicSettings,
): void {
  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.text(settings.doctorName, 20, 22);
  doc.setFontSize(11);
  doc.text(`${settings.specialty} · ${settings.location} (${settings.landmark})`, 20, 30);
  doc.line(20, 35, 190, 35);

  doc.setFontSize(14);
  doc.text('CLINIC PAYMENT & APPOINTMENT RECEIPT', 20, 46);

  doc.setFontSize(11);
  const rows: [string, string][] = [
    ['Appointment Reference', appointment.referenceCode],
    ['Queue / Turn Number', `#${appointment.queueNumber}`],
    ['Parent / Guardian', appointment.parentName],
    ['Child Name', appointment.childName],
    ['Service', appointment.serviceTitle || appointment.serviceId],
    ['Appointment Date & Slot', `${appointment.appointmentDate} · ${appointment.timeSlot}`],
    ['Payment Method', payment?.method || appointment.paymentMethod],
    ['Amount', payment ? `PKR ${payment.amount}` : settings.consultationFeeLabel],
    ['Transaction ID', payment?.transactionId || 'Clinic Desk / Pending'],
    ['Payment Status', (payment?.status || appointment.paymentStatus).toUpperCase()],
    ['Generated At', new Date().toLocaleString('en-PK', { timeZone: 'Asia/Karachi' })],
  ];

  let y = 58;
  for (const [label, value] of rows) {
    doc.setFont('helvetica', 'bold');
    doc.text(`${label}:`, 20, y);
    doc.setFont('helvetica', 'normal');
    doc.text(String(value).slice(0, 65), 82, y);
    y += 9;
  }

  doc.line(20, y + 4, 190, y + 4);
  doc.setFontSize(9);
  doc.text(
    'Note: Manual transfers are valid only after reception verification. Keep your reference code for clinic check-in.',
    20,
    y + 13,
  );
  doc.save(`receipt-${appointment.referenceCode}.pdf`);
}

export function downloadPrescriptionPdf(
  rx: Prescription,
  settings: ClinicSettings,
): void {
  const doc = new jsPDF();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 18;
  const maxWidth = 174;

  const ensureSpace = (needed: number, currentY: number): number => {
    if (currentY + needed > pageHeight - 28) {
      doc.addPage();
      return 20;
    }
    return currentY;
  };

  // Clinic Pad Header
  doc.setFillColor(15, 118, 110); // teal-700
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(rx.doctorName || settings.doctorName, marginX, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  const pmdcPart = settings.pmdcNumber ? ` · PMDC: ${settings.pmdcNumber}` : '';
  doc.text(`${settings.specialty}${settings.qualifications ? ` · ${settings.qualifications}` : ''}${pmdcPart}`, marginX, 21, { maxWidth });
  doc.text(
    `${settings.exactAddress || `${settings.location} (${settings.landmark})`}${settings.phone ? ` · Ph: ${settings.phone}` : ''}`,
    marginX,
    27,
    { maxWidth },
  );

  // Title & Metadata Bar
  doc.setTextColor(15, 23, 42);
  let y = 44;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('DOCTOR PARCHI / DIGITAL PRESCRIPTION', marginX, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const refLabel = rx.id && rx.id !== 'walk-in' ? `Ref: ${rx.id.slice(0, 8).toUpperCase()}  |  ` : '';
  doc.text(`${refLabel}Date: ${rx.date}`, 192, y, { align: 'right' });

  y += 6;
  doc.setDrawColor(203, 213, 225);
  doc.line(marginX, y, 192, y);
  y += 8;

  // Patient Summary Box
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(marginX, y - 4, maxWidth, 18, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Child Name: ${rx.childName}`, marginX + 4, y + 3);
  doc.setFont('helvetica', 'normal');
  doc.text(`Age / DOB: ${rx.childAge || '—'}`, 125, y + 3);
  doc.text(`Parent / Guardian: ${rx.parentName || 'Parent Account'}`, marginX + 4, y + 10);
  y += 22;

  // Clinical Assessment
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Clinical Assessment / Diagnosis:', marginX, y);
  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const assessmentLines = doc.splitTextToSize(rx.assessment || 'Routine pediatric checkup', maxWidth) as string[];
  y = ensureSpace(assessmentLines.length * 5.2 + 6, y);
  doc.text(assessmentLines, marginX, y);
  y += assessmentLines.length * 5.2 + 6;

  // Rx Medicines Header
  y = ensureSpace(16, y);
  doc.setFillColor(236, 253, 245);
  doc.rect(marginX, y - 4, maxWidth, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 94, 89);
  doc.text('Rx — Prescribed Medicines & Dosage', marginX + 3, y + 1.5);
  doc.setTextColor(15, 23, 42);
  y += 10;

  rx.medicines.forEach((m, idx) => {
    const details = `${m.dosage}  |  ${m.frequency}  |  ${m.duration}`;
    const noteLines = m.notes ? (doc.splitTextToSize(`Note: ${m.notes}`, maxWidth - 8) as string[]) : [];
    const blockHeight = 12 + noteLines.length * 4.5 + 3;
    y = ensureSpace(blockHeight, y);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(`${idx + 1}. ${m.name}`, marginX + 2, y);
    y += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(details, marginX + 7, y, { maxWidth: maxWidth - 8 });
    y += 5;

    if (noteLines.length > 0) {
      doc.setTextColor(71, 85, 105);
      doc.text(noteLines, marginX + 7, y);
      doc.setTextColor(15, 23, 42);
      y += noteLines.length * 4.5;
    }

    doc.setDrawColor(226, 232, 240);
    doc.line(marginX + 2, y + 1, 190, y + 1);
    y += 5;
  });

  if (rx.advice) {
    const adviceLines = doc.splitTextToSize(rx.advice, maxWidth) as string[];
    y = ensureSpace(adviceLines.length * 5 + 14, y + 3);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('Doctor Advice & Warning Signs:', marginX, y);
    y += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.8);
    doc.text(adviceLines, marginX, y);
    y += adviceLines.length * 5 + 5;
  }

  if (rx.followUpDate) {
    y = ensureSpace(12, y + 2);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(`Follow-up Visit Date: ${rx.followUpDate}`, marginX, y);
    y += 8;
  }

  // Footer Signature
  const sigY = Math.max(y + 12, pageHeight - 24);
  if (sigY > pageHeight - 14) {
    doc.addPage();
  }
  const finalSigY = sigY > pageHeight - 14 ? 250 : sigY;
  doc.setDrawColor(148, 163, 184);
  doc.line(128, finalSigY, 192, finalSigY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(rx.doctorName || settings.doctorName, 132, finalSigY + 5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Authorized Pediatrician Signature', 132, finalSigY + 9.5);

  const safeChild = (rx.childName || 'patient').replace(/[^a-zA-Z0-9_-]+/g, '-');
  doc.save(`doctor-parchi-${safeChild}-${rx.date}.pdf`);
}

export function downloadVaccinationPdf(
  childName: string,
  dob: string,
  records: VaccinationEntry[],
  settings: ClinicSettings,
): void {
  const doc = new jsPDF();
  doc.setFontSize(17);
  doc.text(`${settings.doctorName} — Child Immunization Record`, 20, 22);
  doc.setFontSize(10);
  doc.text(`${settings.location} · ${settings.landmark}`, 20, 29);
  doc.line(20, 34, 190, 34);

  doc.setFontSize(12);
  doc.text(`Child Name: ${childName}`, 20, 44);
  doc.text(`Date of Birth: ${dob}`, 20, 51);
  doc.setFontSize(9);
  doc.text('Reference: Pakistan Federal EPI Routine Schedule (Educational & Tracking Record)', 20, 58);

  let y = 70;
  records.forEach((rec) => {
    doc.setFont('helvetica', 'bold');
    doc.text(`${rec.dueAgeLabel} — ${rec.vaccineName}`, 20, y, { maxWidth: 120 });
    doc.setFont('helvetica', 'normal');
    doc.text(
      `${rec.status.toUpperCase()}${rec.administeredDate ? ` (${rec.administeredDate})` : ''}`,
      145,
      y,
    );
    y += 10;
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
  });

  doc.save(`vaccinations-${childName.replace(/\s+/g, '-')}.pdf`);
}

export async function downloadClinicQrPosterPdf(
  settings: ClinicSettings,
  websiteUrl: string,
): Promise<void> {
  const cleanUrl = (websiteUrl || window.location.origin).trim();
  const qrDataUrl = await QRCode.toDataURL(cleanUrl, {
    width: 420,
    margin: 1,
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const centerX = 105;

  // Top Header Band
  doc.setFillColor(15, 118, 110); // teal-700
  doc.rect(0, 0, 210, 52, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.text(settings.doctorName, centerX, 20, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.text(settings.qualifications || 'MBBS (KMC Peshawar), FCPS (Paediatrics)', centerX, 30, { align: 'center' });

  doc.setFontSize(10.5);
  doc.text(`${settings.specialty} · 8 Years Experience (KTH, LRH Peshawar & DHQ D.I. Khan)`, centerX, 40, { align: 'center' });

  // Scan Callout
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('SCAN FOR ONLINE APPOINTMENT & DOCTOR PARCHI', centerX, 68, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(71, 85, 105);
  doc.text('Book Your Turn Online · Check Live Queue · Download Digital Prescription PDF', centerX, 76, { align: 'center' });

  // QR Box Frame
  doc.setDrawColor(15, 118, 110);
  doc.setLineWidth(1.2);
  doc.roundedRect(60, 84, 90, 90, 6, 6, 'S');
  doc.addImage(qrDataUrl, 'PNG', 66, 90, 78, 78);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 118, 110);
  doc.text(cleanUrl.slice(0, 72), centerX, 182, { align: 'center' });

  // Clinic Details Card
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.5);
  doc.roundedRect(18, 192, 174, 72, 4, 4, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('CLINIC TIMINGS, ADDRESS & CONTACT', centerX, 202, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const lines = [
    `Address: ${settings.exactAddress}`,
    `Timings: ${settings.availabilityNote}`,
    `Appointment #: ${settings.phone}   |   Official WhatsApp: ${settings.whatsapp}`,
    `Email: ${settings.email}`,
    `Fee: ${settings.consultationFeeLabel} (Free Follow-up within ${settings.followUpValidityDays || 7} Days)`,
    `Facilities: Attached Hamza Medical Store, Laboratory, X-Ray & Ultrasound`,
    `Policy: Only 1 Attendant inside Doctor's Room · Vaccines advised via Govt. EPI Center`,
  ];

  let y = 212;
  lines.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, 162) as string[];
    doc.text(wrapped, 24, y);
    y += wrapped.length * 5.2 + 1.5;
  });

  // Footer strip
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Print & display at Clinic Reception Desk / Waiting Area — ${settings.location} (${settings.landmark})`,
    centerX,
    282,
    { align: 'center' },
  );

  doc.save('dr-irfan-ullah-marwat-clinic-qr-poster.pdf');
}

export type ParentGuideId = 'newborn' | 'feeding' | 'fever' | 'vaccination';

interface GuideSection {
  headingEn: string;
  headingUrRoman: string;
  points: string[];
}

const PARENT_GUIDES: Record<
  ParentGuideId,
  {
    fileName: string;
    titleEn: string;
    titleUrRoman: string;
    subtitle: string;
    sections: GuideSection[];
  }
> = {
  newborn: {
    fileName: 'parent-guide-newborn-care.pdf',
    titleEn: 'Newborn Care Guide (First 28 Days)',
    titleUrRoman: 'Nozaida Bachay Ki Hifazat Aur Dekhbhaal Guide',
    subtitle: 'Bilingual Parent Education Handout (English + Roman Urdu)',
    sections: [
      {
        headingEn: '1. Feeding & Hydration',
        headingUrRoman: 'Doodh Pilana Aur Ghizaiyat',
        points: [
          'Feed on demand every 2–3 hours (8–12 times in 24 hours). Exclusive breastmilk is best for the first 6 months.',
          'Roman Urdu: Har 2 se 3 ghantay baad bachay ko doodh pilayein. Pehle 6 maah sirf maa ka doodh behtareen hai; pani ya ghutti doctor ke mashwaray ke baghair na dein.',
          'Healthy sign: 6+ wet diapers per day after day 4 and steady weight gain.',
        ],
      },
      {
        headingEn: '2. Umbilical Cord & Hygiene',
        headingUrRoman: 'Naaf Ki Safai Aur Hifazat',
        points: [
          'Keep the umbilical stump clean and dry; fold the diaper below the cord. Avoid home powders, ash, or oils.',
          'Roman Urdu: Naaf ko hamesha saaf aur khushk rakhein. Kisi qism ka oil, surma ya gharelu powder na lagayein.',
          'Wash hands with soap before handling the baby and limit crowded visits during the first month.',
        ],
      },
      {
        headingEn: '3. Safe Sleep & Warmth',
        headingUrRoman: 'Mehfooz Neend Aur Mausam Ka Khayal',
        points: [
          'Always place the baby to sleep on their back on a firm, flat mattress without loose pillows or heavy quilts.',
          'Roman Urdu: Bachay ko hamesha seedha peeth ke bal sulayein; bhari razai ya takiye chehray ke qareeb na rakhein.',
        ],
      },
      {
        headingEn: '4. Urgent Danger Signs (Visit ER Immediately)',
        headingUrRoman: 'Khatray Ki Alamaat (Fori Hospital Emergency Jayein)',
        points: [
          'Any fever (temperature >= 100.4 F / 38 C) or very cold body, fast/labored breathing, blue lips, fits/seizures, yellow palms/soles (jaundice), or refusal to feed.',
          'Roman Urdu: Bukhar, tez saans, hont neelay parna, jhatkay, doodh bilkul na peena ya shadeed yarqan (peela rang) ho to fori Trauma Center ya qareebi hospital emergency jayein.',
        ],
      },
    ],
  },
  feeding: {
    fileName: 'parent-guide-feeding-weaning-chart.pdf',
    titleEn: 'Infant Feeding & Weaning Chart (0 to 24 Months)',
    titleUrRoman: 'Bachon Ki Khurak Aur Thoss Ghiza Chart (0 se 24 Maah)',
    subtitle: 'Bilingual Nutrition Guide Tailored for Pakistani Families',
    sections: [
      {
        headingEn: '0 – 6 Months: Exclusive Milk Feeding',
        headingUrRoman: '0 se 6 Maah: Sirf Maa Ka Doodh',
        points: [
          'Exclusive breastfeeding on demand (day & night). No water, honey, herbal drops, or solid foods before 6 months unless advised by your pediatrician.',
          'Roman Urdu: Pehle 6 maah sirf doodh pilayein. 1 saal se kam umar bachay ko shehad (honey) bilkul na dein.',
        ],
      },
      {
        headingEn: '6 – 8 Months: Starting Soft Mashed Solids (2–3 meals/day)',
        headingUrRoman: '6 se 8 Maah: Naram Aur Mashed Ghiza Ki Shuruat',
        points: [
          'Start with 2–3 tablespoons of smooth, mashed homemade foods: khichdi, suji kheer (low/no added sugar), mashed banana, mashed boiled potato/pumpkin, soft daal.',
          'Roman Urdu: Ghar ki saaf naram khichdi, daal, masla hua kela, aaloo ya kaddu din mein 2–3 dafa thori miqdar se shuru karein. Har nayi ghiza 3 din ke farq se shuru karein.',
        ],
      },
      {
        headingEn: '9 – 11 Months: Finely Chopped & Finger Foods (3–4 meals + snacks)',
        headingUrRoman: '9 se 11 Maah: Choti Boti Aur Finger Foods',
        points: [
          'Include iron-rich foods daily: well-cooked minced meat/chicken, egg yolk/whole egg, lentils (daal), soft chapati dipped in daal, yogurt, and seasonal fruits.',
          'Roman Urdu: Khoon ki kami se bachao ke liye anda, keema/chicken, daal, dahi aur mausami phal rozana shamil karein.',
        ],
      },
      {
        headingEn: '12 – 24 Months: Family Meals (3 meals + 2 healthy snacks)',
        headingUrRoman: '12 se 24 Maah: Ghar Ka Mutawazan Khana',
        points: [
          'Transition to family foods with minimal spice/salt. Avoid chips, fizzy drinks, packaged juices, and tea (chai blocks iron absorption).',
          'Roman Urdu: Bachon ko chai, cold drinks, chips aur meethay packets se door rakhein kyunke chai khoon mein iron jazb honay se rokti hai.',
        ],
      },
    ],
  },
  fever: {
    fileName: 'parent-guide-fever-management.pdf',
    titleEn: 'Childhood Fever Management Guide',
    titleUrRoman: 'Bachon Mein Bukhar Ki Hifazat Aur Rehnumai',
    subtitle: 'Safe Home Comfort Steps & Emergency Red Flags (No Self-Medication)',
    sections: [
      {
        headingEn: '1. Measuring Fever Safely',
        headingUrRoman: 'Bukhar Sahi Tareeqay Se Check Karna',
        points: [
          'Use a digital thermometer under the armpit (axillary). Temperature of 100.4 F (38.0 C) or higher is considered fever.',
          'Roman Urdu: Bukhar hamesha digital thermometer se baghal mein check karein; haath laga kar andaza na lagayein.',
        ],
      },
      {
        headingEn: '2. Safe Home Comfort Measures',
        headingUrRoman: 'Ghar Par Mehfooz Dekhbhaal',
        points: [
          'Dress the child in one light cotton layer and keep the room comfortable (not freezing). Offer frequent fluids, breastmilk, clean water, or ORS.',
          'Roman Urdu: Bachay ko halkay suti kapray pehnayein, kamray mein hawa rakhein, aur baar baar pani, doodh ya ORS pilayein. Baraf ya thanday pani ki pattiyan bilkul na karein.',
        ],
      },
      {
        headingEn: '3. Medicine Safety Rule',
        headingUrRoman: 'Dawa Ka Mehfooz Istemaal',
        points: [
          'NEVER give aspirin to children, NEVER start antibiotics without a doctor’s prescription, and always confirm exact weight-based syrup dosing with your pediatrician.',
          'Roman Urdu: Doctor ke mashwaray ke baghair antibiotics ya apne andazay se dawa ki miqdar mat dein. Hamesha wazan ke mutabiq doctor ki tajweez karda miqdar istemaal karein.',
        ],
      },
      {
        headingEn: '4. When to Visit Emergency Room Immediately',
        headingUrRoman: 'Kab Fori Hospital Emergency Jana Zaroori Hai',
        points: [
          'Baby under 3 months with ANY fever; fits/seizures; trouble breathing or chest indrawing; stiff neck; purplish rash; extreme sleepiness; or inability to drink fluids.',
          'Roman Urdu: 3 maah se kam umar bachay ko bukhar, jhatkay, saans mein takleef, shadeed susti ya pani na pee sakna — fori Trauma Center Emergency jayein.',
        ],
      },
    ],
  },
  vaccination: {
    fileName: 'parent-guide-pakistan-epi-vaccination-card.pdf',
    titleEn: 'Printable Child Vaccination Card (Pakistan EPI Schedule)',
    titleUrRoman: 'Bachon Ka Hifazati Teekon Ka Card (Pakistan EPI Schedule)',
    subtitle: 'Track Doses Administered at Official Government EPI Centers',
    sections: [
      {
        headingEn: 'Child Information (Fill by Hand)',
        headingUrRoman: 'Bachay Ki Maloomat',
        points: [
          'Child Name: _______________________________   Date of Birth: ____ / ____ / ________   Gender: M / F',
          'Parent Name: ______________________________   Phone: ___________________________',
        ],
      },
      {
        headingEn: 'Pakistan EPI Routine Schedule Checklist',
        headingUrRoman: 'Pakistan EPI Hifazati Teekon Ka Schedule',
        points: [
          '[ ] At Birth       — BCG + OPV-0 + Hep-B (Birth)           | Date: ___/___/___  EPI Center: ___________',
          '[ ] 6 Weeks        — OPV-1 + Penta-1 + PCV-1 + Rota-1      | Date: ___/___/___  EPI Center: ___________',
          '[ ] 10 Weeks       — OPV-2 + Penta-2 + PCV-2 + Rota-2      | Date: ___/___/___  EPI Center: ___________',
          '[ ] 14 Weeks       — OPV-3 + Penta-3 + PCV-3 + IPV-1       | Date: ___/___/___  EPI Center: ___________',
          '[ ] 9 Months       — MR-1 (Measles-Rubella) + TCV + IPV-2  | Date: ___/___/___  EPI Center: ___________',
          '[ ] 15 Months      — MR-2 (Measles-Rubella Booster)        | Date: ___/___/___  EPI Center: ___________',
        ],
      },
      {
        headingEn: 'Clinic Vaccination Policy',
        headingUrRoman: 'Clinic Ki Vaccination Policy',
        points: [
          'Vaccines are NOT administered inside the clinic. Visit our clinic for vaccination schedule review, catch-up prescriptions for missed doses, and guidance to the official Government EPI Center.',
          'Roman Urdu: Teekay clinic mein nahi lagaye jatay; doctor sahab mukammal nuskha aur qareebi sarkari EPI Center ke liye rehnumai faraham kartay hain.',
        ],
      },
    ],
  },
};

export function downloadParentGuidePdf(guideId: ParentGuideId, settings: ClinicSettings): void {
  const guide = PARENT_GUIDES[guideId];
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const marginX = 16;
  const maxWidth = 178;
  const pageHeight = doc.internal.pageSize.getHeight();

  // Header Banner
  doc.setFillColor(15, 118, 110);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(settings.doctorName, marginX, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`${settings.qualifications} · ${settings.specialty}`, marginX, 19.5, { maxWidth });
  doc.text(
    `${settings.exactAddress} · Ph: ${settings.phone} · WhatsApp: ${settings.whatsapp}`,
    marginX,
    26,
    { maxWidth },
  );

  // Title Block
  let y = 44;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(guide.titleEn, marginX, y);
  y += 6;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 118, 110);
  doc.text(guide.titleUrRoman, marginX, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(guide.subtitle, marginX, y);
  y += 4;
  doc.setDrawColor(203, 213, 225);
  doc.line(marginX, y, 194, y);
  y += 7;

  for (const sec of guide.sections) {
    if (y > pageHeight - 45) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${sec.headingEn}  (${sec.headingUrRoman})`, marginX, y, { maxWidth });
    y += 5.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(51, 65, 85);
    for (const pt of sec.points) {
      const wrapped = doc.splitTextToSize(`• ${pt}`, maxWidth - 2) as string[];
      if (y + wrapped.length * 4.6 > pageHeight - 36) {
        doc.addPage();
        y = 20;
      }
      doc.text(wrapped, marginX + 2, y);
      y += wrapped.length * 4.6 + 1.8;
    }
    y += 3;
  }

  // Prominent Medical Disclaimer Box
  const boxY = Math.max(y + 2, pageHeight - 34);
  doc.setFillColor(254, 242, 242);
  doc.setDrawColor(248, 113, 113);
  doc.roundedRect(marginX, boxY, maxWidth, 22, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(153, 27, 27);
  doc.text('MEDICAL DISCLAIMER / TIBBI INTIBAAH:', marginX + 3, boxY + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const disclaimerText =
    'This handout is for general parent education only and does NOT replace an in-person examination, diagnosis, or prescription by ' +
    settings.doctorName +
    '. Never self-prescribe antibiotics or dosage. In any emergency (breathing difficulty, seizures, unconsciousness, blue lips, or newborn fever), go straight to Trauma Center Emergency or the nearest hospital ER.';
  doc.text(doc.splitTextToSize(disclaimerText, maxWidth - 6) as string[], marginX + 3, boxY + 10.5);

  doc.save(guide.fileName);
}

