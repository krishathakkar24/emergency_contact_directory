import React from 'react';
import { useTranslation } from '../translations';

interface HelplineItem {
  number: string;
  labelKey: 'unifiedEmergency' | 'ambulance' | 'fireRescue' | 'womenHelpline' | 'childHelpline' | 'cyberCrime' | 'police';
  href: string;
  numColor?: string;
  icon: string;
}

const HELPLINE_CONFIGS: HelplineItem[] = [
  {
    number: '112',
    labelKey: 'unifiedEmergency',
    href: 'tel:112',
    numColor: 'text-primary',
    icon: 'call',
  },
  {
    number: '102',
    labelKey: 'ambulance',
    href: 'tel:102',
    numColor: 'text-primary',
    icon: 'emergency',
  },
  {
    number: '101',
    labelKey: 'fireRescue',
    href: 'tel:101',
    numColor: 'text-secondary',
    icon: 'local_fire_department',
  },
  {
    number: '181',
    labelKey: 'womenHelpline',
    href: 'tel:181',
    numColor: 'text-on-surface',
    icon: 'shield',
  },
  {
    number: '1098',
    labelKey: 'childHelpline',
    href: 'tel:1098',
    numColor: 'text-on-surface',
    icon: 'family_restroom',
  },
  {
    number: '1930',
    labelKey: 'cyberCrime',
    href: 'tel:1930',
    numColor: 'text-on-surface',
    icon: 'security',
  },
  {
    number: '100',
    labelKey: 'police',
    href: 'tel:100',
    numColor: 'text-on-surface',
    icon: 'local_police',
  },
];

const HelplineSequence: React.FC<{ ariaHidden?: boolean }> = ({ ariaHidden }) => {
  const { t } = useTranslation();

  return (
    <div
      className="flex items-center gap-2 sm:gap-2.5 shrink-0 pr-2 sm:pr-2.5 whitespace-nowrap"
      aria-hidden={ariaHidden}
    >
      {HELPLINE_CONFIGS.map((item) => {
        const label = t.helplines[item.labelKey];
        return (
          <React.Fragment key={item.number}>
            <a
              href={item.href}
              aria-label={`Call ${item.number} — ${label}`}
              title={`Call ${item.number} — ${label}`}
              tabIndex={ariaHidden ? -1 : 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-container text-on-surface border border-outline-variant/40 hover:bg-surface-container-high hover:border-primary/50 transition-all text-xs active:scale-95 cursor-pointer shrink-0"
            >
              <span
                className={`material-symbols-outlined text-[14px] ${
                  item.numColor || 'text-primary'
                }`}
              >
                {item.icon}
              </span>
              <span className={`font-bold text-sm ${item.numColor || 'text-on-surface'}`}>
                {item.number}
              </span>
              <span className="text-on-surface-variant text-[11px] whitespace-nowrap">
                {label}
              </span>
            </a>

            {/* Separator dot between helpline items */}
            <span className="text-outline-variant/60 font-bold select-none text-xs shrink-0">
              •
            </span>
          </React.Fragment>
        );
      })}
    </div>
  );
};

export const StatusBanner: React.FC = () => {
  const { t } = useTranslation();

  return (
    <section
      aria-label="National Emergency Helplines Ticker"
      className="w-full bg-surface-container-low rounded-xl px-2 sm:px-3 py-2 sm:py-2.5 mb-space-lg shadow-xs border border-outline-variant/30 overflow-hidden flex items-center min-w-0"
    >
      {/* Full-width Marquee Viewport */}
      <div className="relative overflow-hidden w-full flex items-center min-w-0">
        {/* Left Fade Gradient Mask */}
        <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-6 sm:w-8 bg-gradient-to-r from-surface-container-low to-transparent z-10" />

        {/* Continuous Infinite Ticker Track */}
        <div
          className="animate-helpline-ticker cursor-grab active:cursor-grabbing flex items-center"
          title={t.helplines.tickerTitle}
        >
          <HelplineSequence ariaHidden={false} />
          <HelplineSequence ariaHidden={true} />
        </div>

        {/* Right Fade Gradient Mask */}
        <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-6 sm:w-8 bg-gradient-to-l from-surface-container-low to-transparent z-10" />
      </div>
    </section>
  );
};
