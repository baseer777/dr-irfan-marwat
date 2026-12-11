import React from 'react';
import { MapPin, Phone, Clock, ShieldCheck } from 'lucide-react';
import { useClinic } from '../context/ClinicContext.tsx';
import { UI_COPY } from '../data/translations.ts';

export const Footer: React.FC = () => {
  const {
    navigate,
    language,
    toggleLanguage,
    theme,
    toggleTheme,
    settings,
    services,
    staffRole,
    user,
    signIn,
  } = useClinic();
  const copy = UI_COPY[language];

  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        <div className="space-y-4">
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {settings.doctorName}
          </h3>
          <p className="text-sm leading-relaxed">
            {language === 'ur' ? settings.specialtyUr : settings.specialty}
          </p>
          <p className="text-sm leading-relaxed">
            {language === 'ur' ? settings.bioUr : settings.bio}
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={toggleLanguage}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {language === 'en' ? 'اردو ورژن' : 'English'}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'light' ? copy.darkMode : copy.lightMode}
            </button>
          </div>
        </div>

        <div>
          <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-4">
            {language === 'ur' ? 'کلینک کے صفحات' : 'Clinic Directory'}
          </h4>
          <ul className="space-y-2.5 text-sm">
            <li><button type="button" onClick={() => navigate('about')} className="hover:text-teal-700 dark:hover:text-teal-300">{copy.navAbout}</button></li>
            <li><button type="button" onClick={() => navigate('book')} className="hover:text-teal-700 dark:hover:text-teal-300">{copy.ctaBook}</button></li>
            <li><button type="button" onClick={() => navigate('fees')} className="hover:text-teal-700 dark:hover:text-teal-300">{copy.navFees}</button></li>
            <li><button type="button" onClick={() => navigate('tools')} className="hover:text-teal-700 dark:hover:text-teal-300">{copy.navTools}</button></li>
            <li><button type="button" onClick={() => navigate('kids')} className="hover:text-teal-700 dark:hover:text-teal-300">{copy.navKids}</button></li>
            <li><button type="button" onClick={() => navigate('blog')} className="hover:text-teal-700 dark:hover:text-teal-300">{copy.navBlog}</button></li>
            <li><button type="button" onClick={() => navigate('faq')} className="hover:text-teal-700 dark:hover:text-teal-300">{copy.navFaq}</button></li>
            <li><button type="button" onClick={() => navigate('portal')} className="hover:text-teal-700 dark:hover:text-teal-300">{copy.navPortal}</button></li>
          </ul>
        </div>

        <div>
          <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-4">
            {copy.navServices}
          </h4>
          <ul className="space-y-2.5 text-sm">
            {services.slice(0, 6).map((svc) => (
              <li key={svc.id}>
                <button
                  type="button"
                  onClick={() => navigate('service-detail', svc.slug)}
                  className="hover:text-teal-700 dark:hover:text-teal-300 text-left"
                >
                  {language === 'ur' ? svc.titleUr : svc.title}
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => navigate('services')}
                className="font-medium text-teal-700 dark:text-teal-300 hover:underline"
              >
                {language === 'ur' ? 'تمام 10 خدمات دیکھیں' : 'View all 10 pediatric services'}
              </button>
            </li>
          </ul>
        </div>

        <div className="space-y-3 text-sm">
          <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-4">
            {copy.navContact}
          </h4>
          <div className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-teal-700 dark:text-teal-400" />
            <span>{settings.exactAddress}</span>
          </div>
          <div className="flex items-start gap-2.5">
            <Phone className="w-4 h-4 mt-0.5 shrink-0 text-teal-700 dark:text-teal-400" />
            <div className="space-y-0.5 text-xs sm:text-sm">
              <p className="tabular-nums">
                {language === 'ur' ? 'اپائنٹمنٹ' : 'Appointment'}: {settings.phone}
              </p>
              <p className="tabular-nums">
                {language === 'ur' ? 'آفیشل واٹس ایپ' : 'WhatsApp'}: {settings.whatsapp}
              </p>
              <p className="break-all text-xs opacity-90">{settings.email}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Clock className="w-4 h-4 mt-0.5 shrink-0 text-teal-700 dark:text-teal-400" />
            <span>{settings.availabilityNote}</span>
          </div>
          <div className="pt-3 flex flex-wrap gap-3 text-xs">
            <button type="button" onClick={() => navigate('legal')} className="hover:underline">
              {language === 'ur' ? 'پرائیویسی اور شرائط' : 'Privacy, Terms & Disclaimer'}
            </button>
            {staffRole ? (
              <button
                type="button"
                onClick={() => navigate('admin')}
                className="inline-flex items-center gap-1 font-medium text-teal-700 dark:text-teal-300 hover:underline"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {copy.navAdmin}
              </button>
            ) : !user ? (
              <button type="button" onClick={signIn} className="hover:underline">
                {language === 'ur' ? 'اسٹاف لاگ ان' : 'Staff / Parent Sign In'}
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="border-t border-slate-200 dark:border-slate-800 pt-5 pb-32 md:pb-6 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 text-center sm:text-left">
          <p>© {new Date().getFullYear()} {settings.doctorName}. {copy.footerRights}</p>
          <p>{settings.location} · {settings.landmark}</p>
        </div>
      </div>
    </footer>
  );
};
