export type VoiceName =
  | 'Charon'
  | 'Orus'
  | 'Fenrir'
  | 'Algenib'
  | 'Rasalgethi'
  | 'Iapetus'
  | 'Schedar'
  | 'Alnilam'
  | 'Zephyr'
  | 'Kore'
  | 'Sulafat'
  | 'Vindemiatrix'
  | 'Despina'
  | 'Aoede'
  | 'Gacrux'
  | 'Puck'
  | 'Leda'
  | 'Sadachbia'
  | 'Autonoe'
  | 'Laomedeia'
  | 'Callirrhoe'
  | 'Umbriel'
  | 'Enceladus'
  | 'Erinome'
  | 'Algieba'
  | 'Achernar'
  | 'Pulcherrima'
  | 'Achird'
  | 'Zubenelgenubi'
  | 'Sadaltager';

export type VoiceCategory =
  | 'Berwibawa & Dalam'
  | 'Hangat & Emosional'
  | 'Ekspresif & Muda'
  | 'Misterius & Karakter Khusus';

export type TtsModel =
  | 'gemini-3.8-flash-lite-tts'
  | 'gemini-3.8-flash-tts'
  | 'gemini-3.1-flash-tts-preview'
  | 'gemini-2.5-flash-preview-tts'
  | 'gemini-2.5-pro-preview-tts';

export interface VoiceOption {
  id: VoiceName;
  label: string;
  category: VoiceCategory;
  character: string;
}

export const VOICE_CATEGORIES: VoiceCategory[] = [
  'Berwibawa & Dalam',
  'Hangat & Emosional',
  'Ekspresif & Muda',
  'Misterius & Karakter Khusus',
];

