import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useClinic } from '../context/ClinicContext.tsx';
import { UI_COPY } from '../data/translations.ts';
import type { PageRoute } from '../types/clinic.ts';

export const Navbar: React.FC = () => {
  const {
    route,
    navigate,
    language,
    toggleLanguage,
    theme,
    toggleTheme,
    staffRole,
  } = useClinic();
  const [mobileOpen, setMobileOpen] = useState(false);
  const copy = UI_COPY[language];

  const primaryLinks: { key: PageRoute; label: string }[] = [
    { key: 'services', label: copy.navServices },
    { key: 'tools', label: copy.navTools },
    { key: 'portal', label: copy.navPortal },
    { key: 'about', label: copy.navAbout },
    { key: 'contact', label: copy.navContact },
  ];

  const handleNav = (r: PageRoute) => {
    navigate(r);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="text-left font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate min-w-0 focus-visible:outline-2 focus-visible:outline-teal-700 rounded-md"
        >
          {copy.brandName}
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
        >
          {primaryLinks.map((item) => {
            const active = route === item.key || (item.key === 'services' && route === 'service-detail');
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNav(item.key)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 ${
                  active
                    ? 'border-teal-700 text-teal-800 dark:border-teal-400 dark:text-teal-300'
                    : 'border-transparent hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA on desktop + mobile menu button */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('book')}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold rounded-xl bg-teal-700 hover:bg-teal-800 text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            {copy.ctaBook}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-4 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {[
              { key: 'home' as PageRoute, label: copy.navHome },
              ...primaryLinks,
              { key: 'fees' as PageRoute, label: copy.navFees },
              { key: 'kids' as PageRoute, label: copy.navKids },
              { key: 'blog' as PageRoute, label: copy.navBlog },
              { key: 'faq' as PageRoute, label: copy.navFaq },
              ...(staffRole ? [{ key: 'admin' as PageRoute, label: copy.navAdmin }] : []),
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNav(item.key)}
                className={`text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  route === item.key
                    ? 'bg-[#A8DADC]/30 text-teal-900 dark:bg-teal-900/40 dark:text-teal-200'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={toggleLanguage}
              className="px-3 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              {copy.langSwitch}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="px-3 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              {theme === 'light' ? copy.darkMode : copy.lightMode}
            </button>
            <button
              type="button"
              onClick={() => handleNav('book')}
              className="flex-1 px-4 py-2 rounded-xl bg-teal-700 text-white text-sm font-semibold text-center"
            >
              {copy.ctaBook}
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
