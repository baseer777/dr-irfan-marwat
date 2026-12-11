import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { multiFactor, onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  checkRedirectSignIn,
  db,
  signInWithGoogle,
  logOut,
} from '../lib/firebase.ts';
import {
  DEFAULT_BLOG_POSTS,
  DEFAULT_CLINIC_SETTINGS,
  DEFAULT_FAQS,
  DEFAULT_SERVICES,
} from '../data/clinicDefaults.ts';
import {
  calculateClinicAvailability,
  type LiveAvailabilityResult,
} from '../lib/clinicAvailability.ts';
import type {
  BlogPost,
  ClinicService,
  ClinicSettings,
  FaqItem,
  Language,
  PageRoute,
  StaffRoleType,
  Testimonial,
  UserProfile,
} from '../types/clinic.ts';

interface ClinicContextValue {
  route: PageRoute;
  selectedServiceSlug: string | null;
  navigate: (route: PageRoute, serviceSlug?: string) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  user: User | null;
  authReady: boolean;
  staffRole: StaffRoleType | null;
  staffMfaEnrolled: boolean;
  staffSessionNotice: string | null;
  clearStaffSessionNotice: () => void;
  userProfile: UserProfile | null;
  signIn: () => Promise<void>;
  signOutUser: () => Promise<void>;
  authError: string | null;
  clearAuthError: () => void;
  settings: ClinicSettings;
  availability: LiveAvailabilityResult;
  services: ClinicService[];
  blogPosts: BlogPost[];
  faqs: FaqItem[];
  testimonials: Testimonial[];
  refreshPublicData: () => Promise<void>;
  saveClinicSettings: (next: ClinicSettings) => Promise<void>;
}

const ClinicContext = createContext<ClinicContextValue | null>(null);

const BOOTSTRAP_ADMIN_EMAIL = 'baseergull9@gmail.com';
const STAFF_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes inactivity timeout for staff accounts

const VALID_ROUTES: PageRoute[] = [
  'home',
  'about',
  'services',
  'service-detail',
  'book',
  'fees',
  'tools',
  'kids',
  'blog',
  'faq',
  'contact',
  'portal',
  'admin',
  'legal',
];

function getNormalizedBase(): string {
  const raw = import.meta.env.BASE_URL || '/';
  return raw.endsWith('/') ? raw : `${raw}/`;
}

export function buildRouteUrl(route: PageRoute, serviceSlug?: string | null): string {
  const base = getNormalizedBase();
  if (route === 'home') return base;
  if (route === 'service-detail' && serviceSlug) {
    return `${base}services/${encodeURIComponent(serviceSlug)}`;
  }
  return `${base}${route}`;
}