export const VOICE_OPTIONS: VoiceOption[] = [
  // Berwibawa & Dalam
  {
    id: 'Charon',
    label: 'Charon',
    category: 'Berwibawa & Dalam',
    character: 'Dalam, tenang, berwibawa untuk narasi dokumenter & sinematik',
  },
  {
    id: 'Orus',
    label: 'Orus',
    category: 'Berwibawa & Dalam',
    character: 'Tegas, mantap, kuat untuk kalimat kunci & penutup',
  },
  {
    id: 'Fenrir',
    label: 'Fenrir',
    category: 'Berwibawa & Dalam',
    character: 'Dramatis, penuh tenaga, intens untuk adegan klimaks',
  },
  {
    id: 'Algenib',
    label: 'Algenib',
    category: 'Berwibawa & Dalam',
    character: 'Berat, bertekstur serak halus, berkarakter matang',
  },
  {
    id: 'Rasalgethi',
    label: 'Rasalgethi',
    category: 'Berwibawa & Dalam',
    character: 'Informatif, terukur, lugas seperti penyiar profesional',
  },
  {
    id: 'Iapetus',
    label: 'Iapetus',
    category: 'Berwibawa & Dalam',
    character: 'Jelas, bersahaja, alami untuk narasi cerita panjang',
  },
  {
    id: 'Schedar',
    label: 'Schedar',
    category: 'Berwibawa & Dalam',
    character: 'Stabil, datar terkontrol, rapi dan konsisten',
  },
  {
    id: 'Alnilam',
    label: 'Alnilam',
    category: 'Berwibawa & Dalam',
    character: 'Solid, tegas, berwibawa di rentang nada menengah-rendah',
  },

  // Hangat & Emosional
  {
    id: 'Zephyr',
    label: 'Zephyr',
    category: 'Hangat & Emosional',
    character: 'Hangat, cerah, terasa akrab dan menenangkan',
  },
  {
    id: 'Kore',
    label: 'Kore',
    category: 'Hangat & Emosional',
    character: 'Jernih, artikulatif, seimbang dan mudah diikuti',
  },
  {
    id: 'Sulafat',
    label: 'Sulafat',
    category: 'Hangat & Emosional',
    character: 'Ramah, lembut, menyentuh hati untuk momen emosional',
  },
  {
    id: 'Vindemiatrix',
    label: 'Vindemiatrix',
    category: 'Hangat & Emosional',
    character: 'Tenang, lembut, bernuansa kontemplatif & puitis',
  },
  {
    id: 'Despina',
    label: 'Despina',
    category: 'Hangat & Emosional',
    character: 'Halus, mengalir mulus, nyaman didengar dalam durasi panjang',
  },
  {
    id: 'Aoede',
    label: 'Aoede',
    category: 'Hangat & Emosional',
    character: 'Ringan, mengalir alami, memikat sebagai pembuka cerita',
  },
  {
    id: 'Gacrux',
    label: 'Gacrux',
    category: 'Hangat & Emosional',
    character: 'Matang, bijak, cocok untuk sudut pandang tokoh senior',
  },

  // Ekspresif & Muda
  {
    id: 'Puck',
    label: 'Puck',
    category: 'Ekspresif & Muda',
    character: 'Lincah, ekspresif, penuh dinamika cerita',
  },
  {
    id: 'Leda',
    label: 'Leda',
    category: 'Ekspresif & Muda',
    character: 'Muda, segar, penuh rasa ingin tahu',
  },
  {
    id: 'Sadachbia',
    label: 'Sadachbia',
    category: 'Ekspresif & Muda',
    character: 'Hidup, antusias, ritme cepat dan bertenaga',
  },
  {
    id: 'Autonoe',
    label: 'Autonoe',
    category: 'Ekspresif & Muda',
    character: 'Cerah, optimistis, jernih di nada tinggi',
  },
  {
    id: 'Laomedeia',
    label: 'Laomedeia',
    category: 'Ekspresif & Muda',
    character: 'Ceria, natural, ritme percakapan ringan',
  },
  {
    id: 'Callirrhoe',
    label: 'Callirrhoe',
    category: 'Ekspresif & Muda',
    character: 'Santai, bersahabat, gaya bertutur kasual',
  },

  // Misterius & Karakter Khusus
  {
    id: 'Umbriel',
    label: 'Umbriel',
    category: 'Misterius & Karakter Khusus',
    character: 'Santai namun misterius, bernada rendah yang menghanyutkan',
  },
  {
    id: 'Enceladus',
    label: 'Enceladus',
    category: 'Misterius & Karakter Khusus',
    character: 'Berbisik halus (breathy), intim untuk monolog batin & hook',
  },
  {
    id: 'Erinome',
    label: 'Erinome',
    category: 'Misterius & Karakter Khusus',
    character: 'Jernih, tajam, presisi artikulasi tinggi',
  },
  {
    id: 'Algieba',
    label: 'Algieba',
    category: 'Misterius & Karakter Khusus',
    character: 'Halus, elegan, berkelas untuk narasi reflektif',
  },
  {
    id: 'Achernar',
    label: 'Achernar',
    category: 'Misterius & Karakter Khusus',
    character: 'Lembut, ringan, cocok untuk kalimat perenungan',
  },
  {
    id: 'Pulcherrima',
    label: 'Pulcherrima',
    category: 'Misterius & Karakter Khusus',
    character: 'Tegas ke depan, dramatis untuk perubahan suasana',
  },
  {
    id: 'Achird',
    label: 'Achird',
    category: 'Misterius & Karakter Khusus',
    character: 'Ramah, jujur, cocok untuk narasi sudut pandang pertama',
  },
  {
    id: 'Zubenelgenubi',
    label: 'Zubenelgenubi',
    category: 'Misterius & Karakter Khusus',
    character: 'Kasual, membumi, terasa sangat natural seperti obrolan',
  },
  {
    id: 'Sadaltager',
    label: 'Sadaltager',
    category: 'Misterius & Karakter Khusus',
    character: 'Tenang, cerdas, berwibawa tanpa terdengar kaku',
  },
];

export interface ModelOption {
  id: TtsModel;
  label: string;
  shortLabel: string;
  summary: string;
}

