import { createContext, useContext } from 'react';
import type { Category } from '../core/formats';
import type { Localized } from '../core/types';

export type Lang = 'it' | 'en';

const en = {
  tagline: 'Convert any file to any format.',
  heroA: 'Any file.',
  heroB: 'Any format.',
  formatsNav: 'Formats',
  subtitle: 'Images, video, audio, documents, archives and 170+ formats. Everything happens in your browser: your files never leave your device.',
  drop: 'Drop files here',
  dropOr: 'or',
  browse: 'choose files',
  dropHint: 'You can also paste with Ctrl+V. No size limit, no sign-up.',
  dropActive: 'Release to add your files',
  convertTo: 'Convert to',
  chooseFormat: 'Choose format…',
  search: 'Search formats (e.g. pdf, mp3, png)',
  noMatch: 'No matching format',
  convert: 'Convert',
  convertAll: 'Convert all',
  allTo: 'Convert all to',
  download: 'Download',
  downloadAll: 'Download all (ZIP)',
  mergePdf: 'Merge into one PDF',
  clear: 'Clear list',
  remove: 'Remove',
  retry: 'Retry',
  cancel: 'Cancel',
  options: 'Options',
  detected: 'Detected as',
  changeFormat: 'Not right? Change the input format',
  via: 'via',
  direct: 'direct',
  steps: 'steps',
  waiting: 'Ready',
  queued: 'Queued',
  downloading: 'Downloading engine',
  converting: 'Converting',
  done: 'Done',
  error: 'Error',
  files: 'files',
  outputs: 'output files',
  noRoute: 'No conversion available for this file yet.',
  engineSize: 'first use downloads ~{n} MB, then works offline',
  privacy: 'Your files are processed locally with WebAssembly. Nothing is uploaded.',
  openSource: 'Open source',
  license: 'GPL-3.0 license',
  donate: 'Support the project',
  madeBy: 'An app by',
  formatsTitle: 'Supported formats',
  formatsCount: '{n} formats, thousands of combinations',
  howTitle: 'How it works',
  how1t: 'Add your files',
  how1: 'Drag, paste, pick, or share from another app on your phone.',
  how2t: 'Pick the target format',
  how2: 'JustConvert finds the best route, even through several steps (e.g. HEIC → PNG → PDF).',
  how3t: 'Download',
  how3: 'Conversion runs on your device. Works offline once the engines are cached.',
  install: 'Install app',
  theme: 'Toggle theme',
  language: 'Language',
  sharedFiles: 'Files received from share',
  readError: 'Could not read the file',
  cancelled: 'Cancelled',
  offlineReady: 'Ready to work offline',
  updateReady: 'A new version is available.',
  reload: 'Update',
} as const;

export type Key = keyof typeof en;

const it: Record<Key, string> = {
  tagline: 'Converti qualsiasi file in qualsiasi formato.',
  heroA: 'Qualsiasi file.',
  heroB: 'In qualsiasi formato.',
  formatsNav: 'Formati',
  subtitle: 'Immagini, video, audio, documenti, archivi e oltre 170 formati. Tutto avviene nel tuo browser: i file non lasciano mai il dispositivo.',
  drop: 'Trascina qui i file',
  dropOr: 'oppure',
  browse: 'scegli i file',
  dropHint: 'Puoi anche incollare con Ctrl+V. Nessun limite di dimensione, nessuna registrazione.',
  dropActive: 'Rilascia per aggiungere i file',
  convertTo: 'Converti in',
  chooseFormat: 'Scegli il formato…',
  search: 'Cerca formati (es. pdf, mp3, png)',
  noMatch: 'Nessun formato trovato',
  convert: 'Converti',
  convertAll: 'Converti tutti',
  allTo: 'Converti tutti in',
  download: 'Scarica',
  downloadAll: 'Scarica tutto (ZIP)',
  mergePdf: 'Unisci in un unico PDF',
  clear: 'Svuota lista',
  remove: 'Rimuovi',
  retry: 'Riprova',
  cancel: 'Annulla',
  options: 'Opzioni',
  detected: 'Rilevato come',
  changeFormat: 'Non è giusto? Cambia il formato di origine',
  via: 'via',
  direct: 'diretta',
  steps: 'passaggi',
  waiting: 'Pronto',
  queued: 'In coda',
  downloading: 'Download del motore',
  converting: 'Conversione',
  done: 'Fatto',
  error: 'Errore',
  files: 'file',
  outputs: 'file generati',
  noRoute: 'Nessuna conversione disponibile per questo file, per ora.',
  engineSize: 'al primo uso scarica ~{n} MB, poi funziona offline',
  privacy: 'I file vengono elaborati in locale con WebAssembly. Non viene caricato nulla.',
  openSource: 'Open source',
  license: 'licenza GPL-3.0',
  donate: 'Sostieni il progetto',
  madeBy: 'Una app di',
  formatsTitle: 'Formati supportati',
  formatsCount: '{n} formati, migliaia di combinazioni',
  howTitle: 'Come funziona',
  how1t: 'Aggiungi i file',
  how1: "Trascina, incolla, scegli o condividi da un'altra app sul telefono.",
  how2t: 'Scegli il formato',
  how2: 'JustConvert trova il percorso migliore, anche in più passaggi (es. HEIC → PNG → PDF).',
  how3t: 'Scarica',
  how3: 'La conversione avviene sul tuo dispositivo. Funziona offline una volta scaricati i motori.',
  install: 'Installa app',
  theme: 'Cambia tema',
  language: 'Lingua',
  sharedFiles: 'File ricevuti dalla condivisione',
  readError: 'Impossibile leggere il file',
  cancelled: 'Annullato',
  offlineReady: 'Pronto per funzionare offline',
  updateReady: 'È disponibile una nuova versione.',
  reload: 'Aggiorna',
};

const dict = { en, it };

export const CATEGORY_NAMES: Record<Category, Localized> = {
  image: { en: 'Images', it: 'Immagini' },
  video: { en: 'Video', it: 'Video' },
  audio: { en: 'Audio', it: 'Audio' },
  document: { en: 'Documents', it: 'Documenti' },
  ebook: { en: 'E-books', it: 'E-book' },
  spreadsheet: { en: 'Spreadsheets', it: 'Fogli di calcolo' },
  presentation: { en: 'Presentations', it: 'Presentazioni' },
  data: { en: 'Data & encoding', it: 'Dati e codifiche' },
  archive: { en: 'Archives', it: 'Archivi' },
  font: { en: 'Fonts', it: 'Font' },
  model: { en: '3D models', it: 'Modelli 3D' },
  subtitle: { en: 'Subtitles', it: 'Sottotitoli' },
  text: { en: 'Text', it: 'Testo' },
  other: { en: 'Other', it: 'Altro' },
};

export function detectLang(): Lang {
  try {
    const saved = localStorage.getItem('jc-lang');
    if (saved === 'it' || saved === 'en') return saved;
  } catch {
    /* storage blocked */
  }
  return navigator.language?.toLowerCase().startsWith('it') ? 'it' : 'en';
}

export function translator(lang: Lang) {
  return (key: Key, vars?: Record<string, string | number>) => {
    let s: string = dict[lang][key] ?? en[key];
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
    return s;
  };
}

export type T = ReturnType<typeof translator>;

export const I18nContext = createContext<{ lang: Lang; t: T; setLang(l: Lang): void }>({
  lang: 'en',
  t: translator('en'),
  setLang: () => {},
});

export const useI18n = () => useContext(I18nContext);
export const loc = (l: Localized | string, lang: Lang) => (typeof l === 'string' ? l : l[lang]);
