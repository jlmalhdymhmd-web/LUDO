export type Language = 'ar' | 'en';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type ThemeMode = 'dark' | 'light';

export type DiceSkinId = 'ivory_classic' | 'obsidian_gold' | 'ruby_crystal' | 'emerald_neon';
export type TokenStyleId = 'royal_pawn' | 'crystal_crown' | 'cyber_prism' | 'golden_knight';
export type BoardThemeId = 'walnut_gold' | 'obsidian_marble' | 'jade_imperial' | 'midnight_neon';
export type FrameId = 'none' | 'bronze_ring' | 'gold_filigree' | 'emerald_crest' | 'diamond_halo';

export interface ShopItem {
  id: string;
  category: 'dice' | 'token' | 'board' | 'avatar' | 'frame';
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  priceCoins: number;
  priceGems: number;
  previewColor: string;
  accentColor: string;
  imageUrl?: string;
}

export interface AvatarDef {
  id: string;
  nameAr: string;
  nameEn: string;
  imageUrl?: string;
  gradient: string;
  monogram: string;
  priceCoins: number;
  priceGems: number;
}

export const AVATARS: AvatarDef[] = [
  {
    id: 'royal_falcon',
    nameAr: 'الصقر الملكي',
    nameEn: 'Royal Falcon',
    imageUrl: '/src/assets/images/avatar_royal_falcon_1795871060806.jpg',
    gradient: 'from-amber-500 to-slate-900',
    monogram: 'RF',
    priceCoins: 0,
    priceGems: 0,
  },
  {
    id: 'emerald_queen',
    nameAr: 'ملكة الزمرد',
    nameEn: 'Emerald Strategist',
    imageUrl: '/src/assets/images/avatar_emerald_queen_1795871060565.jpg',
    gradient: 'from-emerald-500 to-zinc-900',
    monogram: 'EQ',
    priceCoins: 0,
    priceGems: 0,
  },
  {
    id: 'cyber_knight',
    nameAr: 'فارس الياقوت',
    nameEn: 'Sapphire Knight',
    imageUrl: '/src/assets/images/avatar_cyber_knight_1795871060570.jpg',
    gradient: 'from-sky-500 to-slate-900',
    monogram: 'SK',
    priceCoins: 450,
    priceGems: 0,
  },
  {
    id: 'desert_phoenix',
    nameAr: 'عنقاء الصحراء',
    nameEn: 'Desert Phoenix',
    imageUrl: '/src/assets/images/avatar_desert_phoenix_1795871062098.jpg',
    gradient: 'from-orange-500 to-rose-900',
    monogram: 'DP',
    priceCoins: 0,
    priceGems: 25,
  },
  {
    id: 'crimson_lion',
    nameAr: 'أسد الياقوت',
    nameEn: 'Crimson Lion',
    gradient: 'from-rose-600 to-amber-700',
    monogram: 'CL',
    priceCoins: 300,
    priceGems: 0,
  },
  {
    id: 'onyx_mage',
    nameAr: 'ساحر العقيق',
    nameEn: 'Onyx Tactician',
    gradient: 'from-indigo-600 to-zinc-900',
    monogram: 'OT',
    priceCoins: 600,
    priceGems: 0,
  },
];