function parseLocationRoute(): { route: PageRoute; serviceSlug: string | null } {
  if (typeof window === 'undefined') {
    return { route: 'home', serviceSlug: null };
  }

  // Backward compatibility: redirect legacy hash links (#book, #service/<slug>) seamlessly
  const hashRaw = window.location.hash.replace(/^#\/?/, '').trim();
  if (hashRaw) {
    if (hashRaw.startsWith('service/')) {
      const slug = decodeURIComponent(hashRaw.slice('service/'.length)).trim();
      if (slug) return { route: 'service-detail', serviceSlug: slug };
    }
    if (VALID_ROUTES.includes(hashRaw as PageRoute)) {
      return { route: hashRaw as PageRoute, serviceSlug: null };
    }
  }

  const base = getNormalizedBase();
  let relPath = window.location.pathname;
  if (base !== '/' && relPath.startsWith(base)) {
    relPath = relPath.slice(base.length);
  } else if (base !== '/' && relPath === base.slice(0, -1)) {
    relPath = '';
  }
  const clean = relPath.replace(/^\/+|\/+$/g, '').trim();
  if (!clean || clean === 'index.html') {
    return { route: 'home', serviceSlug: null };
  }
  if (clean.startsWith('services/')) {
    const slug = decodeURIComponent(clean.slice('services/'.length)).split('/')[0].trim();
    if (slug) return { route: 'service-detail', serviceSlug: slug };
  }
  if (clean.startsWith('service/')) {
    const slug = decodeURIComponent(clean.slice('service/'.length)).split('/')[0].trim();
    if (slug) return { route: 'service-detail', serviceSlug: slug };
  }
  const firstSegment = clean.split('/')[0];
  if (VALID_ROUTES.includes(firstSegment as PageRoute)) {
    return { route: firstSegment as PageRoute, serviceSlug: null };
  }
  return { route: 'home', serviceSlug: null };
}

export const ClinicProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialRoute = parseLocationRoute();
  const [route, setRoute] = useState<PageRoute>(initialRoute.route);
  const [selectedServiceSlug, setSelectedServiceSlug] = useState<string | null>(initialRoute.serviceSlug);
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('clinic_lang');
    return saved === 'ur' ? 'ur' : 'en';
  });
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('clinic_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [staffRole, setStaffRole] = useState<StaffRoleType | null>(null);
  const [staffMfaEnrolled, setStaffMfaEnrolled] = useState(false);
  const [staffSessionNotice, setStaffSessionNotice] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const [settings, setSettings] = useState<ClinicSettings>(DEFAULT_CLINIC_SETTINGS);
  const [services, setServices] = useState<ClinicService[]>(DEFAULT_SERVICES);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>(DEFAULT_BLOG_POSTS);
  const [faqs, setFaqs] = useState<FaqItem[]>(DEFAULT_FAQS);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [clockTick, setClockTick] = useState(0);
  const idleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ur' ? 'rtl' : 'ltr';
    localStorage.setItem('clinic_lang', language);
  }, [language]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('clinic_theme', theme);
  }, [theme]);

  useEffect(() => {
    const interval = setInterval(() => setClockTick((t) => t + 1), 60000);
    return () => clearInterval(interval);
  }, []);

  // Sync browser Back/Forward (popstate) and migrate legacy hash links to real path URLs
  useEffect(() => {
    if (window.location.hash) {
      const targetUrl = buildRouteUrl(initialRoute.route, initialRoute.serviceSlug);
      window.history.replaceState(null, '', targetUrl);
    }
    const handlePopState = () => {
      const parsed = parseLocationRoute();
      setRoute(parsed.route);
      setSelectedServiceSlug(parsed.serviceSlug);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Staff inactivity timeout (30 min auto sign-out for admin/doctor/receptionist accounts)
  useEffect(() => {
    if (!user || !staffRole) {
      if (idleTimerRef.current) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      return;
    }

    const resetIdleTimer = () => {
      if (idleTimerRef.current) {
        window.clearTimeout(idleTimerRef.current);
      }
      idleTimerRef.current = window.setTimeout(() => {
        setStaffSessionNotice(
          'Your staff session timed out after 30 minutes of inactivity for clinic data security. Please sign in again.',
        );
        void logOut();
      }, STAFF_IDLE_TIMEOUT_MS);
    };

    const events: (keyof WindowEventMap)[] = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetIdleTimer, { passive: true }));
    resetIdleTimer();

    return () => {
      if (idleTimerRef.current) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      events.forEach((ev) => window.removeEventListener(ev, resetIdleTimer));
    };
  }, [user, staffRole]);

  // Dynamic per-page SEO title, meta description, OpenGraph, and path-based canonical link
  useEffect(() => {
    const baseTitle = `${settings.doctorName} — MBBS, FCPS (Paediatrics) | D.I. Khan`;
    const activeService = selectedServiceSlug
      ? services.find((s) => s.slug === selectedServiceSlug)
      : undefined;

    const seoByRoute: Record<PageRoute, { title: string; desc: string }> = {
      home: {
        title: `${settings.doctorName} — MBBS, FCPS (Paediatrics) | Children Specialist D.I. Khan`,
        desc: `${settings.doctorName} (${settings.qualifications}, ${settings.experience}). ${settings.exactAddress}. ${settings.availabilityNote} Fee ${settings.consultationFeeLabel}. Call ${settings.phone}.`,
      },
      about: {
        title: `About ${settings.doctorName} | Qualifications & Experience`,
        desc: `Learn about ${settings.doctorName}: ${settings.qualifications}, ${settings.experience}. ${settings.exactAddress}.`,
      },
      services: {
        title: `Pediatric Services | ${baseTitle}`,
        desc: `10 specialized child healthcare services by ${settings.doctorName} including newborn care, fever, respiratory care, growth monitoring, EPI vaccination guidance & nutrition in D.I. Khan.`,
      },
      'service-detail': {
        title: activeService ? `${activeService.title} | ${settings.doctorName}` : `Service Details | ${baseTitle}`,
        desc: activeService
          ? `${activeService.summary} Consultation by ${settings.doctorName} at ${settings.exactAddress}.`
          : `Pediatric clinical service by ${settings.doctorName} in D.I. Khan.`,
      },
      book: {
        title: `Book Pediatric Appointment | ${settings.doctorName}`,
        desc: `Book an online appointment with ${settings.doctorName} (${settings.availabilityNote}, ${settings.consultationFeeLabel}). Call ${settings.phone}.`,
      },
      fees: {
        title: `Consultation Fees & Cash Policy | ${settings.doctorName}`,
        desc: `Transparent pediatric fee schedule for ${settings.doctorName}: ${settings.consultationFeeLabel}, ${settings.followUpFeeLabel}.`,
      },
      tools: {
        title: `Child Health Tools & Parent PDF Guides | ${settings.doctorName}`,
        desc: `Free parent tools: Pakistan EPI vaccination schedule tracker, WHO growth chart, BMI-for-age calculator, milestones, and bilingual downloadable PDF guides.`,
      },
      kids: {
        title: `Kids Health Zone | ${settings.doctorName}`,
        desc: `Fun child-friendly healthy habits activities and doctor visit preparation for young children visiting ${settings.doctorName}'s clinic.`,
      },
      blog: {
        title: `Parent Child Health Blog | ${settings.doctorName}`,
        desc: `Trusted pediatric education articles in English and Urdu by ${settings.doctorName} Clinic on child fever safety, newborn care, EPI vaccination, and healthy childhood nutrition.`,
      },
      faq: {
        title: `Frequently Asked Questions (FAQ) | ${settings.doctorName}`,
        desc: `Answers on clinic address (${settings.exactAddress}), timings, fees, follow-up policy, EPI vaccines, and 1-attendant guideline.`,
      },
      contact: {
        title: `Contact, Location & Map | ${settings.doctorName}`,
        desc: `Visit ${settings.exactAddress}. Appointment # ${settings.phone}, Official WhatsApp ${settings.whatsapp}, Email ${settings.email}.`,
      },
      portal: {
        title: `Parent Health Portal | ${settings.doctorName}`,
        desc: `Secure parent portal to manage appointments, child profiles, EPI vaccination records, receipts, and downloadable Doctor Parchi prescriptions.`,
      },
      admin: {
        title: `Clinic Staff & Admin Console | ${settings.doctorName}`,
        desc: `Authorized clinic management console for queue control, Doctor Parchi prescriptions, settings, and clinic operations.`,
      },
      legal: {
        title: `Privacy, Data Protection & Medical Disclaimer | ${settings.doctorName}`,
        desc: `Patient privacy protection, child data storage & deletion rights, medical disclaimer, and emergency care guidance for ${settings.doctorName} Pediatric Clinic.`,
      },
    };

    const meta = seoByRoute[route] || seoByRoute.home;
    document.title = meta.title;

    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) descEl.setAttribute('content', meta.desc);

    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', meta.title);

    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', meta.desc);

    const canonicalUrl = `${window.location.origin}${buildRouteUrl(route, selectedServiceSlug)}`;
    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute('content', canonicalUrl);

    const canonicalEl = document.querySelector('link[rel="canonical"]');
    if (canonicalEl) {
      canonicalEl.setAttribute('href', canonicalUrl);
    }
  }, [route, selectedServiceSlug, settings, services]);

  const refreshPublicData = async () => {
    try {
      const settingsSnap = await getDoc(doc(db, 'clinicSettings', 'main'));
      if (settingsSnap.exists()) {
        const raw = settingsSnap.data() as Partial<ClinicSettings>;
        const isPlaceholder = (val?: string) => !val || val.includes('[Placeholder');
        const loaded: ClinicSettings = {
          ...DEFAULT_CLINIC_SETTINGS,
          ...raw,
          doctorName:
            !raw.doctorName || raw.doctorName === 'Dr. Irfanullah Marwat'
              ? DEFAULT_CLINIC_SETTINGS.doctorName
              : raw.doctorName,
          exactAddress: isPlaceholder(raw.exactAddress) ? DEFAULT_CLINIC_SETTINGS.exactAddress : raw.exactAddress!,
          phone: isPlaceholder(raw.phone) ? DEFAULT_CLINIC_SETTINGS.phone : raw.phone!,
          whatsapp: isPlaceholder(raw.whatsapp) ? DEFAULT_CLINIC_SETTINGS.whatsapp : raw.whatsapp!,
          email: isPlaceholder(raw.email) ? DEFAULT_CLINIC_SETTINGS.email : raw.email!,
          qualifications: isPlaceholder(raw.qualifications) ? DEFAULT_CLINIC_SETTINGS.qualifications : raw.qualifications!,
          experience: isPlaceholder(raw.experience) ? DEFAULT_CLINIC_SETTINGS.experience : raw.experience!,
          consultationFeeLabel: isPlaceholder(raw.consultationFeeLabel) ? DEFAULT_CLINIC_SETTINGS.consultationFeeLabel : raw.consultationFeeLabel!,
          followUpFeeLabel: isPlaceholder(raw.followUpFeeLabel) ? DEFAULT_CLINIC_SETTINGS.followUpFeeLabel : raw.followUpFeeLabel!,
          newbornFeeLabel: isPlaceholder(raw.newbornFeeLabel) ? DEFAULT_CLINIC_SETTINGS.newbornFeeLabel : raw.newbornFeeLabel!,
          vaccinationFeeLabel: isPlaceholder(raw.vaccinationFeeLabel) ? DEFAULT_CLINIC_SETTINGS.vaccinationFeeLabel : raw.vaccinationFeeLabel!,
          onlineFeeLabel: isPlaceholder(raw.onlineFeeLabel) ? DEFAULT_CLINIC_SETTINGS.onlineFeeLabel : raw.onlineFeeLabel!,
          emergencyFeeLabel: isPlaceholder(raw.emergencyFeeLabel) ? DEFAULT_CLINIC_SETTINGS.emergencyFeeLabel : raw.emergencyFeeLabel!,
          consultationFeeAmount:
            raw.consultationFeeAmount && raw.consultationFeeAmount > 0
              ? raw.consultationFeeAmount
              : DEFAULT_CLINIC_SETTINGS.consultationFeeAmount,
        };

        if (loaded.landmark === 'Directly opposite Drama Center') {
          loaded.landmark = DEFAULT_CLINIC_SETTINGS.landmark;
        }
        if (!raw.location || raw.location === 'Gulshan, D.I. Khan, Pakistan') {
          loaded.location = DEFAULT_CLINIC_SETTINGS.location;
        }
        if (!raw.availabilityNote || raw.availabilityNote.includes('editable placeholders')) {
          loaded.availabilityNote = DEFAULT_CLINIC_SETTINGS.availabilityNote;
        }
        if (
          !raw.mapCoordinatesNote ||
          raw.mapCoordinatesNote.includes('Drama Center') ||
          raw.mapCoordinatesNote.includes('exact GPS coordinates are provided')
        ) {
          loaded.mapCoordinatesNote = DEFAULT_CLINIC_SETTINGS.mapCoordinatesNote;
        }
        if (
          !raw.insuranceStatusNote ||
          raw.insuranceStatusNote.includes('will be listed here only after official clinic confirmation')
        ) {
          loaded.insuranceStatusNote = DEFAULT_CLINIC_SETTINGS.insuranceStatusNote;
        }
        if (
          Array.isArray(raw.weeklySchedule) &&
          raw.weeklySchedule.some((d) => d.dayIndex === 0 && d.isOpen === false) &&
          raw.weeklySchedule.some((d) => d.dayIndex === 1 && d.morningStart === '09:00' && d.eveningEnd === '20:30')
        ) {
          loaded.weeklySchedule = DEFAULT_CLINIC_SETTINGS.weeklySchedule;
        }
        if (
          Array.isArray(raw.paymentMethods) &&
          raw.paymentMethods.some((pm) => pm.enabled && pm.accountNumber?.includes('[Placeholder'))
        ) {
          loaded.paymentMethods = DEFAULT_CLINIC_SETTINGS.paymentMethods;
        }
        if (!raw.googleBusinessUrl || !raw.googleBusinessUrl.trim()) {
          loaded.googleBusinessUrl = DEFAULT_CLINIC_SETTINGS.googleBusinessUrl;
        }
        setSettings(loaded);
      }
    } catch {
      // Fall back to default official clinic settings
    }

    try {
      const svcSnap = await getDocs(
        query(collection(db, 'services'), where('published', '==', true), limit(20)),
      );
      if (!svcSnap.empty) {
        const list = svcSnap.docs.map((d) => {
          const item = { id: d.id, ...(d.data() as Omit<ClinicService, 'id'>) };
          if (item.id === 'vaccination-immunization' && item.description?.includes('cold-chain')) {
            return DEFAULT_SERVICES.find((s) => s.id === 'vaccination-immunization') ?? item;
          }
          return item;
        });
        list.sort((a, b) => a.order - b.order);
        setServices(list);
      }
    } catch {
      // Keep default services
    }

    try {
      const blogSnap = await getDocs(
        query(collection(db, 'blogPosts'), where('published', '==', true), limit(20)),
      );
      if (!blogSnap.empty) {
        setBlogPosts(blogSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BlogPost, 'id'>) })));
      }
    } catch {
      // Keep starter educational articles
    }

    try {
      const faqSnap = await getDocs(
        query(collection(db, 'faqs'), orderBy('order', 'asc'), limit(30)),
      );
      if (!faqSnap.empty) {
        const hasLegacyPlaceholderFaq = faqSnap.docs.some((d) => {
          const ans = String(d.data().answer || '');
          return ans.includes('Drama Center') || ans.includes('Gulshan, D.I. Khan');
        });
        if (!hasLegacyPlaceholderFaq) {
          setFaqs(
            faqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FaqItem, 'id'>) })),
          );
        }
      }
    } catch {
      // Keep official default FAQs
    }

    try {
      const revSnap = await getDocs(
        query(collection(db, 'testimonials'), where('approved', '==', true), limit(20)),
      );
      setTestimonials(revSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Testimonial, 'id'>) })));
    } catch {
      setTestimonials([]);
    }
  };

  useEffect(() => {
    void refreshPublicData();
    void checkRedirectSignIn();
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setStaffRole(null);
        setStaffMfaEnrolled(false);
        setUserProfile(null);
        setAuthReady(true);
        return;
      }

      try {
        const factors = multiFactor(firebaseUser).enrolledFactors || [];
        setStaffMfaEnrolled(factors.length > 0);
      } catch {
        setStaffMfaEnrolled(false);
      }

      let resolvedRole: StaffRoleType | null = null;
      if (firebaseUser.email === BOOTSTRAP_ADMIN_EMAIL && firebaseUser.emailVerified) {
        resolvedRole = 'admin';
      }

      try {
        const staffDoc = await getDoc(doc(db, 'admins', firebaseUser.uid));
        if (staffDoc.exists()) {
          resolvedRole = (staffDoc.data().role as StaffRoleType) || resolvedRole;
        }
      } catch {
        // Not a staff document
      }
      setStaffRole(resolvedRole);

      try {
        const userRef = doc(db, 'users', firebaseUser.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          setUserProfile(userSnap.data() as UserProfile);
        } else if (firebaseUser.emailVerified) {
          const now = new Date().toISOString();
          const newProfile: UserProfile = {
            uid: firebaseUser.uid,
            fullName: firebaseUser.displayName || 'Parent Account',
            email: firebaseUser.email || '',
            phone: '',
            address: '',
            preferredLanguage: language,
            consentGiven: true,
            whatsappOptIn: false,
            createdAt: now,
            updatedAt: now,
          };
          await setDoc(userRef, newProfile);
          setUserProfile(newProfile);
        }
      } catch {
        // Ignore profile initialization errors if unverified
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const navigate = (nextRoute: PageRoute, serviceSlug?: string) => {
    setRoute(nextRoute);
    setSelectedServiceSlug(serviceSlug ?? null);
    const nextUrl = buildRouteUrl(nextRoute, serviceSlug ?? null);
    if (`${window.location.pathname}` !== nextUrl) {
      window.history.pushState(null, '', nextUrl);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setLanguage = (lang: Language) => setLanguageState(lang);
  const toggleLanguage = () => setLanguageState((prev) => (prev === 'en' ? 'ur' : 'en'));
  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));

  const signIn = async () => {
    setAuthError(null);
    setStaffSessionNotice(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `Sign-in blocked on this domain (${window.location.hostname}). Add this domain in Firebase Console -> Authentication -> Settings -> Authorized domains.`,
        );
      } else {
        setAuthError(
          err instanceof Error ? err.message : 'Google Sign-In could not complete. Please open in Chrome/Safari.',
        );
      }
    }
  };

  const signOutUser = async () => {
    try {
      await logOut();
    } catch {
      // Ignore sign-out errors
    }
  };

  const saveClinicSettings = async (next: ClinicSettings) => {
    const payload: ClinicSettings = {
      ...next,
      updatedAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'clinicSettings', 'main'), payload);
      setSettings(payload);
    } catch (error) {
      throw new Error(
        error instanceof Error ? error.message : 'Unable to save clinic settings to Firestore.',
      );
    }
  };

  const availability = useMemo(
    () => calculateClinicAvailability(settings),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settings, clockTick],
  );

  return (
    <ClinicContext.Provider
      value={{
        route,
        selectedServiceSlug,
        navigate,
        language,
        setLanguage,
        toggleLanguage,
        theme,
        toggleTheme,
        user,
        authReady,
        staffRole,
        staffMfaEnrolled,
        staffSessionNotice,
        clearStaffSessionNotice: () => setStaffSessionNotice(null),
        userProfile,
        signIn,
        signOutUser,
        authError,
        clearAuthError: () => setAuthError(null),
        settings,
        availability,
        services,
        blogPosts,
        faqs,
        testimonials,
        refreshPublicData,
        saveClinicSettings,
      }}
    >
      {children}
    </ClinicContext.Provider>
  );
};

export function useClinic(): ClinicContextValue {
  const ctx = useContext(ClinicContext);
  if (!ctx) throw new Error('useClinic must be used within ClinicProvider');
  return ctx;
}
