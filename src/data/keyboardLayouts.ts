export interface FidelRow {
  base: string;
  latin: string;
  orders: string[]; // 7 vowel orders: ä, u, i, a, e, ə, o
}

export const GEEZ_FIDEL_CONSONANTS: FidelRow[] = [
  { base: 'ሀ', latin: 'h', orders: ['ሀ', 'ሁ', 'ሂ', 'ሃ', 'ሄ', 'ህ', 'ሆ'] },
  { base: 'ለ', latin: 'l', orders: ['ለ', 'ሉ', 'ሊ', 'ላ', 'ሌ', 'ል', 'ሎ'] },
  { base: 'ሐ', latin: 'ḥ', orders: ['ሐ', 'ሑ', 'ሒ', 'ሓ', 'ሔ', 'ሕ', 'ሖ'] },
  { base: 'መ', latin: 'm', orders: ['መ', 'ሙ', 'ሚ', 'ማ', 'ሜ', 'ም', 'ሞ'] },
  { base: 'ሠ', latin: 'ś', orders: ['ሠ', 'ሡ', 'ሢ', 'ሣ', 'ሤ', 'ሥ', 'ሦ'] },
  { base: 'ረ', latin: 'r', orders: ['ረ', 'ሩ', 'ሪ', 'ራ', 'ሬ', 'ር', 'ሮ'] },
  { base: 'ሰ', latin: 's', orders: ['ሰ', 'ሱ', 'ሲ', 'ሳ', 'ሴ', 'ስ', 'ሶ'] },
  { base: 'ሸ', latin: 'sh', orders: ['ሸ', 'ሹ', 'ሺ', 'ሻ', 'ሼ', 'ሽ', 'ሾ'] },
  { base: 'ቀ', latin: 'q', orders: ['ቀ', 'ቁ', 'ቂ', 'ቃ', 'ቄ', 'ቅ', 'ቆ'] },
  { base: 'በ', latin: 'b', orders: ['በ', 'ቡ', 'ቢ', 'ባ', 'ቤ', 'ብ', 'ቦ'] },
  { base: 'ቨ', latin: 'v', orders: ['ቨ', 'ቩ', 'ቪ', 'ቫ', 'ቬ', 'ቭ', 'ቮ'] },
  { base: 'ተ', latin: 't', orders: ['ተ', 'ቱ', 'ቲ', 'ታ', 'ቴ', 'ት', 'ቶ'] },
  { base: 'ቸ', latin: 'ch', orders: ['ቸ', 'ቹ', 'ቺ', 'ቻ', 'ቼ', 'ች', 'ቾ'] },
  { base: 'ነ', latin: 'n', orders: ['ነ', 'ኑ', 'ኒ', 'ና', 'ኔ', 'ን', 'ኖ'] },
  { base: 'ኘ', latin: 'ñ', orders: ['ኘ', 'ኙ', 'ኚ', 'ኛ', 'ኜ', 'ኝ', 'ኞ'] },
  { base: 'አ', latin: 'a', orders: ['አ', 'ኡ', 'ኢ', 'ኣ', 'ኤ', 'እ', 'ኦ'] },
  { base: 'ከ', latin: 'k', orders: ['ከ', 'ኩ', 'ኪ', 'ካ', 'ኬ', 'ክ', 'ኮ'] },
  { base: 'ኸ', latin: 'kh', orders: ['ኸ', 'ኹ', 'ኺ', 'ኻ', 'ኼ', 'ኽ', 'ኾ'] },
  { base: 'ወ', latin: 'w', orders: ['ወ', 'ዉ', 'ዊ', 'ዋ', 'ዌ', 'ው', 'ዎ'] },
  { base: 'ዘ', latin: 'z', orders: ['ዘ', 'ዙ', 'ዚ', 'ዛ', 'ዜ', 'ዝ', 'ዞ'] },
  { base: 'ዠ', latin: 'zh', orders: ['ዠ', 'ዡ', 'ዢ', 'ዣ', 'ዤ', 'ዥ', 'ዦ'] },
  { base: 'የ', latin: 'y', orders: ['የ', 'ዩ', 'ዪ', 'ያ', 'ዬ', 'ይ', 'ዮ'] },
  { base: 'ደ', latin: 'd', orders: ['ደ', 'ዱ', 'ዲ', 'ዳ', 'ዴ', 'ድ', 'ዶ'] },
  { base: 'ጀ', latin: 'j', orders: ['ጀ', 'ጁ', 'ጂ', 'ጃ', 'ጄ', 'ጅ', 'ጆ'] },
  { base: 'ገ', latin: 'g', orders: ['ገ', 'ጉ', 'ጊ', 'ጋ', 'ጌ', 'ግ', 'ጎ'] },
  { base: 'ጠ', latin: 'ṭ', orders: ['ጠ', 'ጡ', 'ጢ', 'ጣ', 'ጤ', 'ጥ', 'ጦ'] },
  { base: 'ጨ', latin: 'č', orders: ['ጨ', 'ጩ', 'ጪ', 'ጫ', 'ጬ', 'ጭ', 'ጮ'] },
  { base: 'ጰ', latin: 'p̣', orders: ['ጰ', 'ጱ', 'ጲ', 'ጳ', 'ጴ', 'ጵ', 'ጶ'] },
  { base: 'ጸ', latin: 'ṣ', orders: ['ጸ', 'ጹ', 'ጺ', 'ጻ', 'ጼ', 'ጽ', 'ጾ'] },
  { base: 'ፈ', latin: 'f', orders: ['ፈ', 'ፉ', 'ፊ', 'ፋ', 'ፌ', 'ፍ', 'ፎ'] },
  { base: 'ፐ', latin: 'p', orders: ['ፐ', 'ፑ', 'ፒ', 'ፓ', 'ፔ', 'ፕ', 'ፖ'] },
];