export const SHOP_ITEMS: ShopItem[] = [
  // Dice Skins
  {
    id: 'ivory_classic',
    category: 'dice',
    nameAr: 'نرد العاج الكلاسيكي',
    nameEn: 'Ivory Classic Dice',
    descAr: 'عاج مصقول بنقاط أونيكس غائرة',
    descEn: 'Polished ivory with recessed onyx pips',
    priceCoins: 0,
    priceGems: 0,
    previewColor: '#f5f0e6',
    accentColor: '#1e1b18',
  },
  {
    id: 'obsidian_gold',
    category: 'dice',
    nameAr: 'نرد الأوبسيديان الذهبي',
    nameEn: 'Obsidian Gold Dice',
    descAr: 'حجر أسود مطفي مطعم بالذهب عيار 24',
    descEn: 'Matte obsidian inlaid with brushed 24k gold',
    priceCoins: 500,
    priceGems: 0,
    previewColor: '#18181b',
    accentColor: '#f59e0b',
  },
  {
    id: 'ruby_crystal',
    category: 'dice',
    nameAr: 'نرد الياقوت الكريستالي',
    nameEn: 'Ruby Crystal Dice',
    descAr: 'زجاج ياقوتي شفاف بنقاط بلاتينية',
    descEn: 'Translucent ruby crystal with platinum pips',
    priceCoins: 900,
    priceGems: 0,
    previewColor: '#be123c',
    accentColor: '#fde68a',
  },
  {
    id: 'emerald_neon',
    category: 'dice',
    nameAr: 'نرد الزمرد المضيء',
    nameEn: 'Emerald Prism Dice',
    descAr: 'زمرد لامع بتوهج أخضر ملكي',
    descEn: 'Luminous emerald core with crisp jade pips',
    priceCoins: 0,
    priceGems: 30,
    previewColor: '#059669',
    accentColor: '#a7f3d0',
  },

  // Token Styles
  {
    id: 'royal_pawn',
    category: 'token',
    nameAr: 'أحجار البيدق الملكي',
    nameEn: 'Royal Pawn Set',
    descAr: 'تصميم خشبي مصقول بطوق معدني',
    descEn: 'Sculpted lathe pawn with brushed metal collar',
    priceCoins: 0,
    priceGems: 0,
    previewColor: '#d97706',
    accentColor: '#fef3c7',
  },
  {
    id: 'crystal_crown',
    category: 'token',
    nameAr: 'أحجار التاج الكريستالي',
    nameEn: 'Crystal Crown Set',
    descAr: 'قاعدة ذهبية متوجة بجوهرة متعددة الأوجه',
    descEn: 'Gold base crowned with faceted crystal gem',
    priceCoins: 650,
    priceGems: 0,
    previewColor: '#0284c7',
    accentColor: '#bae6fd',
  },
  {
    id: 'cyber_prism',
    category: 'token',
    nameAr: 'أحجار المنشور الهندسي',
    nameEn: 'Geometric Prism Set',
    descAr: 'منشور سداسي معدني بحواف مضيئة',
    descEn: 'Anodized hexagonal prism with luminous ring',
    priceCoins: 1100,
    priceGems: 0,
    previewColor: '#7c3aed',
    accentColor: '#ddd6fe',
  },
  {
    id: 'golden_knight',
    category: 'token',
    nameAr: 'أحجار الفارس الذهبي',
    nameEn: 'Golden Knight Set',
    descAr: 'درع ملكي بطبقات ذهبية مصقولة',
    descEn: 'Layered brushed gold crest finial tokens',
    priceCoins: 0,
    priceGems: 40,
    previewColor: '#b45309',
    accentColor: '#fde047',
  },

  // Board Themes
  {
    id: 'walnut_gold',
    category: 'board',
    nameAr: 'رقعة الجوز والذهب',
    nameEn: 'Royal Walnut & Gold',
    descAr: 'خشب جوز فاخر مطعم بالرخام والنحاس',
    descEn: 'Hand-rubbed walnut frame with inlaid marble & brass',
    priceCoins: 0,
    priceGems: 0,
    previewColor: '#452719',
    accentColor: '#d97706',
  },
  {
    id: 'obsidian_marble',
    category: 'board',
    nameAr: 'رقعة الرخام الأسود',
    nameEn: 'Obsidian Marble Salon',
    descAr: 'رخام أسود ملكي بعروق ذهبية لامعة',
    descEn: 'Deep obsidian stone veined with warm gold',
    priceCoins: 800,
    priceGems: 0,
    previewColor: '#18181b',
    accentColor: '#fbbf24',
  },
  {
    id: 'jade_imperial',
    category: 'board',
    nameAr: 'رقعة اليشم الإمبراطوري',
    nameEn: 'Imperial Jade Board',
    descAr: 'يشم زمردي فاخر وإطار من العاج',
    descEn: 'Polished emerald jade slab with ivory trim',
    priceCoins: 1200,
    priceGems: 0,
    previewColor: '#064e3b',
    accentColor: '#6ee7b7',
  },
  {
    id: 'midnight_neon',
    category: 'board',
    nameAr: 'رقعة أرينا منتصف الليل',
    nameEn: 'Midnight Arena',
    descAr: 'تيتانيوم داكن بمسارات مضيئة عصرية',
    descEn: 'Brushed titanium deck with illuminated tracks',
    priceCoins: 0,
    priceGems: 50,
    previewColor: '#0f172a',
    accentColor: '#38bdf8',
  },

  // Profile Frames
  {
    id: 'none',
    category: 'frame',
    nameAr: 'بدون إطار',
    nameEn: 'Clean Rim',
    descAr: 'إطار بسيط أنيق',
    descEn: 'Minimal clean profile rim',
    priceCoins: 0,
    priceGems: 0,
    previewColor: '#52525b',
    accentColor: '#a1a1aa',
  },
  {
    id: 'bronze_ring',
    category: 'frame',
    nameAr: 'إطار البرونز المنقوش',
    nameEn: 'Engraved Bronze Frame',
    descAr: 'طوق برونزي كلاسيكي',
    descEn: 'Warm hammered bronze border',
    priceCoins: 250,
    priceGems: 0,
    previewColor: '#92400e',
    accentColor: '#f59e0b',
  },
  {
    id: 'gold_filigree',
    category: 'frame',
    nameAr: 'إطار الذهب الملكي',
    nameEn: 'Royal Gold Filigree',
    descAr: 'ذهب خالص يليق بأبطال البطولات',
    descEn: 'Double-ringed tournament champion gold',
    priceCoins: 750,
    priceGems: 0,
    previewColor: '#d97706',
    accentColor: '#fde047',
  },
  {
    id: 'emerald_crest',
    category: 'frame',
    nameAr: 'إطار الزمرد النبيل',
    nameEn: 'Noble Emerald Frame',
    descAr: 'زخرفة زمردية متألقة',
    descEn: 'Faceted emerald and platinum bezel',
    priceCoins: 0,
    priceGems: 20,
    previewColor: '#059669',
    accentColor: '#6ee7b7',
  },
  {
    id: 'diamond_halo',
    category: 'frame',
    nameAr: 'إطار الهالة الماسية',
    nameEn: 'Diamond Halo Frame',
    descAr: 'أرقى إطار لأعلى اللاعبين تصنيفاً',
    descEn: 'Prismatic diamond bezel for grandmasters',
    priceCoins: 0,
    priceGems: 60,
    previewColor: '#0284c7',
    accentColor: '#e0f2fe',
  },
];

