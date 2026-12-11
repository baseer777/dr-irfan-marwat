import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Syringe,
  TrendingUp,
  Calculator,
  Sparkles,
  ShieldAlert,
  Download,
  CheckCircle2,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext.tsx';
import {
  DEVELOPMENTAL_MILESTONES,
  PAKISTAN_EPI_SCHEDULE,
  WHO_GROWTH_REFERENCE,
} from '../data/pediatricToolsData.ts';
import { downloadParentGuidePdf, downloadVaccinationPdf } from '../lib/pdfGenerator.ts';
import type { ParentGuideId } from '../lib/pdfGenerator.ts';
import { CLINIC_IMAGES } from '../data/clinicDefaults.ts';
import type { VaccinationEntry } from '../types/clinic.ts';

export const HealthToolsPage: React.FC = () => {
  const { language, settings, navigate } = useClinic();
  const [activeTab, setActiveTab] = useState<'vaccine' | 'growth' | 'bmi' | 'milestones' | 'safety'>('vaccine');

  // 1. Vaccine Tracker
  const [vacChildName, setVacChildName] = useState('My Child');
  const [vacDob, setVacDob] = useState('2026-06-01');
  const [completedMap, setCompletedMap] = useState<Record<string, string>>({});

  const vaccineList: VaccinationEntry[] = useMemo(() => {
    const dobDate = new Date(`${vacDob}T00:00:00`);
    const today = new Date();
    return PAKISTAN_EPI_SCHEDULE.map((v) => {
      const dueDate = new Date(dobDate.getTime() + v.ageWeeks * 7 * 86400000);
      const adminDate = completedMap[v.id];
      let status: VaccinationEntry['status'] = 'upcoming';
      if (adminDate) {
        status = 'completed';
      } else if (today.getTime() - dueDate.getTime() > 28 * 86400000) {
        status = 'overdue';
      } else if (today.getTime() >= dueDate.getTime() - 7 * 86400000) {
        status = 'due';
      }
      return {
        vaccineId: v.id,
        vaccineName: language === 'ur' ? v.nameUr : v.name,
        dueAgeLabel: `${language === 'ur' ? v.ageLabelUr : v.ageLabel} (${dueDate.toISOString().slice(0, 10)})`,
        administeredDate: adminDate,
        status,
      };
    });
  }, [vacDob, completedMap, language]);

  // 2. Growth Tracker
  const [gGender, setGGender] = useState<'male' | 'female'>('male');
  const [gAgeMonths, setGAgeMonths] = useState(12);
  const [gWeightKg, setGWeightKg] = useState(9.4);
  const [gHeightCm, setGHeightCm] = useState(75);
  const [growthEntries, setGrowthEntries] = useState<{ month: number; childWeight: number; childHeight: number }[]>([
    { month: 12, childWeight: 9.4, childHeight: 75 },
  ]);

  const addGrowthEntry = (e: React.FormEvent) => {
    e.preventDefault();
    setGrowthEntries((prev) => {
      const filtered = prev.filter((p) => p.month !== gAgeMonths);
      return [...filtered, { month: gAgeMonths, childWeight: gWeightKg, childHeight: gHeightCm }].sort(
        (a, b) => a.month - b.month,
      );
    });
  };

  const chartData = useMemo(() => {
    return WHO_GROWTH_REFERENCE.map((ref) => {
      const userPt = growthEntries.find((e) => e.month === ref.month);
      return {
        month: `${ref.month}m`,
        whoMedian: gGender === 'male' ? ref.boysWeightMedian : ref.girlsWeightMedian,
        whoLow: gGender === 'male' ? ref.boysWeightLow : ref.girlsWeightLow,
        whoHigh: gGender === 'male' ? ref.boysWeightHigh : ref.girlsWeightHigh,
        childWeight: userPt?.childWeight ?? null,
      };
    });
  }, [gGender, growthEntries]);

  // 3. Pediatric BMI Calculator
  const [bmiAgeYears, setBmiAgeYears] = useState(6);
  const [bmiSex, setBmiSex] = useState<'male' | 'female'>('male');
  const [bmiWeight, setBmiWeight] = useState(20);
  const [bmiHeight, setBmiHeight] = useState(115);

  const bmiValue = bmiHeight > 0 ? Number((bmiWeight / Math.pow(bmiHeight / 100, 2)).toFixed(1)) : 0;
  const bmiGuidance = useMemo(() => {
    if (bmiAgeYears < 2) {
      return 'For children under 2 years, weight-for-length (WHO Growth Standards) is used instead of BMI-for-age. Consult Dr. Irfan Ullah Marwat for accurate plotting.';
    }
    const lowCut = bmiAgeYears < 6 ? 13.6 : bmiAgeYears < 12 ? 14.2 : 15.8;
    const highCut = bmiAgeYears < 6 ? 17.4 : bmiAgeYears < 12 ? 20.5 : 24.0;
    if (bmiValue < lowCut) {
      return `BMI ${bmiValue} kg/m² (${bmiSex}, age ${bmiAgeYears}y) appears below typical age-reference range. A pediatric nutritional evaluation is recommended.`;
    }
    if (bmiValue > highCut) {
      return `BMI ${bmiValue} kg/m² (${bmiSex}, age ${bmiAgeYears}y) appears above typical age-reference range. Discuss healthy activity and family meal habits with your pediatrician.`;
    }
    return `BMI ${bmiValue} kg/m² (${bmiSex}, age ${bmiAgeYears}y) falls within typical educational BMI-for-age expectations. Always interpret alongside height velocity.`;
  }, [bmiAgeYears, bmiSex, bmiValue]);

  // 4. Milestones
  const [milestoneIdx, setMilestoneIdx] = useState(0);
  const activeMilestone = DEVELOPMENTAL_MILESTONES[milestoneIdx];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="max-w-3xl space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
          {language === 'ur' ? 'بچوں کی صحت کے تعلیمی ٹولز' : 'Child Health & Growth Tools'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Educational tracking tools aligned with Pakistan EPI immunization guidance and WHO child growth standards. These tools do not replace clinical diagnosis.
        </p>
      </div>

      {/* Tool Tabs */}
      <div className="flex gap-2 overflow-x-auto p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        {[
          { key: 'vaccine', icon: Syringe, label: language === 'ur' ? 'ویکسینیشن ٹریکر' : 'Vaccination Tracker' },
          { key: 'growth', icon: TrendingUp, label: language === 'ur' ? 'نمو چارٹ (WHO)' : 'WHO Growth Tracker' },
          { key: 'bmi', icon: Calculator, label: language === 'ur' ? 'بی ایم آئی کیلکولیٹر' : 'Child BMI Calculator' },
          { key: 'milestones', icon: Sparkles, label: language === 'ur' ? 'نشوونما کے مراحل' : 'Milestone Guide' },
          { key: 'safety', icon: ShieldAlert, label: language === 'ur' ? 'ادویات کی حفاظت' : 'Medicine Safety' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key as typeof activeTab)}
            className={`shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
              activeTab === t.key
                ? 'bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <t.icon className="w-4 h-4 shrink-0" />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Tab 1: Vaccination Tracker */}
      {activeTab === 'vaccine' && (
        <div className="p-5 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
              <label className="text-sm space-y-1">
                <span className="font-medium text-slate-700 dark:text-slate-200">Child Name</span>
                <input
                  value={vacChildName}
                  onChange={(e) => setVacChildName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </label>
              <label className="text-sm space-y-1">
                <span className="font-medium text-slate-700 dark:text-slate-200">Date of Birth</span>
                <input
                  type="date"
                  value={vacDob}
                  onChange={(e) => setVacDob(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={() => downloadVaccinationPdf(vacChildName, vacDob, vaccineList, settings)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Download PDF Record
            </button>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Source: Pakistan Federal Expanded Programme on Immunization (EPI) Routine Schedule — Educational Tracker. Confirm catch-up or optional private vaccines with {settings.doctorName}.
          </p>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {vaccineList.map((v) => {
              const statusTone =
                v.status === 'completed'
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : v.status === 'overdue'
                    ? 'text-rose-700 dark:text-rose-300'
                    : v.status === 'due'
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-slate-500 dark:text-slate-400';
              return (
                <div key={v.vaccineId} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm text-slate-900 dark:text-white">{v.vaccineName}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">Target: {v.dueAgeLabel}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-bold uppercase ${statusTone}`}>{v.status}</span>
                    <input
                      type="date"
                      value={completedMap[v.vaccineId] || ''}
                      onChange={(e) =>
                        setCompletedMap((prev) => ({
                          ...prev,
                          [v.vaccineId]: e.target.value,
                        }))
                      }
                      aria-label={`Administered date for ${v.vaccineName}`}
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 2: WHO Growth Tracker */}
      {activeTab === 'growth' && (
        <div className="p-5 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-6">
          <form onSubmit={addGrowthEntry} className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-end">
            <label className="text-xs space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">Sex</span>
              <select
                value={gGender}
                onChange={(e) => setGGender(e.target.value as 'male' | 'female')}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                <option value="male">Boy</option>
                <option value="female">Girl</option>
              </select>
            </label>
            <label className="text-xs space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">Age (Months)</span>
              <select
                value={gAgeMonths}
                onChange={(e) => setGAgeMonths(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                {WHO_GROWTH_REFERENCE.map((r) => (
                  <option key={r.month} value={r.month}>{r.month} months</option>
                ))}
              </select>
            </label>
            <label className="text-xs space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">Weight (kg)</span>
              <input
                type="number"
                step="0.1"
                min="1"
                max="40"
                value={gWeightKg}
                onChange={(e) => setGWeightKg(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">Height (cm)</span>
              <input
                type="number"
                step="0.5"
                min="40"
                max="140"
                value={gHeightCm}
                onChange={(e) => setGHeightCm(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </label>
            <button type="submit" className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold">
              Plot on WHO Curve
            </button>
          </form>

          <div className="h-80 w-full min-w-0">
            <ResponsiveContainer width="100%" height={300} minWidth={0}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" />
                <YAxis unit="kg" />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="whoHigh" name="WHO +2 SD" stroke="#94a3b8" strokeDasharray="4 4" dot={false} />
                <Line type="monotone" dataKey="whoMedian" name="WHO Median (50th)" stroke="#0f766e" strokeWidth={2} />
                <Line type="monotone" dataKey="whoLow" name="WHO -2 SD" stroke="#94a3b8" strokeDasharray="4 4" dot={false} />
                <Line type="monotone" dataKey="childWeight" name="Your Child (kg)" stroke="#e11d48" strokeWidth={3} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Educational reference based on WHO Child Growth Standards (0–60 months). Discuss any sudden percentile crossing with Dr. Irfan Ullah Marwat.
          </p>
        </div>
      )}

      {/* Tab 3: Pediatric BMI Calculator */}
      {activeTab === 'bmi' && (
        <div className="p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Pediatric BMI-for-Age Calculator (2–18 Years)
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs space-y-1">
                <span>Age (Years)</span>
                <input type="number" min={1} max={18} value={bmiAgeYears} onChange={(e) => setBmiAgeYears(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              </label>
              <label className="text-xs space-y-1">
                <span>Sex</span>
                <select value={bmiSex} onChange={(e) => setBmiSex(e.target.value as 'male' | 'female')} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                  <option value="male">Boy</option>
                  <option value="female">Girl</option>
                </select>
              </label>
              <label className="text-xs space-y-1">
                <span>Weight (kg)</span>
                <input type="number" step="0.5" min={3} max={120} value={bmiWeight} onChange={(e) => setBmiWeight(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              </label>
              <label className="text-xs space-y-1">
                <span>Height (cm)</span>
                <input type="number" min={45} max={200} value={bmiHeight} onChange={(e) => setBmiHeight(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              </label>
            </div>
          </div>
          <div className="p-6 rounded-2xl bg-[#A8DADC]/25 dark:bg-slate-800 space-y-3">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Calculated BMI</p>
            <p className="font-mono text-4xl font-bold text-teal-800 dark:text-teal-300 tabular-nums">{bmiValue} kg/m²</p>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{bmiGuidance}</p>
          </div>
        </div>
      )}

      {/* Tab 4: Milestones */}
      {activeTab === 'milestones' && (
        <div className="p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-6">
          <div className="flex flex-wrap gap-2">
            {DEVELOPMENTAL_MILESTONES.map((m, i) => (
              <button
                key={m.ageLabel}
                type="button"
                onClick={() => setMilestoneIdx(i)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold ${
                  milestoneIdx === i
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                {language === 'ur' ? m.ageLabelUr : m.ageLabel}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[
              { title: 'Movement & Physical', items: activeMilestone.movement },
              { title: 'Communication & Language', items: activeMilestone.communication },
              { title: 'Learning & Problem Solving', items: activeMilestone.learning },
              { title: 'Social & Emotional', items: activeMilestone.social },
            ].map((block) => (
              <div key={block.title} className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 space-y-2.5">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">{block.title}</h3>
                <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                  {block.items.map((it) => (
                    <li key={it} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                      <span>{it}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Every child develops at their own pace. This guide is educational and cannot diagnose developmental delays; please book a consultation if you have concerns.
          </p>
        </div>
      )}

      {/* Tab 5: Medicine Safety */}
      {activeTab === 'safety' && (
        <div className="p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 bg-[#FFB4A2]/20 dark:bg-slate-900 space-y-5">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Pediatric Medicine Safety Policy
          </h2>
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            For child safety, this website intentionally does NOT provide an unrestricted public medicine-dose or prescription calculator. Children’s medication doses depend strictly on exact body weight, syrup concentration (mg/mL), age, hydration status, and clinical diagnosis.
          </p>
          <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-200 list-disc pl-5">
            <li>Always check the exact concentration printed on the bottle (for example, 120 mg/5 mL vs 250 mg/5 mL).</li>
            <li>Use a marked oral dosing syringe rather than household kitchen spoons.</li>
            <li>Never give aspirin or leftover adult medicines to children unless specifically directed by a physician.</li>
            <li>When uncertain about a dose or symptom, contact the clinic or visit emergency care immediately.</li>
          </ul>
          <button
            type="button"
            onClick={() => navigate('book')}
            className="px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold"
          >
            Book Pediatric Consultation
          </button>
        </div>
      )}

      {/* Downloadable Bilingual Parent PDF Guides */}
      <section className="p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-300">
            {language === 'ur' ? 'والدین کے لیے مفت دو لسانی پی ڈی ایف گائیڈز' : 'Free Printable Parent PDF Guides (English + Urdu)'}
          </p>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {language === 'ur'
              ? 'بچوں کی نگہداشت کی رہنما کتابچے ڈاؤن لوڈ کریں'
              : 'Download Bilingual Child Care Handouts'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {language === 'ur'
              ? 'ہر گائیڈ میں انگریزی اور رومن اردو ہدایات کے ساتھ میڈیکل ڈسکلیمر شامل ہے۔ پرنٹ کریں یا فون میں محفوظ رکھیں۔'
              : 'Each printable PDF includes English & Roman Urdu guidance plus a clear medical disclaimer.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(
            [
              {
                id: 'newborn' as ParentGuideId,
                title: language === 'ur' ? 'نوزائیدہ بچے کی نگہداشت' : 'Newborn Care Guide',
                desc:
                  language === 'ur'
                    ? 'دودھ پلانا، ناف کی صفائی، محفوظ نیند اور خطرے کی علامات۔'
                    : 'Feeding cues, safe sleep, cord care, and newborn danger signs.',
              },
              {
                id: 'feeding' as ParentGuideId,
                title: language === 'ur' ? 'غذا اور ٹھوس خوراک چارٹ' : 'Feeding & Weaning Chart',
                desc:
                  language === 'ur'
                    ? '0 سے 24 ماہ تک بچے کی عمر کے مطابق متوازن غذا کا چارٹ۔'
                    : 'Age-by-age 0–24 month complementary feeding & nutrition chart.',
              },
              {
                id: 'fever' as ParentGuideId,
                title: language === 'ur' ? 'بخار میں فوری رہنمائی' : 'Fever Management Guide',
                desc:
                  language === 'ur'
                    ? 'گھریلو احتیاط، پانی/او آر ایس اور کب فوری ایمرجنسی جانا ہے۔'
                    : 'Safe fever monitoring, hydration tips, and emergency warning signs.',
              },
              {
                id: 'vaccination' as ParentGuideId,
                title: language === 'ur' ? 'پرنٹ ایبل ویکسینیشن کارڈ' : 'Printable Vaccination Card',
                desc:
                  language === 'ur'
                    ? 'پاکستان EPI شیڈول کارڈ (سرکاری EPI سینٹر پر تاریخ درج کریں)۔'
                    : 'Pakistan EPI routine schedule card to record dates at EPI centers.',
              },
            ] as const
          ).map((guide) => (
            <div
              key={guide.id}
              className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {guide.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {guide.desc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => downloadParentGuidePdf(guide.id, settings)}
                className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>{language === 'ur' ? 'PDF ڈاؤن لوڈ کریں' : 'Download PDF Guide'}</span>
              </button>
            </div>
          ))}
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          {language === 'ur'
            ? `نوٹ: یہ پی ڈی ایف گائیڈز صرف تعلیمی آگاہی کے لیے ہیں اور ${settings.doctorName} کے ذاتی معائنے یا ہسپتال کی ایمرجنسی کا نعم البدل نہیں ہیں۔`
            : `Medical Disclaimer: All downloadable guides are educational handouts only and never replace an in-person clinical evaluation by ${settings.doctorName} or emergency hospital care.`}
        </p>
      </section>
    </div>
  );
};

export const KidsZonePage: React.FC = () => {
  const { language } = useClinic();
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});

  const quiz = [
    {
      q: language === 'ur' ? 'کھانے سے پہلے ہاتھ کتنی دیر دھونے چاہئیں؟' : 'How long should we wash hands with soap before meals?',
      options: ['2 seconds', '20 seconds (like singing a short song)', 'No soap needed'],
      correct: 1,
    },
    {
      q: language === 'ur' ? 'روزانہ طاقت اور نشوونما کے لیے بہترین مشروب کیا ہے؟' : 'Which drink helps your body stay hydrated and strong every day?',
      options: ['Clean water & milk', 'Fizzy soda all day', 'Strong coffee'],
      correct: 0,
    },
    {
      q: language === 'ur' ? 'اسکول جانے والے بچوں کو رات کو کتنی نیند چاہیے؟' : 'Why do growing kids need 9–11 hours of sleep at night?',
      options: ['Helps brain & body grow strong', 'Only adults need sleep', 'Sleep makes you tired'],
      correct: 0,
    },
  ];

  const score = quiz.reduce(
    (acc, item, idx) => (selectedAnswers[idx] === item.correct ? acc + 1 : acc),
    0,
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-4">
          <p className="text-sm font-medium text-teal-700 dark:text-teal-300">
            {language === 'ur' ? 'بچوں کے لیے محفوظ تعلیمی کونا' : 'Safe Educational Kids Zone'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
            {language === 'ur' ? 'صحت مند عادات سیکھیں!' : 'Healthy Habits Adventure'}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Fun, ad-free learning cards and a healthy-habits quiz for children—with zero personal data collection and no external chat links.
          </p>
        </div>
        <div className="lg:col-span-6 rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800">
          <img
            src={CLINIC_IMAGES.kidsZone}
            alt="Children healthy habits illustration: washing hands, eating fruits, sleeping well, active play"
            referrerPolicy="no-referrer"
            className="w-full h-72 object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { title: '1. Wash Hands', color: 'bg-[#A8DADC]/30 dark:bg-slate-900', text: 'Scrub palms, backs of hands, and between fingers with soap for 20 seconds before eating and after play.' },
          { title: '2. Colorful Foods', color: 'bg-[#B8E6C1]/30 dark:bg-slate-900', text: 'Eat fresh apples, bananas, carrots, lentils, and yogurt to give your muscles and eyes energy.' },
          { title: '3. Restful Sleep', color: 'bg-[#FFE5A0]/35 dark:bg-slate-900', text: 'Turn off screens 1 hour before bedtime so your brain can rest and grow.' },
          { title: '4. Active Play', color: 'bg-[#FFB4A2]/30 dark:bg-slate-900', text: 'Run, jump rope, or play outdoors every day for strong bones and happy moods.' },
        ].map((card) => (
          <div key={card.title} className={`p-5 rounded-2xl border border-slate-200 dark:border-slate-800 ${card.color} space-y-2`}>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">{card.title}</h2>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{card.text}</p>
          </div>
        ))}
      </div>

      <div className="p-5 sm:p-7 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Healthy Habits Mini-Quiz
          </h2>
          <span className="font-mono text-sm font-bold text-teal-700 dark:text-teal-300 tabular-nums">
            Score: {score} / {quiz.length}
          </span>
        </div>
        <div className="space-y-4">
          {quiz.map((item, idx) => (
            <div key={item.q} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <p className="font-semibold text-sm text-slate-900 dark:text-white">{idx + 1}. {item.q}</p>
              <div className="flex flex-wrap gap-2">
                {item.options.map((opt, oIdx) => {
                  const chosen = selectedAnswers[idx] === oIdx;
                  const isCorrect = oIdx === item.correct;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSelectedAnswers((prev) => ({ ...prev, [idx]: oIdx }))}
                      className={`px-3.5 py-2 rounded-xl text-xs font-medium border ${
                        chosen
                          ? isCorrect
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-rose-700 text-white border-rose-700'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
