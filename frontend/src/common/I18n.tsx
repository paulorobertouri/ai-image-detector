import {
  type ReactNode,
  createContext,
  useContext,
  useMemo,
  useState,
} from 'react';

export type Locale = 'en-US' | 'pt-BR' | 'es-MX' | 'fr-CA';

const dictionaries: Record<Locale, Record<string, string>> = {
  'en-US': {
    'language.label': 'Language',
    'app.title': 'AI Image Detector',
    'app.subtitle':
      'AI Forensics · Edit Localization · Photo vs Drawing · EXIF/C2PA · Optional AI Vision',
    'action.reset': 'Reset',
    'home.title': 'Detect AI, Edits & Drawings',
    'home.description':
      'Upload, drop, or paste (Ctrl+V) an image to detect AI generation, pinpoint where a photo was edited, or distinguish drawings from photographs.',
  },
  'pt-BR': {
    'language.label': 'Idioma',
    'app.title': 'Detector de Imagens por IA',
    'app.subtitle':
      'Forense IA · Localização de Edições · Foto vs Desenho · EXIF/C2PA · Visão IA opcional',
    'action.reset': 'Limpar',
    'home.title': 'Detectar IA, Edições e Desenhos',
    'home.description':
      'Envie, solte ou cole (Ctrl+V) uma imagem para detectar IA, mostrar onde uma foto foi editada ou distinguir desenhos de fotografias.',
  },
  'es-MX': {
    'language.label': 'Idioma',
    'app.title': 'Detector de imágenes con IA',
    'app.subtitle':
      'Forense IA · Localización de ediciones · Foto vs Dibujo · EXIF/C2PA · Visión IA opcional',
    'action.reset': 'Restablecer',
    'home.title': 'Detectar IA, Ediciones y Dibujos',
    'home.description':
      'Carga, arrastra o pega (Ctrl+V) una imagen para detectar IA, mostrar dónde se editó una foto o distinguir dibujos de fotografías.',
  },
  'fr-CA': {
    'language.label': 'Langue',
    'app.title': 'Détecteur d’images IA',
    'app.subtitle':
      'Forensique IA · Localisation de retouches · Photo vs Dessin · EXIF/C2PA · Vision IA',
    'action.reset': 'Réinitialiser',
    'home.title': 'Détecter IA, Retouches et Dessins',
    'home.description':
      'Téléversez, déposez ou collez (Ctrl+V) une image pour détecter l’IA, localiser les retouches ou distinguer un dessin d’une photo.',
  },
};

const storageKey = 'ai-image-detector.locale.v1';

function readLocale(): Locale {
  const saved = localStorage.getItem(storageKey);
  return saved === 'pt-BR' ||
    saved === 'es-MX' ||
    saved === 'fr-CA' ||
    saved === 'en-US'
    ? saved
    : 'en-US';
}

type I18nContextValue = {
  locale: Locale;
  setLocale(locale: Locale): void;
  t(key: string): string;
};
const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readLocale);
  const setLocale = (next: Locale) => {
    setLocaleState(next);
    localStorage.setItem(storageKey, next);
  };
  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t: key => dictionaries[locale][key] ?? dictionaries['en-US'][key] ?? key,
    }),
    [locale],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n must be used inside I18nProvider');
  return context;
}