export const TIGRINYA_EXTRA_CONSONANTS: FidelRow[] = [
  { base: 'ቐ', latin: 'qh', orders: ['ቐ', 'ቑ', 'ቒ', 'ቓ', 'ቔ', 'ቕ', 'ቖ'] },
  { base: 'ዐ', latin: 'ʿ', orders: ['ዐ', 'ዑ', 'ዒ', 'ዓ', 'ዔ', 'ዕ', 'ዖ'] },
];

export const ENGLISH_ROWS: string[][] = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.'],
];

export const OROMO_QUBEE_EXTRAS: string[] = ['aa', 'ee', 'ii', 'oo', 'uu', 'ch', 'dh', 'ny', 'ph', 'sh', 'ʼ'];

export const ARABIC_ROWS: string[][] = [
  ['ض', 'ص', 'ث', 'ق', 'ف', 'غ', 'ع', 'ه', 'خ', 'ح', 'ج'],
  ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك', 'ط'],
  ['ئ', 'ء', 'ؤ', 'ر', 'لا', 'ى', 'ة', 'و', 'ز', 'ظ', '؟'],
];

export const PREDICTIVE_WORDS: Record<string, string[]> = {
  en: ['hello', 'thank you', 'please', 'meeting', 'document', 'translate', 'welcome', 'good morning', 'how are you', 'schedule', 'important', 'international'],
  am: ['ሰላም', 'አመሰግናለሁ', 'እንዴት ነህ', 'እንዴት ነሽ', 'እባክህ', 'እሺ', 'መልካም ቀን', 'በጣም ጥሩ', 'ኢትዮጵያ', 'ሥራ', 'ቤት', 'ውሃ'],
  ti: ['ሰላም', 'የቐንየለይ', 'ከመይ ኣለኻ', 'በጃኻ', 'ጽቡቕ', 'መዓልቲ', 'ሓገዝ', 'ትግርኛ'],
  om: ['Akkam', 'Galatoomi', 'Nagaa', 'Bishaan', 'Nyaata', 'Oromiyaa', 'Gaarii', 'Baga nagaan dhuftan', 'Hojii'],
  ar: ['مرحبا', 'شكرا', 'من فضلك', 'صباح الخير', 'كيف حالك', 'أهلا وسهلا', 'ممتاز', 'عمل'],
};

export const COMMON_EMOJIS = ['😊', '🙏', '👋', '❤️', '✨', '🌍', '🎤', '📄', '✅', '👏', '🤝', '💡'];

export const AUTO_CORRECTIONS: Record<string, string> = {
  teh: 'the',
  recieve: 'receive',
  seperate: 'separate',
  thnak: 'thank',
  helpo: 'hello',
  languge: 'language',
  transalte: 'translate',
};
