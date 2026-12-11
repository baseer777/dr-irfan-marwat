import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useClinic } from '../context/ClinicContext.tsx';

const CONSENT_KEY = 'clinic_cookie_consent_v1';

export const CookieConsentBanner: React.FC = () => {
  const { language, navigate } = useClinic();
  const [choice, setChoice] = useState<string | null>(() => {
    try {
      return localStorage.getItem(CONSENT_KEY);
    } catch {
      return 'essential';
    }
  });

  if (choice) return null;

  const saveChoice = (value: 'accepted' | 'essential') => {
    try {
      localStorage.setItem(CONSENT_KEY, value);
    } catch {
      // Ignore storage failures in private browsers
    }
    setChoice(value);
  };

  return (
    <div
      role="region"
      aria-label={language === 'ur' ? 'کوکیز اور پرائیویسی کی اجازت' : 'Cookie and privacy notice'}
      className="fixed bottom-20 md:bottom-5 left-4 right-4 md:right-auto md:max-w-md z-40 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-xl p-4 space-y-3"
    >
      <div className="flex items-start gap-2.5">
        <ShieldCheck className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
          <p className="font-display font-bold text-slate-900 dark:text-white">
            {language === 'ur' ? 'پرائیویسی اور کوکیز کی اطلاع' : 'Privacy & Essential Storage Notice'}
          </p>
          <p>
            {language === 'ur'
              ? 'یہ ویب سائٹ صرف ضروری سیٹنگز (زبان، ڈارک موڈ، اور محفوظ لاگ اِن) کے لیے براؤزر اسٹوریج استعمال کرتی ہے۔ آپ کی اجازت کے بغیر کوئی اشتہاری ٹریکنگ نہیں کی جاتی۔'
              : 'We use essential browser storage for your language, dark mode, and secure login. No optional analytics run without your consent.'}{' '}
            <button
              type="button"
              onClick={() => navigate('legal')}
              className="underline font-semibold text-teal-800 dark:text-teal-300"
            >
              {language === 'ur' ? 'پرائیویسی پالیسی' : 'Privacy Policy'}
            </button>
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => saveChoice('accepted')}
          className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
        >
          {language === 'ur' ? 'قبول کریں' : 'Accept All'}
        </button>
        <button
          type="button"
          onClick={() => saveChoice('essential')}
          className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold"
        >
          {language === 'ur' ? 'صرف ضروری' : 'Essential Only'}
        </button>
      </div>
    </div>
  );
};
