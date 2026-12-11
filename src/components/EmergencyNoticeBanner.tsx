import React from 'react';
import { AlertTriangle, Phone } from 'lucide-react';
import { useClinic } from '../context/ClinicContext.tsx';
import { buildClinicPhoneHref } from '../lib/reminderHelpers.ts';

interface EmergencyNoticeBannerProps {
  compact?: boolean;
}

export const EmergencyNoticeBanner: React.FC<EmergencyNoticeBannerProps> = ({ compact = false }) => {
  const { language, settings } = useClinic();
  const phoneHref = buildClinicPhoneHref(settings.phone);

  return (
    <div
      role="alert"
      className={`rounded-2xl border border-rose-300 dark:border-rose-800/80 bg-rose-50/90 dark:bg-rose-950/45 text-rose-950 dark:text-rose-100 ${
        compact ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="space-y-1 text-xs sm:text-sm leading-relaxed">
            <p className="font-display font-bold text-rose-900 dark:text-rose-200">
              {language === 'ur'
                ? 'ہنگامی طبی انتباہ — آن لائن بکنگ کا انتظار نہ کریں'
                : 'Medical Emergency Notice — Do Not Wait for Online Booking'}
            </p>
            <p className="text-rose-900/90 dark:text-rose-200/90">
              {language === 'ur'
                ? 'اگر بچے کو سانس لینے میں شدید تکلیف، جھٹکے/دورے، بے ہوشی، ہونٹ نیلے پڑنا، تیز بخار کے ساتھ غنودگی، یا شدید چوٹ ہو تو فوراً ٹراما سینٹر ایمرجنسی (کلینک کے بالکل سامنے) یا قریبی ہسپتال ایمرجنسی تشریف لے جائیں۔'
                : 'If your child has breathing difficulty, seizures/fits, unconsciousness, blue lips, extreme drowsiness, or severe injury, go straight to Trauma Center Emergency (opposite the clinic) or the nearest hospital ER immediately.'}
            </p>
          </div>
        </div>
        {phoneHref && (
          <a
            href={phoneHref}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold shrink-0 whitespace-nowrap"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>{language === 'ur' ? `کلینک کال: ${settings.phone}` : `Clinic Desk: ${settings.phone}`}</span>
          </a>
        )}
      </div>
    </div>
  );
};
