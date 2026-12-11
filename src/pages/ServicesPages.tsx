import React from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, AlertCircle, Calendar } from 'lucide-react';
import { useClinic } from '../context/ClinicContext.tsx';
import { CLINIC_IMAGES } from '../data/clinicDefaults.ts';

export const ServicesOverviewPage: React.FC = () => {
  const { services, language, navigate } = useClinic();
  const visible = services.filter((s) => s.published);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="max-w-3xl space-y-3">
        <p className="text-sm font-medium text-teal-700 dark:text-teal-300">
          {language === 'ur' ? 'کلینک کی طبی خدمات' : 'Pediatric Medical Services'}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white text-balance">
          {language === 'ur'
            ? 'بچوں کی مکمل صحت کے لیے 10 خصوصی شعبے'
            : 'Ten dedicated pediatric care pathways'}
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300">
          {language === 'ur'
            ? 'ہر سروس کلینک کے ایڈمن پینل سے شائع یا تبدیل کی جا سکتی ہے۔ کسی بھی خدمت کی تفصیل دیکھنے کے لیے کلک کریں۔'
            : 'Select any service below to view what is included, when parents should consult, and related guidance.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {visible.map((svc) => (
          <div
            key={svc.id}
            className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between space-y-4"
          >
            <div>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {String(svc.order).padStart(2, '0')}
              </span>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-1">
                {language === 'ur' ? svc.titleUr : svc.title}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                {language === 'ur' ? svc.summaryUr : svc.summary}
              </p>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => navigate('service-detail', svc.slug)}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 dark:text-teal-300 hover:underline"
              >
                {language === 'ur' ? 'تفصیل دیکھیں' : 'View details'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('book')}
                className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
              >
                {language === 'ur' ? 'بک کریں' : 'Book visit'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ServiceDetailPage: React.FC = () => {
  const { services, selectedServiceSlug, faqs, blogPosts, language, navigate } = useClinic();
  const service =
    services.find((s) => s.slug === selectedServiceSlug) ?? services[0];

  if (!service) return null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <button
        type="button"
        onClick={() => navigate('services')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-teal-700"
      >
        <ArrowLeft className="w-4 h-4" />
        {language === 'ur' ? 'تمام خدمات پر واپس جائیں' : 'Back to all services'}
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 space-y-4">
          <p className="text-xs font-mono text-teal-700 dark:text-teal-300">
            {String(service.order).padStart(2, '0')} · {language === 'ur' ? 'اطفال خدمت' : 'Pediatric Service'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white text-balance">
            {language === 'ur' ? service.titleUr : service.title}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {language === 'ur' ? service.descriptionUr : service.description}
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => navigate('book')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm"
            >
              <Calendar className="w-4 h-4" />
              {language === 'ur' ? 'اس خدمت کے لیے اپائنٹمنٹ بک کریں' : 'Book Appointment for This Service'}
            </button>
          </div>
        </div>
        <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[240px]">
          <img
            src={CLINIC_IMAGES.checkupRoom}
            alt={service.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {language === 'ur' ? 'معائنے میں کیا شامل ہے' : 'What This Service Includes'}
          </h2>
          <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
            {service.includes.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#FFE5A0]/20 dark:bg-slate-900 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {language === 'ur' ? 'ڈاکٹر سے کب مشورہ کریں' : 'When Parents Should Seek Consultation'}
          </h2>
          <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
            {service.whenToSeek.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-200 dark:border-slate-800">
        <div className="space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {language === 'ur' ? 'متعلقہ سوالات' : 'Related FAQs'}
          </h3>
          {faqs.slice(0, 3).map((f) => (
            <div key={f.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {language === 'ur' && f.questionUr ? f.questionUr : f.question}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                {language === 'ur' && f.answerUr ? f.answerUr : f.answer}
              </p>
            </div>
          ))}
        </div>
        <div className="space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {language === 'ur' ? 'متعلقہ مضامین' : 'Related Health Reading'}
          </h3>
          {blogPosts.slice(0, 2).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => navigate('blog')}
              className="w-full text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-600"
            >
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {language === 'ur' && p.titleUr ? p.titleUr : p.title}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{p.excerpt}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
