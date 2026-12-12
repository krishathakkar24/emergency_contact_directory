import React, { useEffect } from 'react';
import { UserProfile } from '../types';
import { useTranslation } from '../translations';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  currentTab: string;
  onSelectTab: (tab: string) => void;
  currentUser: UserProfile | null;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onOpenSubmit: () => void;
  onOpenAdmin: () => void;
  pendingSubmissionsCount?: number;
}

export const LOGO_URL =
  'https://lh3.googleusercontent.com/aida/AEtjO1VAoduiwuSiyywiGbJffSPrj1uCy4Nqs8h1qsJqMqw_chVg5Dnm4okO2f8l96Y_EH9GWhpBYFDGwuqaEK68l67dzzXc1X9e_4WLM7Ww6avSOGWzQg_nowtuB5oYnXR5PhaxZwzxIfzpwHFCpQT-It-5D5SmAtl5xTgopnb2ys5BoA8TJbY0dSoB06FIr-PkJJ7YYCYPxb6tBmgV1Fi_44CLXL8HWr-_5bBBkQlkJRlkvYNbQpO0NER3IADu';

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  currentTab,
  onSelectTab,
  currentUser,
  onOpenAuth,
  onSignOut,
  onOpenSubmit,
  onOpenAdmin,
  pendingSubmissionsCount = 0,
}) => {
  const { language, setLanguage, t } = useTranslation();

  // Close sidebar on ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleTabClick = (tab: string) => {
    onSelectTab(tab);
    onClose();
  };

  return (
    <>
      {/* Backdrop overlay when sidebar is open */}
      <div
        className={`fixed inset-0 bg-neutral-900/50 backdrop-blur-xs z-50 transition-opacity duration-300 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-out Sidebar Drawer */}
      <aside
        aria-label="Navigation Sidebar"
        aria-hidden={!isOpen}
        className={`fixed left-0 top-0 h-full w-72 max-w-[85vw] bg-surface-container-lowest border-r border-outline-variant/30 z-50 flex flex-col justify-between p-space-md shadow-2xl transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col gap-space-lg">
          {/* Header row in sidebar: Brand + Close button */}
          <div className="flex items-center justify-between">
            <button
              onClick={() => handleTabClick('home')}
              className="flex flex-col px-space-xs py-space-xs text-left cursor-pointer group focus:outline-none"
            >
              <span className="font-headline-sm text-headline-sm text-on-surface leading-none font-bold">
                ResQ
              </span>
              <span className="font-label-badge text-label-badge text-on-surface-variant uppercase tracking-wider mt-1 font-semibold">
                DIRECTORY
              </span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer focus:outline-none"
              aria-label="Close sidebar"
            >
              <span className="material-symbols-outlined text-[22px]">close</span>
            </button>
          </div>

          {/* Navigation items */}
          <nav className="flex flex-col gap-space-xs">
            <button
              onClick={() => handleTabClick('home')}
              className={`flex items-center gap-space-sm px-space-sm py-space-sm rounded-lg transition-all text-left cursor-pointer ${
                currentTab === 'home'
                  ? 'bg-surface-container-low text-primary font-action-button border-l-[3px] border-primary font-semibold'
                  : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]">home</span>
              <span className="font-action-button text-action-button">{t.nav.home}</span>
            </button>

            <button
              onClick={() => handleTabClick('emergency-directory')}
              className={`flex items-center gap-space-sm px-space-sm py-space-sm rounded-lg transition-all text-left cursor-pointer ${
                currentTab === 'emergency-directory'
                  ? 'bg-surface-container-low text-primary font-action-button border-l-[3px] border-primary font-semibold'
                  : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]">contact_phone</span>
              <span className="font-action-button text-action-button">{t.nav.directoryFull}</span>
            </button>

            {/* Submit Resource navigation option: visible to Contributors and Public Users */}
            {(!currentUser || currentUser.role !== 'Admin') && (
              <button
                onClick={() => handleTabClick('submit-resource')}
                className={`flex items-center gap-space-sm px-space-sm py-space-sm rounded-lg transition-all text-left cursor-pointer ${
                  currentTab === 'submit-resource'
                    ? 'bg-surface-container-low text-primary font-action-button border-l-[3px] border-primary font-semibold'
                    : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">add_circle</span>
                <span className="font-action-button text-action-button">{t.nav.submitResource}</span>
              </button>
            )}

            {/* Contributor: My Submissions */}
            {currentUser?.role === 'Contributor' && (
              <button
                onClick={() => handleTabClick('my-submissions')}
                className={`flex items-center gap-space-sm px-space-sm py-space-sm rounded-lg transition-all text-left cursor-pointer ${
                  currentTab === 'my-submissions'
                    ? 'bg-surface-container-low text-primary font-action-button border-l-[3px] border-primary font-semibold'
                    : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">folder_shared</span>
                <span className="font-action-button text-action-button">{t.nav.mySubmissions}</span>
              </button>
            )}

            {/* Admin: Admin Review */}
            {currentUser?.role === 'Admin' && (
              <button
                onClick={() => handleTabClick('admin-review')}
                className={`flex items-center justify-between px-space-sm py-space-sm rounded-lg transition-all text-left cursor-pointer ${
                  currentTab === 'admin-review'
                    ? 'bg-surface-container-low text-secondary font-action-button border-l-[3px] border-secondary font-semibold'
                    : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                }`}
              >
                <div className="flex items-center gap-space-sm">
                  <span className="material-symbols-outlined text-[20px]">admin_panel_settings</span>
                  <span className="font-action-button text-action-button">{t.nav.adminReview}</span>
                </div>
                {pendingSubmissionsCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-secondary text-on-secondary font-label-badge text-xs font-bold">
                    {pendingSubmissionsCount}
                  </span>
                )}
              </button>
            )}

            <button
              onClick={() => handleTabClick('about')}
              className={`flex items-center gap-space-sm px-space-sm py-space-sm rounded-lg transition-all text-left cursor-pointer ${
                currentTab === 'about'
                  ? 'bg-surface-container-low text-primary font-action-button border-l-[3px] border-primary font-semibold'
                  : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]">info</span>
              <span className="font-action-button text-action-button">{t.nav.about}</span>
            </button>
          </nav>
        </div>

        {/* Language Selector & Account Footer in Sidebar */}
        <div className="flex flex-col gap-space-sm border-t border-outline-variant/30 pt-space-md">
          {/* Language selector in sidebar */}
          <div className="flex items-center justify-between bg-surface-container-low rounded-lg p-1 border border-outline-variant/40">
            <button
              onClick={() => setLanguage('en')}
              className={`flex-1 py-1 rounded text-xs font-semibold transition-all cursor-pointer text-center ${
                language === 'en'
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              EN
            </button>
            <button
              onClick={() => setLanguage('hi')}
              className={`flex-1 py-1 rounded text-xs font-semibold transition-all cursor-pointer text-center ${
                language === 'hi'
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              हिन्दी
            </button>
            <button
              onClick={() => setLanguage('mr')}
              className={`flex-1 py-1 rounded text-xs font-semibold transition-all cursor-pointer text-center ${
                language === 'mr'
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              मराठी
            </button>
          </div>

          {currentUser ? (
            <div className="flex flex-col gap-space-xs">
              <div className="flex items-center gap-space-sm p-space-xs">
                <div className="w-8 h-8 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-sm">
                  {currentUser.email.slice(0, 1).toUpperCase()}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-body-sm text-body-sm font-semibold truncate text-on-surface">
                    {currentUser.email}
                  </span>
                  <span className="font-label-badge text-label-badge text-outline">
                    {currentUser.role}
                  </span>
                </div>
              </div>
              <button
                onClick={() => {
                  onSignOut();
                  onClose();
                }}
                className="flex items-center justify-between w-full p-space-sm rounded-lg hover:bg-surface-container-low text-on-surface-variant hover:text-error transition-colors text-left cursor-pointer"
              >
                <span className="font-action-button text-xs font-medium">{t.nav.logOut}</span>
                <span className="material-symbols-outlined text-[16px]">logout</span>
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                onOpenAuth();
                onClose();
              }}
              className="flex items-center justify-between w-full p-space-sm rounded-lg hover:bg-surface-container-low transition-colors group text-left cursor-pointer"
            >
              <div className="flex items-center gap-space-sm">
                <div className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center">
                  <span className="material-symbols-outlined text-on-surface-variant text-[18px]">
                    login
                  </span>
                </div>
                <span className="font-action-button text-action-button text-on-surface font-semibold">
                  {t.nav.signIn}
                </span>
              </div>
              <span className="material-symbols-outlined text-outline text-[18px] group-hover:translate-x-0.5 transition-transform">
                arrow_forward
              </span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
};