export interface TitleDef {
  id: string;
  nameAr: string;
  nameEn: string;
  reqWins: number;
}

export const TITLES: TitleDef[] = [
  { id: 'challenger', nameAr: 'المتحدي الصاعد', nameEn: 'Rising Challenger', reqWins: 0 },
  { id: 'tactician', nameAr: 'سيد التكتيك', nameEn: 'Board Tactician', reqWins: 3 },
  { id: 'falcon_ace', nameAr: 'قناص الأحجار', nameEn: 'Token Hunter', reqWins: 10 },
  { id: 'royal_grandmaster', nameAr: 'الأستاذ الملكي', nameEn: 'Royal Grandmaster', reqWins: 25 },
];

export interface BadgeDef {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
}

export const BADGES: BadgeDef[] = [
  { id: 'first_win', nameAr: 'أول انتصار', nameEn: 'First Victory', descAr: 'اربح مباراتك الأولى', descEn: 'Win your first match' },
  { id: 'capturer', nameAr: 'صياد الخصوم', nameEn: 'Swift Capturer', descAr: 'أخرج 5 أحجار للخصوم', descEn: 'Capture 5 opponent tokens' },
  { id: 'six_master', nameAr: 'ملك الستات', nameEn: 'Master of Sixes', descAr: 'احصل على الرقم 6 عشر مرات', descEn: 'Roll a 6 ten times' },
  { id: 'social_star', nameAr: 'نجم المجلس', nameEn: 'Social Star', descAr: 'أضف صديقاً واحداً على الأقل', descEn: 'Add at least 1 friend' },
  { id: 'collector', nameAr: 'جامع التحف', nameEn: 'Royal Collector', descAr: 'امتلك 5 عناصر مخصصة', descEn: 'Own 5 customization items' },
];

