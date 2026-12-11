import React, { useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { Mail, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useClinic } from '../context/ClinicContext.tsx';
import { db } from '../lib/firebase.ts';
import { useSpamGuard } from '../lib/antiSpam.ts';

function sanitizeEmailDocId(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .slice(0, 100);
}

export const NewsletterSignupCard: React.FC = () => {
  const { language, settings } = useClinic();
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<'idle' | 'subscribed' | 'unsubscribed'>('idle');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const spam = useSpamGuard(2);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const guard = spam.validateHuman(language);
    if (!guard.ok) {
      setError(guard.error || 'Blocked by spam filter.');
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      setError(language === 'ur' ? 'درست ای میل ایڈریس درج کریں۔' : 'Please enter a valid email address.');
      return;
    }
    if (!consent) {
      setError(
        language === 'ur'
          ? 'جاری رکھنے کے لیے براہِ کرم اجازت کے خانے پر ٹک لگائیں۔'
          : 'Please tick the consent checkbox before subscribing.',
      );
      return;
    }
    setSaving(true);
    try {
      const now = new Date().toISOString();
      await setDoc(doc(db, 'newsletterSubscribers', sanitizeEmailDocId(cleanEmail)), {
        email: cleanEmail,
        consentGiven: true,
        status: 'subscribed',
        preferredLanguage: language,
        createdAt: now,
        updatedAt: now,
      });
      setStatus('subscribed');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : language === 'ur'
            ? 'سبسکرپشن محفوظ نہیں ہو سکی۔'
            : 'Unable to save subscription right now.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUnsubscribe = async () => {
    setError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      setError(
        language === 'ur'
          ? 'ان سبسکرائب کے لیے پہلے اپنا ای میل ایڈریس لکھیں۔'
          : 'Enter your subscribed email address above to unsubscribe.',
      );
      return;
    }
    setSaving(true);
    try {
      const now = new Date().toISOString();
      await setDoc(
        doc(db, 'newsletterSubscribers', sanitizeEmailDocId(cleanEmail)),
        {
          email: cleanEmail,
          consentGiven: false,
          status: 'unsubscribed',
          preferredLanguage: language,
          createdAt: now,
          updatedAt: now,
        },
        { merge: true },
      );
      setStatus('unsubscribed');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : language === 'ur'
            ? 'ان سبسکرائب مکمل نہیں ہو سکا۔'
            : 'Unable to update unsubscribe preference right now.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-[#A8DADC]/20 dark:bg-slate-900 space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
          <Mail className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {language === 'ur'
              ? 'والدین کے لیے چائلڈ ہیلتھ نیوزلیٹر'
              : 'Parent Child Health Newsletter'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            {language === 'ur'
              ? `${settings.doctorName} کلینک کی جانب سے موسمی احتیاط، غذائیت اور EPI ٹیکہ جات کی رہنمائی حاصل کریں۔ کسی بھی وقت ایک کلک پر ان سبسکرائب کریں۔`
              : `Receive seasonal child health tips, nutrition reminders, and EPI updates from ${settings.doctorName} Clinic. Unsubscribe anytime with one click.`}
          </p>
        </div>
      </div>

      {status === 'subscribed' ? (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {language === 'ur'
              ? 'شکریہ! آپ کامیابی سے سبسکرائب ہو گئے ہیں۔'
              : 'Subscribed! You will receive clinic parent health updates.'}
          </span>
          <button
            type="button"
            onClick={() => void handleUnsubscribe()}
            disabled={saving}
            className="underline font-semibold text-xs"
          >
            {language === 'ur' ? 'ان سبسکرائب کریں' : 'Unsubscribe'}
          </button>
        </div>
      ) : status === 'unsubscribed' ? (
        <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
          {language === 'ur'
            ? 'آپ کا ای میل نیوزلیٹر سے ہٹا دیا گیا ہے۔'
            : 'You have been unsubscribed from the clinic newsletter.'}
        </div>
      ) : (
        <form onSubmit={handleSubscribe} className="space-y-3">
          {/* Honeypot field hidden from human visitors */}
          <div className="hidden" aria-hidden="true">
            <label>
              Leave this empty
              <input
                tabIndex={-1}
                autoComplete="off"
                value={spam.honeypot}
                onChange={(e) => spam.setHoneypot(e.target.value)}
              />
            </label>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="email"
              required
              maxLength={120}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={language === 'ur' ? 'اپنا ای میل ایڈریس لکھیں...' : 'Enter your email address...'}
              className="flex-1 min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold whitespace-nowrap"
            >
              {saving
                ? language === 'ur'
                  ? 'محفوظ ہو رہا ہے...'
                  : 'Saving...'
                : language === 'ur'
                  ? 'سبسکرائب کریں'
                  : 'Subscribe'}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <label className="inline-flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                {language === 'ur'
                  ? 'میں کلینک کی جانب سے صحت سے متعلق تعلیمی ای میلز وصول کرنے کی اجازت دیتا/دیتی ہوں۔'
                  : 'I consent to receive educational pediatric health updates and clinic notices.'}
              </span>
            </label>
            <button
              type="button"
              onClick={() => void handleUnsubscribe()}
              disabled={saving}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {language === 'ur' ? 'پہلے سے سبسکرائب؟ ان سبسکرائب کریں' : 'Unsubscribe email'}
            </button>
          </div>
          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        </form>
      )}
    </div>
  );
};
