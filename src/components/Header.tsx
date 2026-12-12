import React, { useState, useRef, useEffect } from 'react';
import { UserProfile } from '../types';
import { useTranslation, Language } from '../translations';

interface HeaderProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  currentUser: UserProfile | null;
  onOpenAuth: () => void;
  onFocusSearch: () => void;
  onOpenSubmit: () => void;
  onOpenAdmin: () => void;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  onOpenLiveLocation: () => void;
  isTrackingLocation?: boolean;
  pendingSubmissionsCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  onSelectTab,
  currentUser,
  onOpenAuth,
  onFocusSearch,
  onOpenSubmit,
  onOpenAdmin,
  isSidebarOpen,
  onToggleSidebar,
  onOpenLiveLocation,
  isTrackingLocation = false,
  pendingSubmissionsCount = 0,
}) => {
  const { language, setLanguage, t } = useTranslation();
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);
  const langDropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (langDropdownRef.current && !langDropdownRef.current.contains(event.target as Node)) {
        setIsLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const languageLabels: Record<Language, { label: string; full: string }> = {
    en: { label: 'EN', full: 'English' },
    hi: { label: 'हिन्दी', full: 'हिन्दी (Hindi)' },
    mr: { label: 'मराठी', full: 'मराठी (Marathi)' },
  };

  return (
    <header className="sticky top-0 w-full z-40 bg-surface-container-lowest/95 backdrop-blur-md border-b border-outline-variant/30 shadow-xs">
      <div className="h-16 w-full px-space-md lg:px-gutter flex items-center justify-between gap-space-sm sm:gap-space-md">
        {/* Left Section: Menu Hamburger Button + ResQ DIRECTORY Branding */}
        <div className="flex items-center gap-space-sm sm:gap-space-md">
          {/* Menu / Hamburger Button */}
          <button
            onClick={onToggleSidebar}
            aria-label={isSidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isSidebarOpen}
            className="p-2 -ml-1 rounded-lg text-on-surface hover:text-primary hover:bg-surface-container-low transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/20 flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-[24px]">
              {isSidebarOpen ? 'close' : 'menu'}
            </span>
          </button>

          {/* ResQ DIRECTORY Branding (Visible always in header across mobile and desktop) */}
          <button
            onClick={() => onSelectTab('home')}
            className="flex items-baseline gap-1.5 cursor-pointer text-left focus:outline-none group"
            title="ResQ Directory Home"
          >
            <span className="font-headline-sm text-headline-sm text-on-surface font-bold tracking-tight group-hover:text-primary transition-colors">
              ResQ
            </span>
            <span className="font-label-badge text-[11px] sm:text-xs text-on-surface-variant uppercase tracking-wider font-semibold">
              DIRECTORY
            </span>
          </button>
        </div>

        {/* Center Dispatch Status Indicator (desktop only) */}
        <div className="hidden xl:flex items-center gap-space-sm text-on-surface-variant">
          <span className="font-label-code text-label-code bg-surface-container-low px-space-xs py-0.5 rounded border border-outline-variant/40 text-on-surface-variant font-semibold">
            {t.header.escDirectory}
          </span>
          <span className="font-body-sm text-body-sm text-on-surface-variant">
            {t.header.dispatchReady}
          </span>
        </div>

        {/* Right side actions: [ Live Location ] [ Language ▼ ] [ Search ] [ Profile ] */}
        <div className="flex items-center gap-space-xs sm:gap-space-sm">
          {/* Live Location Button */}
          <button
            onClick={onOpenLiveLocation}
            title={t.liveLocation.buttonTitle}
            aria-label={t.liveLocation.buttonLabel}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer text-xs font-semibold ${
              isTrackingLocation
                ? 'bg-primary/10 border-primary/40 text-primary hover:bg-primary/15'
                : 'bg-surface-container-low border-outline-variant/40 hover:bg-surface-container text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[16px] text-primary">
              location_on
            </span>
            <span className="hidden sm:inline">{t.liveLocation.buttonLabel}</span>
            {isTrackingLocation && (
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse shrink-0" />
            )}
          </button>

          {/* Dropdown / Segmented Language Selector */}
          <div className="relative" ref={langDropdownRef}>
            <button
              onClick={() => setIsLangMenuOpen(!isLangMenuOpen)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/40 hover:bg-surface-container text-on-surface transition-colors cursor-pointer text-xs font-semibold"
              aria-label="Select Language"
              aria-haspopup="true"
              aria-expanded={isLangMenuOpen}
            >
              <span className="material-symbols-outlined text-[16px] text-primary">
                language
              </span>
              <span>{languageLabels[language].label}</span>
              <span className="material-symbols-outlined text-[16px] text-outline transition-transform duration-200">
                {isLangMenuOpen ? 'arrow_drop_up' : 'arrow_drop_down'}
              </span>
            </button>

            {/* Language dropdown menu */}
            {isLangMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-40 bg-surface-container-lowest rounded-xl shadow-xl border border-outline-variant/30 py-1 z-50 animate-fadeIn">
                <button
                  onClick={() => {
                    setLanguage('en');
                    setIsLangMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold transition-colors cursor-pointer text-left ${
                    language === 'en'
                      ? 'bg-primary/10 text-primary font-bold'
                      : 'text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  <span>English (EN)</span>
                  {language === 'en' && (
                    <span className="material-symbols-outlined text-[16px] text-primary">check</span>
                  )}
                </button>
                <button
                  onClick={() => {
                    setLanguage('hi');
                    setIsLangMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold transition-colors cursor-pointer text-left ${
                    language === 'hi'
                      ? 'bg-primary/10 text-primary font-bold'
                      : 'text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  <span>हिन्दी (Hindi)</span>
                  {language === 'hi' && (
                    <span className="material-symbols-outlined text-[16px] text-primary">check</span>
                  )}
                </button>
                <button
                  onClick={() => {
                    setLanguage('mr');
                    setIsLangMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold transition-colors cursor-pointer text-left ${
                    language === 'mr'
                      ? 'bg-primary/10 text-primary font-bold'
                      : 'text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  <span>मराठी (Marathi)</span>
                  {language === 'mr' && (
                    <span className="material-symbols-outlined text-[16px] text-primary">check</span>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Quick search input button */}
          <button
            onClick={onFocusSearch}
            className="hidden sm:flex items-center gap-space-xs bg-surface-container-low border border-outline-variant/40 rounded-lg px-space-sm py-1.5 hover:bg-surface-container transition-colors cursor-pointer text-left"
            title={t.header.quickSearchTitle}
          >
            <span className="material-symbols-outlined text-outline text-[18px]">search</span>
            <span className="font-body-sm text-body-sm text-outline">{t.header.quickSearch}</span>
            <span className="font-label-code text-label-code text-outline ml-space-sm bg-surface-container-lowest px-1 rounded border border-outline-variant/30">
              ⌘K
            </span>
          </button>

          {/* User profile button with subtle role indicator */}
          {currentUser ? (
            <div className="flex items-center gap-space-xs">
              {currentUser.role === 'Admin' && pendingSubmissionsCount > 0 && (
                <button
                  onClick={() => onSelectTab('admin-review')}
                  className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-lg bg-secondary/15 text-secondary text-xs font-semibold hover:bg-secondary/25 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">notifications</span>
                  <span>{pendingSubmissionsCount} {t.nav.pendingCount}</span>
                </button>
              )}
              <button
                onClick={onOpenAuth}
                className="h-8 px-2.5 rounded-full bg-primary/10 border border-primary/20 text-primary flex items-center gap-1.5 hover:bg-primary/20 transition-colors cursor-pointer"
                title={`Signed in as ${currentUser.email} (${currentUser.role})`}
              >
                <div className="w-5 h-5 rounded-full bg-primary text-on-primary flex items-center justify-center text-xs font-bold">
                  {currentUser.email.slice(0, 1).toUpperCase()}
                </div>
                <span className="font-body-sm text-xs font-medium max-w-[100px] truncate hidden md:inline">
                  {currentUser.email.split('@')[0]}
                </span>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-surface text-outline font-semibold border border-outline-variant/30 hidden sm:inline">
                  {currentUser.role}
                </span>
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="w-8 h-8 rounded-full bg-primary flex items-center justify-center hover:bg-primary-container transition-colors cursor-pointer"
              title={t.nav.signIn}
            >
              <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
