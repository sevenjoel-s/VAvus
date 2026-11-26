export interface OfflineDictionaryEntry {
  word: string;
  translation: string;
  phonetic: string;
  partOfSpeech: string;
  definition: string;
  example: string;
}

export interface OfflinePackDefinition {
  id: string;
  code: string;
  name: string;
  nativeName: string;
  version: string;
  sizeKb: number;
  entries: OfflineDictionaryEntry[];
}

export const OFFLINE_LANGUAGE_PACKS: OfflinePackDefinition[] = [
  {
    id: 'pack-am',
    code: 'am',
    name: 'Amharic',
    nativeName: 'አማርኛ',
    version: '2026.1',
    sizeKb: 420,
    entries: [
      { word: 'ሰላም', translation: 'Hello / Peace', phonetic: 'selam', partOfSpeech: 'noun / interjection', definition: 'Greeting or state of peace and harmony.', example: 'ሰላም፣ እንዴት ነህ? — Hello, how are you?' },
      { word: 'አመሰግናለሁ', translation: 'Thank you', phonetic: 'ameseginalehu', partOfSpeech: 'verb', definition: 'Expression of gratitude.', example: 'በጣም አመሰግናለሁ። — Thank you very much.' },
      { word: 'እባክህ', translation: 'Please (m.)', phonetic: 'ibakih', partOfSpeech: 'adverb', definition: 'Polite request addressed to a male.', example: 'እባክህ ውሃ ስጠኝ። — Please give me water.' },
      { word: 'እሺ', translation: 'Okay / Yes', phonetic: 'ishi', partOfSpeech: 'interjection', definition: 'Agreement or acknowledgement.', example: 'እሺ፣ አሁን እንሂድ። — Okay, let us go now.' },
      { word: 'ውሃ', translation: 'Water', phonetic: 'wuha', partOfSpeech: 'noun', definition: 'Clear drinking liquid.', example: 'ቀዝቃዛ ውሃ እፈልጋለሁ። — I want cold water.' },
      { word: 'ምግብ', translation: 'Food / Meal', phonetic: 'migib', partOfSpeech: 'noun', definition: 'Nourishment eaten during meals.', example: 'ምግቡ በጣም ጣፋጭ ነው። — The food is very delicious.' },
      { word: 'ቤት', translation: 'House / Home', phonetic: 'bet', partOfSpeech: 'noun', definition: 'Dwelling or building.', example: 'ወደ ቤት እየሄድኩ ነው። — I am going home.' },
      { word: 'መጽሐፍ', translation: 'Book', phonetic: 'metshaf', partOfSpeech: 'noun', definition: 'Written or printed work.', example: 'አዲስ መጽሐፍ እያነበብኩ ነው። — I am reading a new book.' },
      { word: 'ሥራ', translation: 'Work / Job', phonetic: 'sira', partOfSpeech: 'noun', definition: 'Employment or task.', example: 'ዛሬ ብዙ ሥራ አለኝ። — I have a lot of work today.' },
      { word: 'ፍቅር', translation: 'Love', phonetic: 'fikir', partOfSpeech: 'noun', definition: 'Deep affection or care.', example: 'ፍቅር እና ሰላም ይሁን። — Let there be love and peace.' },
    ],
  },
  {
    id: 'pack-om',
    code: 'om',
    name: 'Afaan Oromo',
    nativeName: 'Afaan Oromoo',
    version: '2026.1',
    sizeKb: 380,
    entries: [
      { word: 'Akkam', translation: 'How are you? / Hello', phonetic: 'akkam', partOfSpeech: 'interjection', definition: 'Standard friendly greeting.', example: 'Akkam jirta? — How are you doing?' },
      { word: 'Galatoomi', translation: 'Thank you', phonetic: 'galatoomi', partOfSpeech: 'verb', definition: 'Expression of appreciation.', example: 'Baayʼee galatoomi! — Thank you very much!' },
      { word: 'Nagaa', translation: 'Peace / Fine', phonetic: 'nagaa', partOfSpeech: 'noun', definition: 'Peace, health, and well-being.', example: 'Nagaan bultee? — Did you spend the night in peace?' },
      { word: 'Bishaan', translation: 'Water', phonetic: 'bishaan', partOfSpeech: 'noun', definition: 'Water for drinking or washing.', example: 'Bishaan dhuguu barbaada. — I want to drink water.' },
      { word: 'Nyaata', translation: 'Food', phonetic: 'nyaata', partOfSpeech: 'noun', definition: 'Meal or food item.', example: 'Nyaanni kun baayʼee miʼaawaadha. — This food is very tasty.' },
      { word: 'Mana', translation: 'House / Home', phonetic: 'mana', partOfSpeech: 'noun', definition: 'Residence or building.', example: 'Mana barumsaa deemaan jira. — I am going to school.' },
      { word: 'Kitaaba', translation: 'Book', phonetic: 'kitaaba', partOfSpeech: 'noun', definition: 'Printed or digital book.', example: 'Kitaaba kana dubbisi. — Read this book.' },
      { word: 'Hojii', translation: 'Work / Task', phonetic: 'hojii', partOfSpeech: 'noun', definition: 'Occupation or labor.', example: 'Hojii gaarii hojjechaa jirta. — You are doing good work.' },
    ],
  },
  {
    id: 'pack-ti',
    code: 'ti',
    name: 'Tigrinya',
    nativeName: 'ትግርኛ',
    version: '2026.1',
    sizeKb: 360,
    entries: [
      { word: 'ሰላም', translation: 'Hello / Peace', phonetic: 'selam', partOfSpeech: 'noun', definition: 'Greeting of peace.', example: 'ሰላም ከመይ ኣለኻ? — Hello, how are you (m.)?' },
      { word: 'የቐንየለይ', translation: 'Thank you', phonetic: 'yeqenyeley', partOfSpeech: 'verb', definition: 'Polite expression of thanks.', example: 'ብጣዕሚ የቐንየለይ። — Thank you very much.' },
      { word: 'በጃኻ', translation: 'Please (m.)', phonetic: 'bejakha', partOfSpeech: 'adverb', definition: 'Polite request.', example: 'በጃኻ ሓግዘኒ። — Please help me.' },
      { word: 'ማይ', translation: 'Water', phonetic: 'may', partOfSpeech: 'noun', definition: 'Water.', example: 'ዝሑል ማይ ይደሊ ኣለኹ። — I want cold water.' },
      { word: 'ገዛ', translation: 'House / Home', phonetic: 'geza', partOfSpeech: 'noun', definition: 'Home or house.', example: 'ናብ ገዛይ ይኸይድ ኣለኹ። — I am going to my house.' },
      { word: 'መጽሓፍ', translation: 'Book', phonetic: 'metshaf', partOfSpeech: 'noun', definition: 'Book.', example: 'ጽቡቕ መጽሓፍ እዩ። — It is a good book.' },
    ],
  },
  {
    id: 'pack-en',
    code: 'en',
    name: 'English',
    nativeName: 'English',
    version: '2026.1',
    sizeKb: 510,
    entries: [
      { word: 'Collaborate', translation: 'To work jointly with others', phonetic: '/kəˈlæb.ə.reɪt/', partOfSpeech: 'verb', definition: 'Work jointly on an activity or project.', example: 'Teams across continents collaborate seamlessly using VAvus.' },
      { word: 'Articulate', translation: 'Fluent and clear in speech', phonetic: '/ɑːrˈtɪk.jə.lət/', partOfSpeech: 'adjective', definition: 'Having the ability to speak fluently and coherently.', example: 'She delivered an articulate presentation to international partners.' },
      { word: 'Resilient', translation: 'Able to recover quickly', phonetic: '/rɪˈzɪl.jənt/', partOfSpeech: 'adjective', definition: 'Able to withstand or recover quickly from difficult conditions.', example: 'Offline caching makes the app resilient in low-connectivity regions.' },
      { word: 'Synthesis', translation: 'Combination into a coherent whole', phonetic: '/ˈsɪn.θə.sɪs/', partOfSpeech: 'noun', definition: 'The combination of ideas to form a theory or system.', example: 'Speech synthesis converts translated text into natural spoken audio.' },
    ],
  },
  {
    id: 'pack-ar',
    code: 'ar',
    name: 'Arabic',
    nativeName: 'العربية',
    version: '2026.1',
    sizeKb: 460,
    entries: [
      { word: 'مرحبا', translation: 'Hello', phonetic: 'marhaban', partOfSpeech: 'interjection', definition: 'Warm greeting.', example: 'مرحبا بكم في فافوس — Welcome to VAvus.' },
      { word: 'شكرا', translation: 'Thank you', phonetic: 'shukran', partOfSpeech: 'noun', definition: 'Expression of gratitude.', example: 'شكرا جزيلا على مساعدتك — Thank you very much for your help.' },
      { word: 'من فضلك', translation: 'Please', phonetic: 'min fadlik', partOfSpeech: 'phrase', definition: 'Polite request.', example: 'ساعدني من فضلك — Help me, please.' },
      { word: 'كتاب', translation: 'Book', phonetic: 'kitab', partOfSpeech: 'noun', definition: 'Written volume or book.', example: 'أقرأ كتابا جديدا — I am reading a new book.' },
    ],
  },
  {
    id: 'pack-fr',
    code: 'fr',
    name: 'French',
    nativeName: 'Français',
    version: '2026.1',
    sizeKb: 440,
    entries: [
      { word: 'Bonjour', translation: 'Hello / Good morning', phonetic: '/bɔ̃.ʒuʁ/', partOfSpeech: 'interjection', definition: 'Standard daytime greeting.', example: 'Bonjour, comment allez-vous ? — Hello, how are you?' },
      { word: 'Merci', translation: 'Thank you', phonetic: '/mɛʁ.si/', partOfSpeech: 'interjection', definition: 'Expression of thanks.', example: 'Merci beaucoup pour votre aide. — Thank you very much for your help.' },
      { word: 'Comprendre', translation: 'To understand', phonetic: '/kɔ̃.pʁɑ̃dʁ/', partOfSpeech: 'verb', definition: 'Grasp the meaning of words or ideas.', example: 'Je veux comprendre cette langue. — I want to understand this language.' },
    ],
  },
  {
    id: 'pack-sw',
    code: 'sw',
    name: 'Swahili',
    nativeName: 'Kiswahili',
    version: '2026.1',
    sizeKb: 350,
    entries: [
      { word: 'Habari', translation: 'Hello / News', phonetic: 'ha-ba-ri', partOfSpeech: 'noun', definition: 'Common greeting asking how someone is.', example: 'Habari za asubuhi? — Good morning?' },
      { word: 'Asante', translation: 'Thank you', phonetic: 'a-san-te', partOfSpeech: 'interjection', definition: 'Expression of gratitude.', example: 'Asante sana rafiki yangu. — Thank you very much my friend.' },
      { word: 'Karibu', translation: 'Welcome', phonetic: 'ka-ri-bu', partOfSpeech: 'interjection', definition: 'Welcoming someone or saying you are welcome.', example: 'Karibu sana nyumbani. — You are very welcome home.' },
    ],
  },
  {
    id: 'pack-es',
    code: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    version: '2026.1',
    sizeKb: 430,
    entries: [
      { word: 'Hola', translation: 'Hello', phonetic: '/ˈo.la/', partOfSpeech: 'interjection', definition: 'Standard greeting.', example: 'Hola, ¿cómo estás? — Hello, how are you?' },
      { word: 'Gracias', translation: 'Thank you', phonetic: '/ˈɡɾa.θjas/', partOfSpeech: 'interjection', definition: 'Expression of gratitude.', example: 'Muchas gracias por tu tiempo. — Thank you very much for your time.' },
      { word: 'Idioma', translation: 'Language', phonetic: '/iˈðjo.ma/', partOfSpeech: 'noun', definition: 'Spoken or written language.', example: 'Hablo tres idiomas. — I speak three languages.' },
    ],
  },
];
