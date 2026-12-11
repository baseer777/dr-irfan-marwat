import React, { useEffect, useRef, useState } from 'react';
import {
  MessageCircle,
  Send,
  X,
  Calendar,
  AlertTriangle,
  RotateCcw,
  Mail,
} from 'lucide-react';
import { addDoc, collection } from 'firebase/firestore';
import { useClinic } from '../context/ClinicContext.tsx';
import { db } from '../lib/firebase.ts';
import { formatDayScheduleLabel } from '../lib/clinicAvailability.ts';
import { touchContactThrottle, useSpamGuard } from '../lib/antiSpam.ts';

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

const INITIAL_URDU_GREETING =
  'السلام علیکم! خوش آمدید۔ آپ نیچے دیے گئے باکس میں خود اپنا کوئی بھی سوال لکھ کر پوچھ سکتے ہیں—ڈاکٹر، کلینک کا پتہ، فون نمبر، فیس، اوقاتِ کار، پرچی یا بچوں کی صحت سے متعلق کوئی بھی معلومات حاصل کریں۔';

export const AiAssistantWidget: React.FC = () => {
  const { language, settings, availability, services, faqs, navigate, user, signIn } = useClinic();
  const [open, setOpen] = useState(false);
  const [widgetMode, setWidgetMode] = useState<'chat' | 'direct'>('chat');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [backendOffline, setBackendOffline] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'model',
      text: INITIAL_URDU_GREETING,
    },
  ]);

  // Direct message to clinic reception state
  const [dmName, setDmName] = useState(user?.displayName || '');
  const [dmPhone, setDmPhone] = useState('');
  const [dmText, setDmText] = useState('');
  const [dmSending, setDmSending] = useState(false);
  const [dmSent, setDmSent] = useState(false);
  const [dmError, setDmError] = useState<string | null>(null);
  const dmSpam = useSpamGuard(2);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (user?.displayName && !dmName) {
      setDmName(user.displayName);
    }
  }, [user, dmName]);

  useEffect(() => {
    if (open && widgetMode === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, open, widgetMode]);

  useEffect(() => {
    if (open && widgetMode === 'chat') {
      setTimeout(() => inputRef.current?.focus(), 100);
      void (async () => {
        try {
          const res = await fetch('/api/health');
          const ct = res.headers.get('content-type') || '';
          if (!res.ok || !ct.includes('application/json')) {
            setBackendOffline(true);
          } else {
            setBackendOffline(false);
          }
        } catch {
          setBackendOffline(true);
        }
      })();
    }
  }, [open, widgetMode]);

  const sendMessage = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || loading) return;
    setErrorMsg(null);
    const nextHistory: ChatMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextHistory);
    if (!textToSend) setInput('');
    setLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          language,
          history: messages.slice(-8),
          clinicContext: {
            doctorName: settings.doctorName,
            specialty: settings.specialty,
            specialtyUr: settings.specialtyUr,
            qualifications: settings.qualifications,
            experience: settings.experience,
            bio: settings.bio,
            doctorMessage: settings.doctorMessage,
            location: settings.location,
            landmark: settings.landmark,
            exactAddress: settings.exactAddress,
            mapCoordinatesNote: settings.mapCoordinatesNote,
            phone: settings.phone,
            whatsapp: settings.whatsapp,
            email: settings.email,
            consultationFeeLabel: settings.consultationFeeLabel,
            followUpFeeLabel: settings.followUpFeeLabel,
            newbornFeeLabel: settings.newbornFeeLabel,
            vaccinationFeeLabel: settings.vaccinationFeeLabel,
            onlineFeeLabel: settings.onlineFeeLabel,
            emergencyFeeLabel: settings.emergencyFeeLabel,
            followUpValidityDays: settings.followUpValidityDays,
            consultationFeeAmount: settings.consultationFeeAmount,
            insuranceStatusNote: settings.insuranceStatusNote,
            availabilityLabel: `${availability.labelEn} (${availability.detailEn})`,
            availabilityNote: settings.availabilityNote,
            scheduleSummary: settings.weeklySchedule
              .map((d) => `${d.dayName}: ${formatDayScheduleLabel(d, 'en')}`)
              .join('; '),
            paymentMethodsSummary: settings.paymentMethods
              .filter((p) => p.enabled)
              .map(
                (p) =>
                  `${p.label} (Title: ${p.accountTitle}, Account: ${p.accountNumber}${p.iban ? `, IBAN: ${p.iban}` : ''}) — ${p.instructions}`,
              )
              .join(' | '),
            servicesSummary: services
              .filter((s) => s.published)
              .map((s) => `${s.title} (${s.titleUr}): ${s.summary}`)
              .join(' | '),
            faqSummary: faqs
              .slice(0, 8)
              .map((f) => `Q: ${f.question} A: ${f.answer}`)
              .join(' | '),
          },
        }),
      });
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setBackendOffline(true);
        setErrorMsg(
          language === 'ur'
            ? `AI اسسٹنٹ فی الحال عارضی طور پر دستیاب نہیں ہے۔ براہِ کرم کلینک سے رابطہ کریں (${settings.phone} / واٹس ایپ ${settings.whatsapp}) یا اوپر "کلینک کو پیغام بھیجیں" ٹیب استعمال کریں۔`
            : `Assistant is temporarily unavailable on this static host. Please contact the clinic (${settings.phone} / WhatsApp ${settings.whatsapp}) or use the "Message Clinic Desk" tab above.`,
        );
        return;
      }
      const data = await response.json();
      if (!response.ok) {
        setErrorMsg(
          data.error ||
            (language === 'ur'
              ? `اسسٹنٹ فی الحال دستیاب نہیں، براہِ کرم کلینک سے رابطہ کریں (${settings.phone})۔`
              : `Assistant is temporarily unavailable, please contact the clinic (${settings.phone}).`),
        );
      } else {
        setMessages((prev) => [...prev, { role: 'model', text: data.reply }]);
      }
    } catch {
      setBackendOffline(true);
      setErrorMsg(
        language === 'ur'
          ? `AI اسسٹنٹ فی الحال دستیاب نہیں ہے۔ فوری مدد کے لیے ${settings.phone} پر کال کریں یا "کلینک کو پیغام بھیجیں" ٹیب استعمال کریں۔`
          : `Assistant is temporarily unavailable, please contact the clinic (${settings.phone}) or use "Message Clinic Desk".`,
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDirectMessageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !dmName.trim() || !dmPhone.trim() || !dmText.trim()) return;
    const spamCheck = dmSpam.validateHuman(language);
    if (!spamCheck.ok) {
      setDmError(spamCheck.error || 'Please wait a moment before sending.');
      return;
    }
    setDmSending(true);
    setDmError(null);
    try {
      await touchContactThrottle(user.uid);
      await addDoc(collection(db, 'contactMessages'), {
        senderUid: user.uid,
        name: dmName.trim().slice(0, 120),
        phone: dmPhone.trim().slice(0, 40),
        email: user.email || '',
        inquiryType: 'contact',
        message: dmText.trim().slice(0, 1200),
        status: 'new',
        createdAt: new Date().toISOString(),
      });
      setDmSent(true);
      setDmText('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setDmError(
        msg.toLowerCase().includes('permission')
          ? language === 'ur'
            ? 'براہِ کرم اگلا پیغام بھیجنے سے پہلے 60 سیکنڈ انتظار کریں۔'
            : 'Please wait 60 seconds between clinic messages (spam protection).'
          : language === 'ur'
            ? 'پیغام محفوظ نہیں ہو سکا۔ براہِ کرم دوبارہ کوشش کریں۔'
            : msg || 'Could not send message. Please try again.',
      );
    } finally {
      setDmSending(false);
    }
  };

  const quickPrompts =
    language === 'ur'
      ? [
          'ڈاکٹر، فون نمبر اور کلینک کا پتہ؟',
          'فیس اور ادائیگی کے طریقے؟',
          'اوقاتِ کار اور آن لائن بکنگ؟',
          'ڈاکٹر کی پرچی ڈاؤن لوڈ؟',
        ]
      : [
          'Doctor info, phone & address?',
          'Fees & payment methods?',
          'Timings & how to book?',
          'How to download Doctor Parchi?',
        ];

  return (
    <div className="fixed bottom-20 md:bottom-5 right-4 z-50 max-w-[calc(100vw-2rem)]">
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white shadow-lg transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
          <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">
            {language === 'ur' ? 'کلینک اسسٹنٹ' : 'Clinic Assistant'}
          </span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label="Clinic Assistant"
          className="w-[calc(100vw-2rem)] sm:w-[400px] h-[min(560px,85dvh)] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="shrink-0 px-4 py-3 bg-[#A8DADC]/35 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                {language === 'ur' ? 'کلینک معلوماتی اسسٹنٹ' : 'Clinic Information Assistant'}
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                {settings.doctorName} · اردو / Roman Urdu / English
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {widgetMode === 'chat' && messages.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([{ role: 'model', text: INITIAL_URDU_GREETING }]);
                    setErrorMsg(null);
                  }}
                  title={language === 'ur' ? 'نیا سوال شروع کریں' : 'Start new chat'}
                  className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mode Tabs: Free AI Q&A vs Direct Message to Clinic */}
          <div className="shrink-0 px-3 py-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setWidgetMode('chat')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg font-semibold transition-colors ${
                widgetMode === 'chat'
                  ? 'bg-teal-700 text-white'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{language === 'ur' ? 'فوری سوال جواب (AI)' : 'Ask Any Question (AI)'}</span>
            </button>
            <button
              type="button"
              onClick={() => setWidgetMode('direct')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg font-semibold transition-colors ${
                widgetMode === 'direct'
                  ? 'bg-teal-700 text-white'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{language === 'ur' ? 'کلینک کو پیغام بھیجیں' : 'Message Clinic Desk'}</span>
            </button>
          </div>

          {widgetMode === 'chat' ? (
            <>
              <div className="shrink-0 px-3.5 py-1.5 bg-[#FFE5A0]/40 dark:bg-amber-950/40 border-b border-amber-200/70 dark:border-amber-900/50 flex items-start gap-2 text-[11px] text-slate-700 dark:text-amber-200">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-700 dark:text-amber-400" />
                <span>
                  {language === 'ur'
                    ? 'کلینک معلومات و عمومی رہنمائی (تشخیص/دوا تجویز نہیں ہوتی)۔ ایمرجنسی میں فوری اسپتال جائیں۔'
                    : 'Clinic info & general guidance only (no diagnosis/Rx). Visit ER immediately for emergencies.'}
                </span>
              </div>

              {backendOffline && (
                <div className="shrink-0 px-3.5 py-2.5 bg-slate-100 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 space-y-1.5">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {language === 'ur'
                      ? 'AI اسسٹنٹ فی الحال عارضی طور پر دستیاب نہیں ہے'
                      : 'Assistant is temporarily unavailable'}
                  </p>
                  <p className="text-[11px] leading-relaxed">
                    {language === 'ur'
                      ? `براہِ کرم اپائنٹمنٹ کے لیے ${settings.phone} یا واٹس ایپ ${settings.whatsapp} پر رابطہ کریں، یا اوپر "کلینک کو پیغام بھیجیں" ٹیب استعمال کریں۔`
                      : `Please contact the clinic at ${settings.phone} / WhatsApp ${settings.whatsapp}, or switch to "Message Clinic Desk" above.`}
                  </p>
                </div>
              )}

              {/* Scrollable Messages Pane */}
              <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3">
                {messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                        m.role === 'user'
                          ? 'bg-teal-700 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {language === 'ur' ? 'جواب لکھا جا رہا ہے...' : 'Typing response...'}
                  </div>
                )}
                {errorMsg && (
                  <div className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 p-2.5 rounded-xl border border-rose-200 dark:border-rose-900">
                    {errorMsg}
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Compact Horizontal Quick Suggestions */}
              <div className="shrink-0 px-3 py-1.5 border-t border-slate-100 dark:border-slate-800/80 flex gap-1.5 overflow-x-auto">
                {quickPrompts.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendMessage(q)}
                    className="shrink-0 text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-[#A8DADC]/40 dark:hover:bg-slate-700 whitespace-nowrap transition-colors"
                  >
                    {q}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate('book');
                  }}
                  className="shrink-0 inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-[#B8E6C1]/50 dark:bg-emerald-900/40 text-emerald-900 dark:text-emerald-200 font-medium whitespace-nowrap"
                >
                  <Calendar className="w-3 h-3" />
                  {language === 'ur' ? 'ابھی بک کریں' : 'Book Now'}
                </button>
              </div>

              {/* Always-Visible Custom Message Input Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage();
                }}
                className="shrink-0 p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    language === 'ur'
                      ? 'اپنا کوئی بھی سوال خود لکھیں...'
                      : 'Type your own question (EN / Urdu / Roman)...'
                  }
                  className="flex-1 min-w-0 px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  aria-label="Send message"
                  className="shrink-0 p-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            /* Direct Message Clinic Form inside Widget */
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {language === 'ur'
                  ? 'اگر آپ براہِ راست کلینک استقبالیہ یا ڈاکٹر کے عملے کو اپنا پیغام یا کوئی خاص سوال بھیجنا چاہتے ہیں تو یہاں لکھیں:'
                  : 'Send a direct message or custom question to our clinic reception team:'}
              </p>
              {!user ? (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3 text-center">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {language === 'ur'
                      ? 'محفوظ پیغام بھیجنے کے لیے براہِ کرم گوگل اکاؤنٹ سے سائن ان کریں۔'
                      : 'Please sign in with Google to send a verified message to clinic reception.'}
                  </p>
                  <button
                    type="button"
                    onClick={signIn}
                    className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold"
                  >
                    Sign in with Google
                  </button>
                </div>
              ) : dmSent ? (
                <div className="p-4 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 space-y-2 text-xs">
                  <p className="font-semibold text-emerald-800 dark:text-emerald-200">
                    {language === 'ur'
                      ? 'آپ کا پیغام کلینک کو موصول ہو گیا ہے! عملہ جلد آپ کے نمبر پر رابطہ کرے گا۔'
                      : 'Message sent! Clinic staff will review it and reply on your phone number.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setDmSent(false)}
                    className="text-teal-700 dark:text-teal-300 font-semibold underline"
                  >
                    {language === 'ur' ? 'ایک اور پیغام بھیجیں' : 'Send another message'}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleDirectMessageSubmit} className="space-y-2.5 text-xs">
                  <input
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    aria-hidden="true"
                    value={dmSpam.honeypot}
                    onChange={(e) => dmSpam.setHoneypot(e.target.value)}
                    className="hidden"
                  />
                  <input
                    required
                    maxLength={120}
                    value={dmName}
                    onChange={(e) => setDmName(e.target.value)}
                    placeholder={language === 'ur' ? 'آپ کا نام *' : 'Your Name *'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                  <input
                    required
                    maxLength={40}
                    value={dmPhone}
                    onChange={(e) => setDmPhone(e.target.value)}
                    placeholder={language === 'ur' ? 'فون / واٹس ایپ نمبر *' : 'Phone / WhatsApp Number *'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                  <textarea
                    required
                    maxLength={1200}
                    rows={4}
                    value={dmText}
                    onChange={(e) => setDmText(e.target.value)}
                    placeholder={language === 'ur' ? 'اپنا پیغام یا سوال تفصیل سے لکھیں *' : 'Write your message or question for the clinic...'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={dmSending}
                    className="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-semibold"
                  >
                    {dmSending
                      ? language === 'ur'
                        ? 'بھیجا جا رہا ہے...'
                        : 'Sending...'
                      : language === 'ur'
                        ? 'پیغام کلینک کو بھیجیں'
                        : 'Send Message to Clinic'}
                  </button>
                  {dmError && <p className="text-xs text-rose-600">{dmError}</p>}
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
