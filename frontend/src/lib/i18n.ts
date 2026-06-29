import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import enCommon from '../../public/locales/en/common.json';
import sqCommon from '../../public/locales/sq/common.json';

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { common: enCommon },
      sq: { common: sqCommon },
    },
    fallbackLng: 'en',
    supportedLngs: ['en', 'sq'],
    ns: ['common'],
    defaultNS: 'common',
    detection: {
      order: ['cookie', 'localStorage', 'navigator', 'htmlTag'],
      lookupCookie: 'i18nextLng',
      lookupLocalStorage: 'i18nextLng',
      caches: ['cookie', 'localStorage'],
      cookieMinutes: 525600, // 1 year
      cookieOptions: { path: '/', sameSite: 'lax' },
    },
    interpolation: {
      escapeValue: false,
    },
  });

export default i18n;
