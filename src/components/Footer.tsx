import React from 'react';
import { useTranslation } from '../translations';

interface FooterProps {
  onSelectTab: (tab: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onSelectTab }) => {
  const { t } = useTranslation();

  return (
    <footer className="w-full pt-space-lg pb-space-xl flex flex-col items-center text-center border-t border-outline-variant/30 mt-space-xl">
      <div className="flex items-center gap-space-xs mb-space-xs">
        <span className="font-headline-sm text-headline-sm text-on-surface font-bold">
          ResQ
        </span>
        <span className="text-outline-variant">•</span>
        <span className="font-body-sm text-body-sm text-on-surface-variant">
          {t.footer.tagline}
        </span>
      </div>

      <div className="flex flex-wrap justify-center gap-space-md my-space-sm">
        <button
          onClick={() => {
            onSelectTab('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="font-body-sm text-body-sm text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
        >
          {t.footer.home}
        </button>
        <button
          onClick={() => {
            onSelectTab('emergency-directory');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="font-body-sm text-body-sm text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
        >
          {t.footer.directory}
        </button>
        <button
          onClick={() => {
            onSelectTab('about');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="font-body-sm text-body-sm text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
        >
          {t.footer.about}
        </button>
        <a
          href="tel:112"
          className="font-body-sm text-body-sm text-on-surface-variant hover:text-primary transition-colors"
        >
          {t.footer.helplineDesk}
        </a>
        <span className="font-body-sm text-body-sm text-on-surface-variant">
          {t.footer.publicSafetyData}
        </span>
      </div>

      <p className="font-body-sm text-body-sm text-outline max-w-xl mb-space-xs">
        {t.footer.disclaimer}
      </p>

      <div className="font-label-code text-label-code text-outline text-xs">
        {t.footer.copyright}
      </div>
    </footer>
  );
};