export const MODEL_OPTIONS: ModelOption[] = [
  {
    id: 'gemini-3.8-flash-lite-tts',
    label: 'Gemini 3.8 Flash Lite TTS',
    shortLabel: '3.8 Flash Lite',
    summary: 'Cepat & efisien dengan kontrol arahan gaya suara (speechMetadata)',
  },
  {
    id: 'gemini-3.8-flash-tts',
    label: 'Gemini 3.8 Flash TTS (Ekspresif)',
    shortLabel: '3.8 Flash',
    summary: 'Flagship desain suara & ekspresi mendalam (mendukung <breath>, <gasp>)',
  },
  {
    id: 'gemini-3.1-flash-tts-preview',
    label: 'Gemini 3.1 Flash TTS Preview',
    shortLabel: '3.1 Flash Preview',
    summary: 'Generasi 3.1 dengan warna artikulasi dan ritme berbeda',
  },
  {
    id: 'gemini-2.5-flash-preview-tts',
    label: 'Gemini 2.5 Flash TTS',
    shortLabel: '2.5 Flash',
    summary: 'Model klasik cepat dengan intonasi netral yang stabil',
  },
  {
    id: 'gemini-2.5-pro-preview-tts',
    label: 'Gemini 2.5 Pro TTS (Pro / Kuota Khusus)',
    shortLabel: '2.5 Pro',
    summary: 'Fidelitas studio tinggi untuk narasi kompleks (memerlukan kuota berbayar)',
  },
];

export interface SceneItem {
  id: string;
  order: number;
  title: string;
  startSec: number;
  endSec: number;
  text: string;
  style: string;
  voiceOverride: VoiceName | 'global';
  // Runtime / cached audio state
  audioBase64?: string;
  durationSeconds?: number;
  peaks?: number[];
  generatedWith?: {
    voiceName: VoiceName;
    model: TtsModel;
    text: string;
    style: string;
  };
}

export const INITIAL_SCENES: SceneItem[] = [
  {
    id: 'scene-1',
    order: 1,
    title: 'Hook',
    startSec: 0,
    endSec: 6,
    text: 'Bagaimana jika semua orang bisa membaca pikiran satu sama lain?',
    style: 'Intim, penuh rasa ingin tahu, tempo tenang untuk membuka cerita',
    voiceOverride: 'global',
  },
  {
    id: 'scene-2',
    order: 2,
    title: 'Kejadian Aneh',
    startSec: 6,
    endSec: 15,
    text: 'Suatu pagi, sesuatu yang mustahil terjadi. Semua orang tiba-tiba bisa mendengar isi pikiran orang lain.',
    style: 'Naratif tenang namun terasa ganjil dan misterius',
    voiceOverride: 'global',
  },
  {
    id: 'scene-3',
    order: 3,
    title: 'Rahasia Terbongkar',
    startSec: 15,
    endSec: 28,
    text: 'Bos memuji karyawannya, tapi pikirannya berkata lain. Rahasia kecil pun mulai terbongkar. Tak ada kata-kata yang bisa menyembunyikan isi hati.',
    style: 'Ironis, sedikit tegang dengan penekanan pada kontras ucapan dan batin',
    voiceOverride: 'global',
  },
  {
    id: 'scene-4',
    order: 4,
    title: 'Dunia Menjadi Kacau',
    startSec: 28,
    endSec: 40,
    text: 'Awalnya dunia terasa lebih jujur. Tapi tanpa privasi, semua pikiran saling bertabrakan. Kota pun berubah menjadi kekacauan.',
    style: 'Mendesak, intensitas dramatis meningkat hingga klimaks ketegangan',
    voiceOverride: 'global',
  },
  {
    id: 'scene-5',
    order: 5,
    title: 'Momen Emosional',
    startSec: 40,
    endSec: 52,
    text: 'Di tengah keributan, ia mendengar pikiran seorang tua. Terkadang, kita tak butuh orang yang membaca pikiran. Kita butuh seseorang yang mau memahami perasaan.',
    style: 'Lembut, tulus, penuh empati, tempo melambat yang menyentuh hati',
    voiceOverride: 'global',
  },
  {
    id: 'scene-6',
    order: 6,
    title: 'Penutup',
    startSec: 52,
    endSec: 60,
    text: 'Kalau semua orang bisa membaca pikiranmu, apakah kamu masih berani menjadi dirimu sendiri?',
    style: 'Reflektif, hening, meninggalkan pertanyaan menggantung yang kuat',
    voiceOverride: 'global',
  },
];
