import React from 'react';
import { ClinicProvider, useClinic } from './context/ClinicContext.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { AiAssistantWidget } from './components/AiAssistantWidget.tsx';
import { MobileActionBar } from './components/MobileActionBar.tsx';
import { CookieConsentBanner } from './components/CookieConsentBanner.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { AboutDoctorPage } from './pages/AboutDoctorPage.tsx';
import { ServicesOverviewPage, ServiceDetailPage } from './pages/ServicesPages.tsx';
import { BookingPage } from './pages/BookingPage.tsx';
import {
  FeesInsurancePage,
  BlogPage,
  FaqPage,
  ContactPage,
  LegalPage,
} from './pages/FeesContactFaqLegalPages.tsx';
import { HealthToolsPage, KidsZonePage } from './pages/ToolsAndKidsPages.tsx';
import { ParentPortalPage } from './pages/ParentPortalPage.tsx';
import { AdminConsolePage } from './pages/AdminConsolePage.tsx';

const ActiveRouteView: React.FC = () => {
  const { route } = useClinic();
  switch (route) {
    case 'home':
      return <HomePage />;
    case 'about':
      return <AboutDoctorPage />;
    case 'services':
      return <ServicesOverviewPage />;
    case 'service-detail':
      return <ServiceDetailPage />;
    case 'book':
      return <BookingPage />;
    case 'fees':
      return <FeesInsurancePage />;
    case 'tools':
      return <HealthToolsPage />;
    case 'kids':
      return <KidsZonePage />;
    case 'blog':
      return <BlogPage />;
    case 'faq':
      return <FaqPage />;
    case 'contact':
      return <ContactPage />;
    case 'portal':
      return <ParentPortalPage />;
    case 'admin':
      return <AdminConsolePage />;
    case 'legal':
      return <LegalPage />;
    default:
      return <HomePage />;
  }
};

const AuthErrorBanner: React.FC = () => {
  const { authError, clearAuthError, staffSessionNotice, clearStaffSessionNotice } = useClinic();
  const message = authError || staffSessionNotice;
  if (!message) return null;
  const dismiss = authError ? clearAuthError : clearStaffSessionNotice;
  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-3">
      <div className="p-3.5 rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 text-xs flex items-center justify-between gap-3">
        <span>{message}</span>
        <button
          type="button"
          onClick={dismiss}
          className="px-2.5 py-1 rounded-lg border border-amber-300 dark:border-amber-700 font-semibold shrink-0"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ClinicProvider>
        <div className="min-h-screen flex flex-col overflow-x-hidden bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 transition-colors">
          <Navbar />
          <AuthErrorBanner />
          <div className="flex-1">
            <ActiveRouteView />
          </div>
          <Footer />
          <MobileActionBar />
          <CookieConsentBanner />
          <AiAssistantWidget />
        </div>
      </ClinicProvider>
    </ErrorBoundary>
  );
}
