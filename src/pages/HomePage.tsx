import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Calendar,
  Phone,
  MessageSquare,
  MapPin,
  Clock,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Baby,
  HeartHandshake,
  FileText,
  ChevronDown,
  ChevronUp,
  Star,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext.tsx';
import { UI_COPY } from '../data/translations.ts';
import { CLINIC_EXACT_LOCATION, CLINIC_FACILITIES_HIGHLIGHTS, CLINIC_IMAGES } from '../data/clinicDefaults.ts';
import { buildClinicPhoneHref, buildClinicWhatsappHref } from '../lib/reminderHelpers.ts';
import { EmergencyNoticeBanner } from '../components/EmergencyNoticeBanner.tsx';

export const HomePage: React.FC = () => {
  const {
    navigate,
    language,
    toggleLanguage,
    theme,
    toggleTheme,
    settings,
    availability,
    services,
    blogPosts,
    faqs,
    testimonials,
    staffRole,
  } = useClinic();
  const copy = UI_COPY[language];
  const [openFaq, setOpenFaq] = useState<string | null>(faqs[0]?.id ?? null);

  const publishedServices = services.filter((s) => s.published);
  const directPhoneHref = buildClinicPhoneHref(settings.phone);
  const directWaHref = buildClinicWhatsappHref(settings.whatsapp, settings.doctorName);

  const availabilityBadgeStyles =
    availability.status === 'open'
      ? 'bg-[#B8E6C1]/45 text-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800'
      : availability.status === 'on_leave'
        ? 'bg-[#FFE5A0]/55 text-amber-950 dark:bg-amber-950/60 dark:text-amber-200 border-amber-300 dark:border-amber-800'
        : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700';

  const serviceAccentBgs = [
    'bg-[#A8DADC]/22 dark:bg-slate-900',
    'bg-[#B8E6C1]/22 dark:bg-slate-900',
    'bg-[#FFE5A0]/25 dark:bg-slate-900',
    'bg-[#FFB4A2]/22 dark:bg-slate-900',
  ];

  return (
    <div className="space-y-14 sm:space-y-20 pb-16 sm:pb-20">
      {/* Workspace / Language / Availability Strip below Top Bar */}
      <section className="border-b border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4 text-xs sm:text-sm">
          <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border ${availabilityBadgeStyles}`}>
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span className="font-semibold">
              {language === 'ur' ? availability.labelUr : availability.labelEn}
            </span>
            <span className="hidden md:inline text-slate-600 dark:text-slate-300">
              · {language === 'ur' ? availability.detailUr : availability.detailEn}
            </span>
            <span className="tabular-nums font-mono text-[11px] opacity-80">
              ({availability.karachiTimeFormatted})
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLanguage}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium whitespace-nowrap"
            >
              {language === 'en' ? 'اردو (RTL)' : 'English (LTR)'}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium whitespace-nowrap"
            >
              {theme === 'light' ? copy.darkMode : copy.lightMode}
            </button>
            {staffRole && (
              <button
                type="button"
                onClick={() => navigate('admin')}
                className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-700 text-white font-medium whitespace-nowrap"
              >
                {copy.navAdmin}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-2">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-7 flex flex-col justify-between py-2 space-y-6"
          >
            <div className="space-y-5">
              <p className="text-sm font-medium text-teal-800 dark:text-teal-300">
                {copy.heroBadge} · {settings.landmark}
              </p>

              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.12] text-balance">
                {copy.heroTitle}
              </h1>

              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                {copy.heroSubtitle}
              </p>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => navigate('book')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm sm:text-base transition-colors whitespace-nowrap"
                >
                  <Calendar className="w-4 h-4 shrink-0" />
                  {copy.ctaBook}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('portal')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-sm transition-colors whitespace-nowrap"
                >
                  {copy.ctaPortal}
                </button>
                <div className="grid grid-cols-2 sm:flex items-center gap-2.5 sm:gap-2">
                  {directWaHref ? (
                    <a
                      href={directWaHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 px-3.5 py-3 rounded-xl border border-slate-200 sm:border-transparent dark:border-slate-800 sm:dark:border-transparent text-slate-700 dark:text-slate-200 hover:bg-[#B8E6C1]/35 dark:hover:bg-slate-800 font-medium text-sm transition-colors whitespace-nowrap"
                    >
                      <MessageSquare className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                      {copy.ctaWhatsapp}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigate('contact')}
                      className="inline-flex items-center justify-center gap-2 px-3.5 py-3 rounded-xl border border-slate-200 sm:border-transparent dark:border-slate-800 sm:dark:border-transparent text-slate-700 dark:text-slate-200 hover:bg-[#B8E6C1]/35 dark:hover:bg-slate-800 font-medium text-sm transition-colors whitespace-nowrap"
                    >
                      <MessageSquare className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                      {copy.ctaWhatsapp}
                    </button>
                  )}
                  {directPhoneHref ? (
                    <a
                      href={directPhoneHref}
                      className="inline-flex items-center justify-center gap-2 px-3.5 py-3 rounded-xl border border-slate-200 sm:border-transparent dark:border-slate-800 sm:dark:border-transparent text-slate-700 dark:text-slate-200 hover:bg-[#A8DADC]/35 dark:hover:bg-slate-800 font-medium text-sm transition-colors whitespace-nowrap"
                    >
                      <Phone className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                      {copy.ctaCall}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigate('contact')}
                      className="inline-flex items-center justify-center gap-2 px-3.5 py-3 rounded-xl border border-slate-200 sm:border-transparent dark:border-slate-800 sm:dark:border-transparent text-slate-700 dark:text-slate-200 hover:bg-[#A8DADC]/35 dark:hover:bg-slate-800 font-medium text-sm transition-colors whitespace-nowrap"
                    >
                      <Phone className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                      {copy.ctaCall}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>

          {/* Dominant Visual Asset — Real Doctor Portrait */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4 }}
            className="lg:col-span-5 relative rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#A8DADC]/25 h-[360px] sm:h-[420px] lg:h-auto lg:min-h-[430px]"
          >
            <img
              src={CLINIC_IMAGES.doctorPortrait}
              alt={`${settings.doctorName} — Children Specialist at ${settings.location}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
            <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent text-white">
              <p className="text-xs font-medium text-[#A8DADC]">
                {settings.location} · {settings.landmark}
              </p>
              <p className="font-display text-base font-semibold mt-0.5">
                {settings.doctorName} — {language === 'ur' ? settings.specialtyUr : settings.specialty}
              </p>
            </div>
          </motion.div>
        </div>

        {/* Full-Width 4-Column Clinic Snapshot Strip below Hero */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {language === 'ur' ? 'کلینک کا پتہ' : 'Clinic Address'}
            </p>
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-white mt-1">
              {settings.exactAddress}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{settings.landmark}</p>
          </div>
          <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {language === 'ur' ? 'ڈاکٹر کی اہلیت اور تجربہ' : 'Qualifications & Experience'}
            </p>
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-white mt-1">
              {settings.qualifications}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">{settings.experience}</p>
          </div>
          <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {language === 'ur' ? 'فیس اور فالو اپ' : 'Fee & Free Follow-up'}
            </p>
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
              {settings.consultationFeeLabel}
            </p>
            <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1 font-medium">
              {language === 'ur' ? '7 دن کے اندر فالو اپ مفت · کلینک پر نقد' : `${settings.followUpFeeLabel} · Clinic Cash`}
            </p>
          </div>
          <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {language === 'ur' ? 'روزانہ اوقاتِ کار' : 'Daily Clinic Hours'}
            </p>
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-white mt-1">
              {settings.onlineFeeLabel}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
              {settings.availabilityNote}
            </p>
          </div>
        </div>

        <div className="mt-6">
          <EmergencyNoticeBanner compact />
        </div>
      </section>

      {/* Attached Facilities & Clinic Policies Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-300">
                {language === 'ur' ? 'کلینک کی سہولیات اور اصول' : 'On-Site Facilities & Clinic Guidelines'}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {language === 'ur'
                  ? 'ملحقہ میڈیکل اسٹور، لیب، ایکس رے اور الٹراساؤنڈ ایک ہی جگہ'
                  : 'Complete diagnostic & pharmacy support attached to the clinic'}
              </h2>
            </div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {language === 'ur' ? `اپائنٹمنٹ نمبر: ${settings.phone}` : `Appointment #: ${settings.phone}`}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {CLINIC_FACILITIES_HIGHLIGHTS[language].facilities.map((fac) => (
              <div
                key={fac.title}
                className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-[#A8DADC]/15 dark:bg-slate-950 flex items-start gap-3"
              >
                <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-display text-sm font-bold text-slate-900 dark:text-white">{fac.title}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{fac.detail}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs sm:text-sm">
            <div className="p-4 rounded-2xl bg-[#FFE5A0]/25 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
              <p className="font-display font-bold text-slate-900 dark:text-white">
                {CLINIC_FACILITIES_HIGHLIGHTS[language].attendantPolicyTitle}
              </p>
              <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                {CLINIC_FACILITIES_HIGHLIGHTS[language].attendantPolicyDesc}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#B8E6C1]/25 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
              <p className="font-display font-bold text-slate-900 dark:text-white">
                {CLINIC_FACILITIES_HIGHLIGHTS[language].concessionTitle}
              </p>
              <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                {CLINIC_FACILITIES_HIGHLIGHTS[language].concessionDesc}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
              <p className="font-display font-bold text-slate-900 dark:text-white">
                {CLINIC_FACILITIES_HIGHLIGHTS[language].vaccinationNoteTitle}
              </p>
              <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                {CLINIC_FACILITIES_HIGHLIGHTS[language].vaccinationNoteDesc}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Medical Services Asymmetric Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white text-balance">
              {language === 'ur'
                ? 'ہر عمر کے بچوں کے لیے خصوصی طبی خدمات'
                : 'Specialized pediatric care from newborn to adolescence'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
              {language === 'ur'
                ? 'ایڈمن پینل سے قابلِ ترمیم 10 کلینیکل شعبے'
                : 'Ten dedicated pediatric care pathways editable directly from the Clinic Admin Console.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('services')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-800 dark:text-teal-300 hover:underline whitespace-nowrap"
          >
            {language === 'ur' ? 'تمام 10 خدمات دیکھیں' : 'Explore all 10 services'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {publishedServices.slice(0, 6).map((svc, idx) => (
            <button
              key={svc.id}
              type="button"
              onClick={() => navigate('service-detail', svc.slug)}
              className={`text-left p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 transition-transform hover:-translate-y-0.5 ${
                serviceAccentBgs[idx % serviceAccentBgs.length]
              } ${idx === 0 ? 'lg:col-span-2' : ''}`}
            >
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {String(svc.order).padStart(2, '0')}. {language === 'ur' ? 'اطفال خدمت' : 'Pediatric Care'}
              </p>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-2">
                {language === 'ur' ? svc.titleUr : svc.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                {language === 'ur' ? svc.summaryUr : svc.summary}
              </p>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 dark:text-teal-300 mt-4">
                {language === 'ur' ? 'تفصیل دیکھیں' : 'Read care guide'}
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Doctor Profile & Clinic Lounge Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 relative h-[240px] sm:h-[320px] lg:h-auto lg:min-h-[320px] bg-slate-100 dark:bg-slate-800">
            <img
              src={CLINIC_IMAGES.heroClinic}
              alt="Pediatric clinic reception and family waiting area at Gilani Market, D.I. Khan"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center space-y-5">
            <p className="text-xs font-medium text-teal-800 dark:text-teal-300">
              {language === 'ur' ? 'ڈاکٹر کا تعارف' : 'Meet Your Pediatrician'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              {settings.doctorName}
            </h2>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              {language === 'ur' ? settings.specialtyUr : settings.specialty} · {settings.location}
            </p>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              “{language === 'ur' ? settings.doctorMessageUr : settings.doctorMessage}”
            </p>
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-t border-slate-200 dark:border-slate-800">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block">
                  {language === 'ur' ? 'تعلیمی اسناد' : 'Qualifications'}
                </span>
                <span className="font-medium text-slate-900 dark:text-white">{settings.qualifications}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block">
                  {language === 'ur' ? 'تجربہ' : 'Experience'}
                </span>
                <span className="font-medium text-slate-900 dark:text-white">{settings.experience}</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('about')}
                className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-teal-700 text-white text-sm font-semibold hover:opacity-90"
              >
                {language === 'ur' ? 'مکمل پروفائل دیکھیں' : 'Full Doctor Profile'}
              </button>
              <button
                type="button"
                onClick={() => navigate('book')}
                className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {copy.ctaBook}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Why Choose & 4-Step Appointment Process */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="space-y-6">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white text-balance">
            {copy.whyChooseTitle}
          </h2>
          <div className="space-y-4">
            {[
              {
                icon: Baby,
                title: language === 'ur' ? 'نوزائیدہ سے نوعمری تک نگہداشت' : 'Dedicated newborn-to-adolescent care',
                desc: language === 'ur' ? 'بچوں کے قد، وزن اور ویکسینیشن کا ڈیجیٹل ریکارڈ۔' : 'Complete growth, vaccination, and prescription continuity in one secure Parent Portal.',
              },
              {
                icon: ShieldCheck,
                title: language === 'ur' ? 'شفاف فیس اور مستحق مریضوں کے لیے رعایت' : 'PKR 1,000 fee, concession & free 7-day follow-up',
                desc: language === 'ur' ? 'کلینک پر نقد ادائیگی، غریب مریضوں کے لیے رعایت اور 7 دن میں فالو اپ بالکل مفت۔' : 'Simple cash payment at clinic desk with special concession for deserving families and free follow-up within 7 days.',
              },
              {
                icon: HeartHandshake,
                title: language === 'ur' ? 'کم از کم 15–20 منٹ تسلی بخش معائنہ' : 'Unhurried 15–20 minute checkups',
                desc: language === 'ur' ? 'ہر بچے کو مکمل توجہ دی جاتی ہے؛ کمرے میں صرف 1 تیماردار اور ملحقہ لیب/ایکس رے/الٹراساؤنڈ دستیاب۔' : 'Dedicated examination time with only one attendant inside the room and attached pharmacy, lab, X-Ray & ultrasound.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-4 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              >
                <div className="w-10 h-10 rounded-xl bg-[#A8DADC]/35 dark:bg-teal-900/40 flex items-center justify-center shrink-0 text-teal-800 dark:text-teal-300">
                  <item.icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">{item.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white text-balance">
            {copy.howItWorksTitle}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              {
                step: '01',
                title: language === 'ur' ? 'والدین اور بچے کی تفصیل' : 'Enter parent & child info',
                desc: language === 'ur' ? 'بچے کا نام، عمر اور وزٹ کی وجہ درج کریں۔' : 'Choose existing child profile or register a new child in seconds.',
              },
              {
                step: '02',
                title: language === 'ur' ? 'روزانہ 10 تا 4 بجے کا وقت چنیں' : 'Pick a 10 AM – 4 PM slot',
                desc: language === 'ur' ? 'پیر تا اتوار روزانہ دستیاب 20 منٹ کے سلاٹس میں سے وقت منتخب کریں۔' : 'Choose an open daily slot (Mon–Sun) with 15–20 min dedicated checkup.',
              },
              {
                step: '03',
                title: language === 'ur' ? 'کلینک پر نقد فیس ادا کریں' : 'Pay cash at clinic desk',
                desc: language === 'ur' ? '1,000 روپے نقد (مستحق مریضوں کے لیے رعایت · 7 دن میں فالو اپ مفت)۔' : 'PKR 1,000 cash at Hamza Medical Store desk (concession for deserving patients).',
              },
              {
                step: '04',
                title: language === 'ur' ? 'ٹوکن اور ڈاکٹر کی پرچی حاصل کریں' : 'Get queue # & Doctor Parchi',
                desc: language === 'ur' ? 'پیرنٹ پورٹل میں باری، رسید اور ڈاکٹر کی پرچی (PDF) دیکھیں۔' : 'Track your turn live and download receipts & Doctor Parchi PDFs anytime.',
              },
            ].map((s) => (
              <div
                key={s.step}
                className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#FFE5A0]/20 dark:bg-slate-900 flex flex-col justify-between"
              >
                <span className="font-mono text-xs font-bold text-teal-800 dark:text-teal-300 tabular-nums">
                  {s.step}
                </span>
                <div className="mt-4">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">{s.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#B8E6C1]/25 dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {language === 'ur' ? 'بچوں کا تعلیمی زون' : 'Kids Healthy Habits Zone'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                {language === 'ur' ? 'ہاتھ دھونے، غذا اور نیند کے آسان کوئز' : 'Interactive handwashing, healthy food, and sleep quizzes for kids.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('kids')}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 text-center"
            >
              {copy.navKids}
            </button>
          </div>
        </div>
      </section>

      {/* Fee Preview & Verified Testimonials */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 p-5 sm:p-7 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {copy.feesPreviewTitle}
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            {[
              { label: language === 'ur' ? 'نئی مشاورت' : 'New Consultation', value: settings.consultationFeeLabel },
              { label: language === 'ur' ? 'فالو اپ وزٹ' : 'Follow-up Consultation', value: settings.followUpFeeLabel },
              { label: language === 'ur' ? 'نوزائیدہ چیک اپ' : 'Newborn Checkup', value: settings.newbornFeeLabel },
              { label: language === 'ur' ? 'ویکسینیشن وزٹ' : 'Vaccination Visit', value: settings.vaccinationFeeLabel },
            ].map((row) => (
              <div key={row.label} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
                <span className="text-slate-600 dark:text-slate-300">{row.label}</span>
                <span className="font-medium text-slate-900 dark:text-white sm:text-right tabular-nums">
                  {row.value}
                </span>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => navigate('fees')}
            className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {language === 'ur' ? 'ادائیگی کے طریقے اور انشورنس دیکھیں' : 'View Payment Methods & Insurance'}
          </button>
        </div>

        <div className="lg:col-span-7 p-5 sm:p-7 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {copy.testimonialsTitle}
            </h2>
            <button
              type="button"
              onClick={() => navigate('contact')}
              className="text-xs font-semibold text-teal-700 dark:text-teal-300 hover:underline"
            >
              {language === 'ur' ? 'رائے جمع کرائیں' : 'Share parent review'}
            </button>
          </div>
          {testimonials.length === 0 ? (
            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                {language === 'ur'
                  ? 'ابھی تک کوئی شائع شدہ رائے موجود نہیں — ہم جعلی آراء شائع نہیں کرتے۔'
                  : 'No published parent reviews yet — we never fabricate patient reviews.'}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {language === 'ur'
                  ? 'کلینک وزٹ کے بعد والدین اپنی رائے بھیج سکتے ہیں، جو ایڈمن کی منظوری اور اجازت کے بعد یہاں ظاہر ہوگی۔'
                  : 'Verified parents can submit feedback with consent; reviews appear here only after Clinic Admin approval.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {testimonials.slice(0, 4).map((t) => (
                <div
                  key={t.id}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 space-y-2"
                >
                  <div className="flex items-center gap-1 text-amber-500">
                    {Array.from({ length: t.rating }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">“{t.comment}”</p>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">{t.parentName}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Latest Health Articles & FAQs */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {copy.blogPreviewTitle}
            </h2>
            <button
              type="button"
              onClick={() => navigate('blog')}
              className="text-sm font-semibold text-teal-700 dark:text-teal-300 hover:underline"
            >
              {language === 'ur' ? 'تمام مضامین' : 'All articles'}
            </button>
          </div>
          <div className="space-y-4">
            {blogPosts.slice(0, 3).map((post) => (
              <button
                key={post.id}
                type="button"
                onClick={() => navigate('blog')}
                className="w-full text-left p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-600/40 transition-colors"
              >
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {post.category} · {post.publishedAt}
                </p>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mt-1">
                  {language === 'ur' && post.titleUr ? post.titleUr : post.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">{post.excerpt}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {copy.faqPreviewTitle}
            </h2>
            <button
              type="button"
              onClick={() => navigate('faq')}
              className="text-sm font-semibold text-teal-700 dark:text-teal-300 hover:underline"
            >
              {language === 'ur' ? 'تمام سوالات' : 'All FAQs'}
            </button>
          </div>
          <div className="space-y-3">
            {faqs.slice(0, 4).map((faq) => {
              const isOpen = openFaq === faq.id;
              return (
                <div
                  key={faq.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : faq.id)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left"
                  >
                    <span className="font-medium text-sm text-slate-900 dark:text-white">
                      {language === 'ur' && faq.questionUr ? faq.questionUr : faq.question}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 shrink-0 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 shrink-0 text-slate-500" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-3">
                      {language === 'ur' && faq.answerUr ? faq.answerUr : faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Location & Contact Banner with Clickable Square Map */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="p-6 sm:p-8 lg:p-10 rounded-3xl border border-slate-200 dark:border-slate-800 bg-[#A8DADC]/20 dark:bg-slate-900 grid grid-cols-1 lg:grid-cols-12 items-center gap-6 sm:gap-8">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              {copy.contactTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 flex items-start gap-2">
              <MapPin className="w-4 h-4 shrink-0 mt-1 text-teal-800 dark:text-teal-300" />
              <span>{settings.exactAddress}</span>
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {language === 'ur'
                ? `اپائنٹمنٹ نمبر: ${settings.phone} · آفیشل واٹس ایپ: ${settings.whatsapp} · ${settings.onlineFeeLabel}`
                : `Appointment #: ${settings.phone} · Official WhatsApp: ${settings.whatsapp} · ${settings.onlineFeeLabel}`}
            </p>
            <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate('book')}
                className="min-h-[44px] w-full sm:w-auto px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm text-center"
              >
                {copy.ctaBook}
              </button>
              <a
                href={CLINIC_EXACT_LOCATION.mapsDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl border border-teal-700/40 bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 font-semibold text-sm text-center"
              >
                <MapPin className="w-4 h-4 shrink-0" />
                {language === 'ur' ? 'گوگل میپس راستہ' : 'Get Directions'}
              </a>
              <button
                type="button"
                onClick={() => navigate('contact')}
                className="min-h-[44px] w-full sm:w-auto px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm text-center"
              >
                {language === 'ur' ? 'رابطہ اور لوکیشن دیکھیں' : 'Contact & Hours'}
              </button>
            </div>
          </div>

          {/* Clickable Square Google Map Box */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <a
              href={
                settings.googleBusinessUrl && /^https?:\/\//i.test(settings.googleBusinessUrl)
                  ? settings.googleBusinessUrl
                  : CLINIC_EXACT_LOCATION.mapsDirectionsUrl
              }
              target="_blank"
              rel="noopener noreferrer"
              aria-label={
                language === 'ur'
                  ? 'گوگل میپس میں کلینک کی عین لوکیشن کھولیں'
                  : 'Click to open exact clinic location in Google Maps'
              }
              className="group relative block w-full max-w-[300px] aspect-square rounded-2xl overflow-hidden border-2 border-teal-700/30 hover:border-teal-700 bg-white dark:bg-slate-950 shadow-md transition-all"
            >
              <iframe
                title={
                  language === 'ur'
                    ? 'کلینک کی عین لوکیشن — گوگل میپس'
                    : 'Exact Clinic Location — Google Maps'
                }
                src={CLINIC_EXACT_LOCATION.mapsEmbedUrl}
                className="w-full h-full border-0 pointer-events-none"
                loading="lazy"
                tabIndex={-1}
                referrerPolicy="no-referrer-when-downgrade"
              />
              <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/10 transition-colors" />
              <span className="absolute bottom-3 inset-x-3 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/95 dark:bg-slate-900/95 text-teal-800 dark:text-teal-300 text-xs font-bold shadow-md border border-slate-200/80 dark:border-slate-700">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {language === 'ur' ? 'گوگل میپس کھولنے کے لیے کلک کریں' : 'Click Map to Open Google Maps'}
                </span>
              </span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
