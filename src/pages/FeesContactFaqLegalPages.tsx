import React, { useState } from 'react';
import { addDoc, collection } from 'firebase/firestore';
import {
  Copy,
  Check,
  MapPin,
  Phone,
  Clock,
  Search,
  ShieldAlert,
  Star,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext.tsx';
import { db } from '../lib/firebase.ts';
import { CLINIC_EXACT_LOCATION, CLINIC_FACILITIES_HIGHLIGHTS } from '../data/clinicDefaults.ts';
import { buildClinicPhoneHref, buildClinicWhatsappHref } from '../lib/reminderHelpers.ts';
import { EmergencyNoticeBanner } from '../components/EmergencyNoticeBanner.tsx';
import { NewsletterSignupCard } from '../components/NewsletterSignupCard.tsx';
import { touchContactThrottle, useSpamGuard } from '../lib/antiSpam.ts';

export const FeesInsurancePage: React.FC = () => {
  const { settings, language, user, signIn, navigate } = useClinic();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [insName, setInsName] = useState('');
  const [insPhone, setInsPhone] = useState('');
  const [insMsg, setInsMsg] = useState('');
  const [insSent, setInsSent] = useState(false);
  const [insError, setInsError] = useState<string | null>(null);
  const insSpam = useSpamGuard(2);

  const copyText = async (id: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      setInsError('Clipboard access unavailable on this browser. Please copy manually.');
    }
  };

  const submitInsuranceInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const spamCheck = insSpam.validateHuman(language);
    if (!spamCheck.ok) {
      setInsError(spamCheck.error || 'Please wait a moment before submitting.');
      return;
    }
    try {
      await touchContactThrottle(user.uid);
      await addDoc(collection(db, 'contactMessages'), {
        senderUid: user.uid,
        name: insName.trim().slice(0, 120),
        phone: insPhone.trim().slice(0, 40),
        email: user.email || '',
        inquiryType: 'insurance',
        message: insMsg.trim().slice(0, 1200),
        status: 'new',
        createdAt: new Date().toISOString(),
      });
      setInsSent(true);
      setInsError(null);
      setInsName('');
      setInsPhone('');
      setInsMsg('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setInsError(
        msg.toLowerCase().includes('permission')
          ? 'Please wait 60 seconds between messages to prevent spam.'
          : msg || 'Unable to submit inquiry right now.',
      );
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-12">
      <div className="max-w-3xl space-y-3">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
          {language === 'ur' ? 'فیس شیڈول، ادائیگی اور انشورنس' : 'Consultation Fees, Payments & Insurance'}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
          {language === 'ur'
            ? 'معائنہ فیس 1,000 روپے (کلینک پر نقد) ہے، غریب اور مستحق مریضوں کے لیے خصوصی رعایت موجود ہے اور 7 دن کے اندر فالو اپ بالکل مفت ہے۔'
            : 'Consultation fee is PKR 1,000 (cash at clinic desk), with special concession for poor/deserving patients and free follow-up checkup within 7 days.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          { label: language === 'ur' ? 'نئی مشاورت' : 'New Consultation', val: settings.consultationFeeLabel },
          { label: language === 'ur' ? `فالو اپ (${settings.followUpValidityDays} دن)` : `Follow-up (${settings.followUpValidityDays} days validity)`, val: settings.followUpFeeLabel },
          { label: language === 'ur' ? 'نوزائیدہ چیک اپ' : 'Newborn Checkup', val: settings.newbornFeeLabel },
          { label: language === 'ur' ? 'ویکسینیشن رہنمائی (EPI سینٹر)' : 'Vaccination Guidance (EPI Center)', val: settings.vaccinationFeeLabel },
          { label: language === 'ur' ? 'روزانہ کلینک اوقات' : 'Daily Clinic Hours', val: settings.onlineFeeLabel },
          { label: language === 'ur' ? 'ہنگامی صورتحال' : 'Medical Emergencies', val: settings.emergencyFeeLabel },
        ].map((item) => (
          <div key={item.label} className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <p className="text-xs text-slate-500 dark:text-slate-400">{item.label}</p>
            <p className="font-display text-base font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{item.val}</p>
          </div>
        ))}
      </div>

      <div className="space-y-5">
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          {language === 'ur' ? 'ادائیگی کا طریقہ' : 'Accepted Payment Method'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {settings.paymentMethods
            .filter((pm) => pm.enabled)
            .map((pm) => (
              <div key={pm.id} className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {language === 'ur' ? pm.labelUr : pm.label}
                  </h3>
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {pm.requiresProof ? 'Manual Proof' : language === 'ur' ? 'کلینک پر نقد' : 'Clinic Cash'}
                  </span>
                </div>
                <div className="text-sm space-y-1.5 text-slate-700 dark:text-slate-200">
                  <div className="flex items-center justify-between gap-2">
                    <span>{pm.accountTitle}</span>
                    {pm.requiresProof && (
                      <button
                        type="button"
                        onClick={() => void copyText(`${pm.id}-title`, pm.accountTitle)}
                        className="text-xs text-teal-700 dark:text-teal-300 inline-flex items-center gap-1"
                      >
                        {copiedId === `${pm.id}-title` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Copy
                      </button>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="tabular-nums font-medium">{pm.accountNumber}</span>
                    {pm.requiresProof && (
                      <button
                        type="button"
                        onClick={() => void copyText(`${pm.id}-num`, pm.accountNumber)}
                        className="text-xs text-teal-700 dark:text-teal-300 inline-flex items-center gap-1"
                      >
                        {copiedId === `${pm.id}-num` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Copy
                      </button>
                    )}
                  </div>
                  {pm.iban && pm.requiresProof && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="tabular-nums">IBAN: {pm.iban}</span>
                      <button
                        type="button"
                        onClick={() => void copyText(`${pm.id}-iban`, pm.iban!)}
                        className="text-xs text-teal-700 dark:text-teal-300 inline-flex items-center gap-1"
                      >
                        {copiedId === `${pm.id}-iban` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Copy
                      </button>
                    </div>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {language === 'ur' ? pm.instructionsUr : pm.instructions}
                </p>
              </div>
            ))}
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#B8E6C1]/20 dark:bg-slate-900 space-y-2.5">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {CLINIC_FACILITIES_HIGHLIGHTS[language].concessionTitle}
            </h3>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {CLINIC_FACILITIES_HIGHLIGHTS[language].concessionDesc}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">
              {CLINIC_FACILITIES_HIGHLIGHTS[language].vaccinationNoteDesc}
            </p>
          </div>
        </div>
      </div>

      {/* Insurance Section (Honest Placeholder + Inquiry) */}
      <div className="p-5 sm:p-7 rounded-3xl border border-slate-200 dark:border-slate-800 bg-[#A8DADC]/20 dark:bg-slate-900 grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
        <div className="space-y-3">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {language === 'ur' ? 'انشورنس اور کارپوریٹ پینل' : 'Insurance & Reimbursement Information'}
          </h2>
          <p className="text-sm text-slate-700 dark:text-slate-200">{settings.insuranceStatusNote}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Disclaimer: Consultation fees, vaccination charges, and insurance arrangements are subject to clinic updates.
          </p>
          <button
            type="button"
            onClick={() => navigate('book')}
            className="px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold"
          >
            {language === 'ur' ? 'اپائنٹمنٹ بک کریں' : 'Proceed to Booking'}
          </button>
        </div>

        <div className="bg-white dark:bg-slate-950 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {language === 'ur' ? 'انشورنس استفسار فارم' : 'Insurance Inquiry'}
          </h3>
          {!user ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Sign in with Google to submit a verified insurance inquiry to the clinic desk.
              </p>
              <button type="button" onClick={signIn} className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold">
                Sign in with Google
              </button>
            </div>
          ) : insSent ? (
            <p className="text-sm text-emerald-700 dark:text-emerald-300 font-medium">
              Inquiry recorded! Our clinic desk will review your insurance details.
            </p>
          ) : (
            <form onSubmit={submitInsuranceInquiry} className="space-y-3">
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                value={insSpam.honeypot}
                onChange={(e) => insSpam.setHoneypot(e.target.value)}
                className="hidden"
              />
              <input
                required
                maxLength={120}
                value={insName}
                onChange={(e) => setInsName(e.target.value)}
                placeholder="Parent / Employee Name"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <input
                required
                maxLength={40}
                value={insPhone}
                onChange={(e) => setInsPhone(e.target.value)}
                placeholder="Phone / WhatsApp"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <textarea
                required
                maxLength={1200}
                rows={2}
                value={insMsg}
                onChange={(e) => setInsMsg(e.target.value)}
                placeholder="Insurance provider & policy query..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold">
                Submit Insurance Query
              </button>
              {insError && <p className="text-xs text-rose-600">{insError}</p>}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export const BlogPage: React.FC = () => {
  const { blogPosts, language } = useClinic();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [activeId, setActiveId] = useState<string | null>(blogPosts[0]?.id ?? null);

  const categories = ['All', ...Array.from(new Set(blogPosts.map((b) => b.category)))];
  const filtered = blogPosts.filter((b) => {
    const matchesCat = category === 'All' || b.category === category;
    const matchesQuery =
      !search.trim() ||
      b.title.toLowerCase().includes(search.toLowerCase()) ||
      b.excerpt.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesQuery;
  });

  const activePost = filtered.find((p) => p.id === activeId) ?? filtered[0] ?? null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            {language === 'ur' ? 'والدین کے لیے صحت سے متعلق مضامین' : 'Parent Health Education Blog'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Educational child health articles managed and reviewed by clinic staff.
          </p>
        </div>
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={language === 'ur' ? 'مضمون تلاش کریں...' : 'Search articles...'}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              category === cat
                ? 'bg-teal-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-3">
          {filtered.map((post) => (
            <button
              key={post.id}
              type="button"
              onClick={() => setActiveId(post.id)}
              className={`w-full text-left p-4 rounded-2xl border transition-colors ${
                activePost?.id === post.id
                  ? 'border-teal-700 bg-[#A8DADC]/20 dark:bg-slate-800'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
              }`}
            >
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {post.category} · {post.publishedAt}
              </p>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mt-1">
                {language === 'ur' && post.titleUr ? post.titleUr : post.title}
              </h2>
            </button>
          ))}
        </div>

        <div className="lg:col-span-7">
          {activePost ? (
            <article className="p-5 sm:p-7 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activePost.category} · {activePost.publishedAt} · {activePost.author}
              </p>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {language === 'ur' && activePost.titleUr ? activePost.titleUr : activePost.title}
              </h2>
              <p className="text-base text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                {language === 'ur' && activePost.contentUr ? activePost.contentUr : activePost.content}
              </p>
            </article>
          ) : (
            <p className="text-sm text-slate-500">No articles match your filter.</p>
          )}
        </div>
      </div>

      <NewsletterSignupCard />
    </div>
  );
};

export const FaqPage: React.FC = () => {
  const { faqs, language } = useClinic();
  const [cat, setCat] = useState('All');
  const categories = ['All', ...Array.from(new Set(faqs.map((f) => f.category)))];
  const filtered = faqs.filter((f) => cat === 'All' || f.category === cat);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
        {language === 'ur' ? 'اکثر پوچھے گئے سوالات (FAQ)' : 'Frequently Asked Questions'}
      </h1>
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              cat === c ? 'bg-teal-700 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="space-y-4">
        {filtered.map((faq) => (
          <div key={faq.id} className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
            <p className="text-xs text-teal-700 dark:text-teal-300 font-medium">{faq.category}</p>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {language === 'ur' && faq.questionUr ? faq.questionUr : faq.question}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {language === 'ur' && faq.answerUr ? faq.answerUr : faq.answer}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ContactPage: React.FC = () => {
  const { settings, availability, language, user, signIn, testimonials, navigate } = useClinic();
  const [name, setName] = useState(user?.displayName ?? '');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const [revName, setRevName] = useState(user?.displayName ?? '');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revConsent, setRevConsent] = useState(false);
  const [revSent, setRevSent] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const contactSpam = useSpamGuard(2);
  const reviewSpam = useSpamGuard(2);

  const sendContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setContactError(null);
    const spamCheck = contactSpam.validateHuman(language);
    if (!spamCheck.ok) {
      setContactError(spamCheck.error || 'Please wait a moment before sending.');
      return;
    }
    try {
      await touchContactThrottle(user.uid);
      await addDoc(collection(db, 'contactMessages'), {
        senderUid: user.uid,
        name: name.trim().slice(0, 120),
        phone: phone.trim().slice(0, 40),
        email: user.email || '',
        inquiryType: 'contact',
        message: message.trim().slice(0, 1200),
        status: 'new',
        createdAt: new Date().toISOString(),
      });
      setSent(true);
      setMessage('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setContactError(
        msg.toLowerCase().includes('permission')
          ? 'Please wait 60 seconds between clinic messages (spam protection).'
          : msg || 'Unable to send message right now.',
      );
    }
  };

  const submitTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !revConsent) return;
    setReviewError(null);
    const spamCheck = reviewSpam.validateHuman(language);
    if (!spamCheck.ok) {
      setReviewError(spamCheck.error || 'Please wait a moment before submitting feedback.');
      return;
    }
    try {
      await addDoc(collection(db, 'testimonials'), {
        authorUid: user.uid,
        parentName: (revName.trim() || 'Parent').slice(0, 120),
        rating: revRating,
        comment: revComment.trim().slice(0, 1000),
        approved: false,
        consentToPublish: true,
        createdAt: new Date().toISOString(),
      });
      setRevSent(true);
      setRevComment('');
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to submit review right now.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <EmergencyNoticeBanner />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-6">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
            {language === 'ur' ? 'کلینک سے رابطہ کریں' : 'Contact & Visit Clinic'}
          </h1>
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">{settings.doctorName}</p>
                <p className="text-slate-600 dark:text-slate-300">{settings.location} · {settings.landmark}</p>
                <p className="text-xs text-slate-500 mt-1">{settings.exactAddress}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
              <div className="space-y-1.5 min-w-0">
                <p className="text-slate-800 dark:text-slate-200 break-words">
                  {language === 'ur' ? 'اپائنٹمنٹ نمبر' : 'Appointment #'}: <strong className="tabular-nums">{settings.phone}</strong>
                </p>
                <p className="text-slate-800 dark:text-slate-200 break-words">
                  {language === 'ur' ? 'آفیشل واٹس ایپ' : 'Official WhatsApp #'}: <strong className="tabular-nums">{settings.whatsapp}</strong>
                </p>
                <p className="text-slate-600 dark:text-slate-400 break-words">Email: {settings.email}</p>
                {(buildClinicPhoneHref(settings.phone) || buildClinicWhatsappHref(settings.whatsapp, settings.doctorName)) && (
                  <div className="flex flex-wrap gap-2 pt-1.5">
                    {buildClinicPhoneHref(settings.phone) && (
                      <a
                        href={buildClinicPhoneHref(settings.phone)!}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        {language === 'ur' ? `فوری کال (${settings.phone})` : `Call ${settings.phone}`}
                      </a>
                    )}
                    {buildClinicWhatsappHref(settings.whatsapp, settings.doctorName) && (
                      <a
                        href={buildClinicWhatsappHref(settings.whatsapp, settings.doctorName)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
                      >
                        {language === 'ur' ? `آفیشل واٹس ایپ (${settings.whatsapp})` : `WhatsApp ${settings.whatsapp}`}
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">
                  {language === 'ur' ? availability.labelUr : availability.labelEn}
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  {language === 'ur' ? availability.detailUr : availability.detailEn}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {settings.availabilityNote}
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#A8DADC]/20 dark:bg-slate-900 space-y-3">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {language === 'ur' ? 'ملحقہ سہولیات اور کلینک ہدایات' : 'Attached Facilities & Visit Guidelines'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">{settings.mapCoordinatesNote}</p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 dark:text-slate-200">
              {CLINIC_FACILITIES_HIGHLIGHTS[language].facilities.map((f) => (
                <li key={f.title} className="px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
                  <strong className="block text-slate-900 dark:text-white">{f.title}</strong>
                  <span>{f.detail}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-slate-700 dark:text-slate-300">
              <strong>{CLINIC_FACILITIES_HIGHLIGHTS[language].attendantPolicyTitle}:</strong>{' '}
              {CLINIC_FACILITIES_HIGHLIGHTS[language].attendantPolicyDesc}
            </p>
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
                  : 'Click map to open exact clinic location in Google Maps'
              }
              className="group relative block w-full max-w-[320px] aspect-square rounded-2xl overflow-hidden border-2 border-teal-700/30 hover:border-teal-700 bg-white dark:bg-slate-950 shadow-sm transition-all"
            >
              <iframe
                title={
                  language === 'ur'
                    ? 'کلینک کا عین نقشہ — حمزہ میڈیکل اسٹور، گیلانی مارکیٹ، ٹراما سینٹر ڈیرہ اسماعیل خان کے سامنے'
                    : 'Exact Clinic Location Map — Hamza Medical Store, Gilani Market, Opposite Trauma Center, D.I. Khan'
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
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => navigate('book')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-semibold"
              >
                {language === 'ur' ? 'اپائنٹمنٹ بک کریں' : 'Book Appointment Online'}
              </button>
              <a
                href={CLINIC_EXACT_LOCATION.mapsDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl border border-teal-700/40 bg-white dark:bg-slate-950 text-teal-800 dark:text-teal-300 text-xs font-semibold"
              >
                <MapPin className="w-3.5 h-3.5" />
                {language === 'ur' ? 'گوگل میپس میں راستہ دیکھیں' : 'Get Directions (Google Maps)'}
              </a>
              {settings.googleBusinessUrl && /^https?:\/\//i.test(settings.googleBusinessUrl) && (
                <a
                  href={settings.googleBusinessUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 text-xs font-semibold"
                >
                  {language === 'ur' ? 'عین لوکیشن پن کھولیں' : 'Open Exact Map Pin'}
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-6">
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {language === 'ur' ? 'استقبالیہ کو پیغام بھیجیں' : 'Send a Message to Clinic Reception'}
            </h2>
            {!user ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Sign in with Google to send a verified inquiry stored directly for reception review.
                </p>
                <button type="button" onClick={signIn} className="px-4 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold">
                  Sign in with Google
                </button>
              </div>
            ) : sent ? (
              <p className="text-sm text-emerald-700 dark:text-emerald-300 font-medium">
                Message saved! Clinic staff can view and respond via your contact number.
              </p>
            ) : (
              <form onSubmit={sendContact} className="space-y-3">
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  value={contactSpam.honeypot}
                  onChange={(e) => contactSpam.setHoneypot(e.target.value)}
                  className="hidden"
                />
                <input
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your Name"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
                <input
                  required
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone / WhatsApp Number"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
                <textarea
                  required
                  maxLength={1200}
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="How can our clinic help you?"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold">
                  Send Message
                </button>
                {contactError && <p className="text-xs text-rose-600">{contactError}</p>}
              </form>
            )}
          </div>

          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {language === 'ur' ? 'والدین کی رائے جمع کروائیں' : 'Submit Parent Feedback (Moderated)'}
            </h2>
            {!user ? (
              <p className="text-xs text-slate-500">Sign in above to submit verified parent feedback.</p>
            ) : revSent ? (
              <p className="text-sm text-emerald-700 dark:text-emerald-300">
                Thank you! Your review has been queued for Clinic Admin approval before publishing.
              </p>
            ) : (
              <form onSubmit={submitTestimonial} className="space-y-3">
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  value={reviewSpam.honeypot}
                  onChange={(e) => reviewSpam.setHoneypot(e.target.value)}
                  className="hidden"
                />
                <div className="flex items-center gap-3">
                  <input
                    required
                    maxLength={120}
                    value={revName}
                    onChange={(e) => setRevName(e.target.value)}
                    placeholder="Parent Name"
                    className="flex-1 px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} type="button" onClick={() => setRevRating(n)} aria-label={`${n} stars`}>
                        <Star className={`w-4 h-4 ${n <= revRating ? 'text-amber-500 fill-current' : 'text-slate-300'}`} />
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  required
                  minLength={5}
                  maxLength={1000}
                  rows={2}
                  value={revComment}
                  onChange={(e) => setRevComment(e.target.value)}
                  placeholder="Share your clinic experience..."
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
                <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <input type="checkbox" checked={revConsent} onChange={(e) => setRevConsent(e.target.checked)} className="mt-0.5" />
                  <span>I consent to publish my name and review on the clinic website after admin approval.</span>
                </label>
                <button
                  type="submit"
                  disabled={!revConsent}
                  className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold"
                >
                  Submit for Approval
                </button>
                {reviewError && <p className="text-xs text-rose-600">{reviewError}</p>}
              </form>
            )}
            {testimonials.length > 0 && (
              <p className="text-xs text-slate-500">{testimonials.length} approved parent reviews published.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const LegalPage: React.FC = () => {
  const { settings, navigate } = useClinic();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
        Privacy, Legal & Clinical Policies
      </h1>
      {[
        {
          title: '1. Privacy & Child Data Protection Policy (What We Collect & Where It Is Stored)',
          body: `For ${settings.doctorName} (${settings.exactAddress}), we collect only the minimum information required for safe pediatric care: (a) Parent details: full name, email address, phone/WhatsApp number, and Google Sign-In identifier; (b) Child records: child's name, date of birth, gender, allergies, blood group, growth/vaccination entries, appointment visits, and doctor-issued prescriptions (Parchi); (c) Payment records: selected payment method, transaction reference, and optional payment proof image/PDF (max 5 MB). All personal records are stored privately in Google Cloud / Firebase Firestore with encrypted transport (HTTPS/TLS), isolated per parent UID via strict Firestore Security Rules. Payment proof uploads and prescriptions are strictly private and readable only by the owning parent account and authorized clinic staff (never publicly indexed).`,
        },
        {
          title: '2. Data Retention & How to Request or Perform Complete Deletion',
          body: `Active parent/child clinic records are retained for pediatric continuity of care (typically up to 7 years or until the parent requests deletion, in line with clinical record-keeping). Newsletter emails are kept only until you unsubscribe. You have full control at any time: (a) Instant Self-Service Deletion: Sign in to the Parent Portal → click "Delete My Account & All Clinic Data" to permanently erase your children's profiles, appointments, payment proofs, prescriptions, and account record; OR (b) Manual Request: Email ${settings.email} or call ${settings.phone} with your registered email address and our Clinic Admin will verify and delete your records within 7 working days.`,
        },
        {
          title: '3. Medical Disclaimer',
          body: `Educational content, downloadable bilingual PDF guides, growth charts, BMI-for-age calculations, milestone guides, and the bilingual AI Clinic Assistant are informational tools only. They never diagnose conditions, prescribe medicines, or replace in-person evaluation by ${settings.doctorName}. In medical emergencies (breathing difficulty, seizure, unconsciousness, severe injury), go directly to the nearest hospital emergency department immediately.`,
        },
        {
          title: '4. Appointment & Cancellation Policy',
          body: 'Appointments can be cancelled from the Parent Portal while in pending or confirmed status. One pending booking per child per time slot is enforced to keep the clinic queue fair. Arriving 10 minutes before your assigned slot ensures smooth turn progression. Only one attendant is permitted inside the consultation room with the child.',
        },
        {
          title: '5. Payment & Refund Policy',
          body: `Standard clinic consultation fee (${settings.consultationFeeLabel}) is payable in Clinic Cash at the reception desk, with concession for poor/deserving patients and free follow-up within ${settings.followUpValidityDays} days. When optional digital transfers are enabled, staff verify uploaded proofs before marking payments Verified.`,
        },
        {
          title: '6. Parent Consent, Newsletter & Notifications',
          body: 'Parents must explicitly consent before storing child health records, subscribing to pediatric health newsletters, or opting into appointment email/WhatsApp reminders. You may unsubscribe from newsletter updates with one click at any time on the Blog page.',
        },
        {
          title: '7. Cookie & Terms of Service',
          body: 'Only essential local storage preferences (language direction, light/dark theme, cookie consent choice) and secure authentication state are stored in your browser. Non-essential analytics remain disabled unless you accept.',
        },
      ].map((sec) => (
        <section key={sec.title} className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
          <div className="flex items-center gap-2 text-teal-700 dark:text-teal-300">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">{sec.title}</h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{sec.body}</p>
        </section>
      ))}
      <div className="p-5 rounded-2xl border border-teal-200 dark:border-teal-900 bg-teal-50/70 dark:bg-teal-950/30 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-700 dark:text-slate-200">
          Want to export or permanently delete your family’s clinic records right now?
        </p>
        <button
          type="button"
          onClick={() => navigate('portal')}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
        >
          Open Parent Portal Data Controls
        </button>
      </div>
    </div>
  );
};