export interface WheelPrize {
  id: string;
  labelAr: string;
  labelEn: string;
  type: 'coins' | 'gems';
  amount: number;
  color: string;
}

export const WHEEL_PRIZES: WheelPrize[] = [
  { id: 'c100', labelAr: '100 عملة', labelEn: '100 Coins', type: 'coins', amount: 100, color: '#d97706' },
  { id: 'g5', labelAr: '5 جواهر', labelEn: '5 Gems', type: 'gems', amount: 5, color: '#0284c7' },
  { id: 'c250', labelAr: '250 عملة', labelEn: '250 Coins', type: 'coins', amount: 250, color: '#059669' },
  { id: 'c50', labelAr: '50 عملة', labelEn: '50 Coins', type: 'coins', amount: 50, color: '#475569' },
  { id: 'g15', labelAr: '15 جوهرة', labelEn: '15 Gems', type: 'gems', amount: 15, color: '#7c3aed' },
  { id: 'c500', labelAr: '500 عملة', labelEn: '500 Coins', type: 'coins', amount: 500, color: '#e11d48' },
  { id: 'c150', labelAr: '150 عملة', labelEn: '150 Coins', type: 'coins', amount: 150, color: '#0d9488' },
  { id: 'g30', labelAr: '30 جوهرة', labelEn: '30 Gems', type: 'gems', amount: 30, color: '#b45309' },
];

export const DAILY_REWARDS = [
  { day: 1, coins: 150, gems: 2 },
  { day: 2, coins: 250, gems: 3 },
  { day: 3, coins: 350, gems: 5 },
  { day: 4, coins: 500, gems: 8 },
  { day: 5, coins: 650, gems: 10 },
  { day: 6, coins: 850, gems: 15 },
  { day: 7, coins: 1500, gems: 30 },
];

export const STICKERS = [
  { id: 'crown', labelAr: 'ملك اللعبة', labelEn: 'King!', emoji: '👑' },
  { id: 'dice6', labelAr: 'ستة نارية', labelEn: 'Rolled 6!', emoji: '🎲' },
  { id: 'gg', labelAr: 'لعب رائع', labelEn: 'Well Played', emoji: '🤝' },
  { id: 'boom', labelAr: 'ضربة معلم', labelEn: 'Captured!', emoji: '💥' },
  { id: 'laugh', labelAr: 'هيهي', labelEn: 'Haha', emoji: '😄' },
  { id: 'hurry', labelAr: 'أسرع!', labelEn: 'Your Turn!', emoji: '⚡' },
];

export const PLAYER_PALETTE = [
  { nameAr: 'ياقوتي', nameEn: 'Ruby', hex: '#ef4444', darkHex: '#991b1b', lightHex: '#fca5a5' },
  { nameAr: 'زمردي', nameEn: 'Emerald', hex: '#10b981', darkHex: '#065f46', lightHex: '#6ee7b7' },
  { nameAr: 'كهرماني', nameEn: 'Amber', hex: '#f59e0b', darkHex: '#92400e', lightHex: '#fde68a' },
  { nameAr: 'سماوي', nameEn: 'Sapphire', hex: '#3b82f6', darkHex: '#1e40af', lightHex: '#93c5fd' },
  { nameAr: 'أرجواني', nameEn: 'Amethyst', hex: '#a855f7', darkHex: '#6b21a8', lightHex: '#d8b4fe' },
  { nameAr: 'فيروزي', nameEn: 'Teal', hex: '#06b6d4', darkHex: '#155e75', lightHex: '#67e8f9' },
  { nameAr: 'مرجاني', nameEn: 'Coral', hex: '#f97316', darkHex: '#9a3412', lightHex: '#fdba74' },
  { id: 'rose', nameAr: 'وردي', nameEn: 'Rose', hex: '#ec4899', darkHex: '#9d174d', lightHex: '#f9a8d4' },
] as const;
