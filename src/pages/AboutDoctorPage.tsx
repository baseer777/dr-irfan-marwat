import React from 'react';
import { MapPin, Clock, Award, MessageSquare, Calendar, CheckCircle2 } from 'lucide-react';
import { useClinic } from '../context/ClinicContext.tsx';
import { CLINIC_FACILITIES_HIGHLIGHTS, CLINIC_IMAGES } from '../data/clinicDefaults.ts';
import { formatDayScheduleLabel } from '../lib/clinicAvailability.ts';

export const AboutDoctorPage: React.FC = () => {
  const { settings, language, navigate } = useClinic();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-5 rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#A8DADC]/20 dark:bg-slate-900 relative h-[350px] sm:h-[420px] lg:h-auto lg:min-h-[360px]">
          <img
            src={CLINIC_IMAGES.doctorPortrait}
            alt="Dr. Irfan Ullah Marwat — Children Specialist"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-top"
          />
        </div>

        <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
          <div className="space-y-2">
            <p className="text-sm font-medium text-teal-700 dark:text-teal-300">
              {language === 'ur' ? 'ماہر امراض اطفال پروفائل' : 'Pediatrician Profile'}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
              {settings.doctorName}
            </h1>
            <p className="text-lg text-slate-600 dark:text-slate-300">
              {language === 'ur' ? settings.specialtyUr : settings.specialty}
            </p>
          </div>

          <p className="text-base text-slate-700 dark:text-slate-200 leading-relaxed">
            {language === 'ur' ? settings.bioUr : settings.bio}
          </p>

          <div className="p-5 rounded-2xl bg-[#A8DADC]/25 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <p className="text-xs font-semibold text-teal-900 dark:text-teal-300">
              {language === 'ur' ? 'والدین کے نام پیغام' : 'Personal Message to Parents'}
            </p>
            <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
              “{language === 'ur' ? settings.doctorMessageUr : settings.doctorMessage}”
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('book')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold"
            >
              <Calendar className="w-4 h-4" />
              {language === 'ur' ? 'اپائنٹمنٹ بک کریں' : 'Book Consultation'}
            </button>
            <button
              type="button"
              onClick={() => navigate('contact')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold"
            >
              <MessageSquare className="w-4 h-4" />
              {language === 'ur' ? 'کلینک سے رابطہ' : 'Contact Clinic'}
            </button>
          </div>
        </div>
      </div>

      {/* Structured Placeholders & Working Hours */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <Award className="w-5 h-5 text-teal-700 dark:text-teal-400" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {language === 'ur' ? 'تعلیمی اسناد اور تجربہ' : 'Education & Qualifications'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">{settings.qualifications}</p>
          <p className="text-sm text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
            {settings.experience}
          </p>
          {settings.pmdcNumber && (
            <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
              <strong className="text-slate-700 dark:text-slate-200">
                {language === 'ur' ? 'PMDC رجسٹریشن:' : 'PMDC Reg #:'}
              </strong>{' '}
              {settings.pmdcNumber}
            </p>
          )}
        </div>

        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <MapPin className="w-5 h-5 text-teal-700 dark:text-teal-400" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {language === 'ur' ? 'کلینک کا مقام' : 'Clinic Location'}
          </h2>
          <p className="text-sm font-medium text-slate-900 dark:text-white">{settings.location}</p>
          <p className="text-sm text-slate-600 dark:text-slate-300">{settings.landmark}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{settings.exactAddress}</p>
        </div>

        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <Clock className="w-5 h-5 text-teal-700 dark:text-teal-400" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {language === 'ur' ? 'ہفتہ وار اوقات (PKT)' : 'Weekly Hours (Asia/Karachi)'}
          </h2>
          <div className="space-y-2 text-xs">
            {settings.weeklySchedule.map((day) => (
              <div key={day.dayIndex} className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 border-b border-slate-100 dark:border-slate-800/70 pb-1 last:border-b-0 last:pb-0">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {language === 'ur' ? day.dayNameUr : day.dayName}
                </span>
                <span className="tabular-nums text-slate-600 dark:text-slate-400">
                  {formatDayScheduleLabel(day, language)}
                </span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-teal-700 dark:text-teal-300 font-medium pt-1">
            {language === 'ur' ? 'کم از کم 15 تا 20 منٹ معائنہ · صرف ایک تیماردار' : 'Minimum 15–20 min checkup · Only 1 attendant inside room'}
          </p>
        </div>
      </div>

      {/* Attached Facilities & Clinic Visit Policies */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          {language === 'ur' ? 'ملحقہ سہولیات اور کلینک ہدایات' : 'Attached Facilities & Clinic Policies'}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {CLINIC_FACILITIES_HIGHLIGHTS[language].facilities.map((fac) => (
            <div key={fac.title} className="p-4 rounded-xl bg-[#A8DADC]/15 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">{fac.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{fac.detail}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
          <p>
            <strong className="text-slate-900 dark:text-white">{CLINIC_FACILITIES_HIGHLIGHTS[language].attendantPolicyTitle}:</strong>{' '}
            {CLINIC_FACILITIES_HIGHLIGHTS[language].attendantPolicyDesc}
          </p>
          <p>
            <strong className="text-slate-900 dark:text-white">{CLINIC_FACILITIES_HIGHLIGHTS[language].vaccinationNoteTitle}:</strong>{' '}
            {CLINIC_FACILITIES_HIGHLIGHTS[language].vaccinationNoteDesc}
          </p>
        </div>
      </div>

      {/* Clinic Gallery */}
      <div className="space-y-5">
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          {language === 'ur' ? 'کلینک ماحول اور سہولیات' : 'Clinic Environment & Care Spaces'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <img
              src={CLINIC_IMAGES.heroClinic}
              alt="Clinic waiting and reception area"
              referrerPolicy="no-referrer"
              className="w-full h-64 object-cover"
            />
            <div className="p-4 text-sm text-slate-700 dark:text-slate-200 font-medium">
              {language === 'ur' ? 'استقبالیہ اور آرام دہ انتظار گاہ' : 'Reception & Family Waiting Lounge'}
            </div>
          </div>
          <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <img
              src={CLINIC_IMAGES.checkupRoom}
              alt="Pediatric examination station"
              referrerPolicy="no-referrer"
              className="w-full h-64 object-cover"
            />
            <div className="p-4 text-sm text-slate-700 dark:text-slate-200 font-medium">
              {language === 'ur' ? 'بچوں کے معائنے اور قد وزن کا کمرہ' : 'Pediatric Consultation & Growth Checkup Station'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
