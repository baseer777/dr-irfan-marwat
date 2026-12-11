import React from 'react';
import { Calendar, MessageCircle, Phone } from 'lucide-react';
import { useClinic } from '../context/ClinicContext.tsx';
import { buildClinicPhoneHref, buildClinicWhatsappHref } from '../lib/reminderHelpers.ts';

export const MobileActionBar: React.FC = () => {
  const { route, navigate, language, settings } = useClinic();

  // Keep Staff/Admin console spacious without patient bottom bar
  if (route === 'admin') return null;

  const phoneHref = buildClinicPhoneHref(settings.phone);
  const waHref = buildClinicWhatsappHref(settings.whatsapp, settings.doctorName);

  return (
    <div
      aria-label={language === 'ur' ? 'فوری رابطہ اور بکنگ' : 'Quick clinic actions'}
      className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md px-3 py-2 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
    >
      <div className="grid grid-cols-3 gap-2 max-w-md mx-auto">
        {phoneHref ? (
          <a
            href={phoneHref}
            className="flex items-center justify-center gap-1.5 min-h-[44px] py-2.5 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-semibold active:scale-[0.98]"
          >
            <Phone className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
            <span className="truncate">{language === 'ur' ? 'کال' : 'Call'}</span>
          </a>
        ) : (
          <button
            type="button"
            onClick={() => navigate('contact')}
            className="flex items-center justify-center gap-1.5 min-h-[44px] py-2.5 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-semibold"
          >
            <Phone className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
            <span className="truncate">{language === 'ur' ? 'رابطہ' : 'Call'}</span>
          </button>
        )}

        {waHref ? (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 min-h-[44px] py-2.5 px-2 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 text-xs font-semibold active:scale-[0.98]"
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <span className="truncate">{language === 'ur' ? 'واٹس ایپ' : 'WhatsApp'}</span>
          </a>
        ) : (
          <button
            type="button"
            onClick={() => navigate('contact')}
            className="flex items-center justify-center gap-1.5 min-h-[44px] py-2.5 px-2 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 text-xs font-semibold"
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <span className="truncate">{language === 'ur' ? 'واٹس ایپ' : 'WhatsApp'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => navigate('book')}
          className="flex items-center justify-center gap-1.5 min-h-[44px] py-2.5 px-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shadow-sm active:scale-[0.98]"
        >
          <Calendar className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{language === 'ur' ? 'بکنگ' : 'Book Visit'}</span>
        </button>
      </div>
    </div>
  );
};
