import React, { createContext, useContext, useState, useEffect } from 'react';
import { Language, Translations } from './types';
import { en } from './en';
import { hi } from './hi';
import { mr } from './mr';

export * from './types';

const translations: Record<Language, Translations> = {
  en,
  hi,
  mr,
};

const STORAGE_KEY = 'resq_language';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: Translations;
  getRegionLabel: (regionName: string) => string;
  getCategoryLabel: (categoryName: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'hi' || stored === 'mr' || stored === 'en') {
        return stored;
      }
    } catch {
      // ignore localStorage errors (e.g. private mode)
    }
    return 'en';
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    try {
      document.documentElement.lang = language;
    } catch {
      // ignore
    }
  }, [language]);

  const t = translations[language] || translations.en;

  const getRegionLabel = (regionName: string): string => {
    const lower = regionName.toLowerCase().trim();
    if (lower === 'all' || lower === 'all regions') return t.regions.all;
    if (lower === 'mumbai') return t.regions.mumbai;
    if (lower === 'pune') return t.regions.pune;
    if (lower === 'chennai') return t.regions.chennai;
    if (lower === 'kolkata') return t.regions.kolkata;
    if (lower === 'ahmedabad') return t.regions.ahmedabad;
    return regionName;
  };

  const getCategoryLabel = (categoryName: string): string => {
    const lower = categoryName.toLowerCase().trim();
    if (lower === 'medical') return t.categories.medical;
    if (lower === 'rescue') return t.categories.rescue;
    if (lower === 'shelter') return t.categories.shelter;
    if (lower === 'food & water' || lower === 'food and water') return t.categories.foodWater;
    if (lower === 'government helpline' || lower === 'govt help' || lower === 'government help') {
      return t.categories.govtHelp;
    }
    if (lower === 'ngo' || lower === 'ngo aid') return t.categories.ngoAid;
    if (lower === 'ambulance') return t.serviceTypes.ambulance;
    if (lower === 'hospital') return t.serviceTypes.hospital;
    if (lower === 'fire' || lower === 'fire station') return t.serviceTypes.fireStation;
    if (lower === 'police' || lower === 'police station') return t.serviceTypes.policeStation;
    if (lower === 'water rescue') return t.serviceTypes.waterRescue;
    if (lower === 'blood bank') return t.serviceTypes.bloodBank;
    if (lower === 'ration point' || lower === 'ration points') return t.serviceTypes.rationPoint;
    if (lower === 'disaster relief') return t.serviceTypes.disasterRelief;
    if (lower === 'medical services') return t.serviceTypes.medicalServices;
    return categoryName;
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        t,
        getRegionLabel,
        getCategoryLabel,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useTranslation = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useTranslation must be used within a LanguageProvider');
  }
  return context;
};
