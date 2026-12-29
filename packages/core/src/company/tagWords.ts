/**
 * The ready-made tags (`INDUSTRY_PACKS`), their units and the starter leave types in every
 * language, shared by the phone and the web. Only what is shown changes: a business stores the
 * English name and the key.
 */
import { BUILTIN_COMPANY_TAGS, INDUSTRY_PACKS, type CompanyTag } from './tags';

/** The everyday tags every business has without a pack: their keys never need storing. */
export type BuiltinTagKey =
  | (typeof BUILTIN_COMPANY_TAGS)[number]
  | 'materials'
  | 'repair'
  | 'rent'
  | 'utilities'
  | 'equipment';

export interface TagWords {
  /** The everyday tags, by key. Older apps saved these words as names: never change one, only add. */
  readonly builtin: Readonly<Record<BuiltinTagKey, string>>;
  readonly labels: Readonly<Record<string, string>>;
  readonly units: Readonly<Record<string, string>>;
}

const packs = Object.values(INDUSTRY_PACKS).flat();
const same = (words: readonly string[]) => Object.fromEntries(words.map((w) => [w, w]));

const tagWordsEn: TagWords = {
  builtin: {
    materials: 'Materials',
    repair: 'Repairs',
    rent: 'Rent',
    utilities: 'Utilities',
    equipment: 'Equipment',
    fuel: 'Fuel',
    transport: 'Transport',
    travel: 'Travel',
    food: 'Food',
    office: 'Office',
    stay: 'Stay',
    other: 'Other',
  },
  labels: same(packs.map((p) => p.label)),
  units: same(packs.flatMap((p) => (p.unit ? [p.unit] : []))),
};

const tagWordsHi: TagWords = {
  builtin: {
    materials: 'सामग्री',
    repair: 'मरम्मत',
    rent: 'किराया',
    utilities: 'उपयोगिता सेवाएँ',
    equipment: 'उपकरण',
    fuel: 'ईंधन',
    transport: 'परिवहन',
    travel: 'यात्रा',
    food: 'खाना',
    office: 'दफ़्तर',
    stay: 'ठहरना',
    other: 'अन्य',
  },
  labels: {
    Diesel: 'डीज़ल',
    Petrol: 'पेट्रोल',
    'Tea / food': 'चाय / खाना',
    'Travel (bus/auto)': 'सफ़र (बस/ऑटो)',
    Labour: 'मज़दूरी',
    'Transport / freight': 'ढुलाई / भाड़ा',
    Recharge: 'रिचार्ज',
    Repair: 'मरम्मत',
    Rent: 'किराया',
    Misc: 'अन्य',
    Cement: 'सीमेंट',
    Sand: 'रेत',
    'Jalli / gravel': 'गिट्टी / बजरी',
    'Steel / TMT': 'सरिया / TMT',
    Bricks: 'ईंटें',
    Mason: 'राजमिस्त्री',
    Helper: 'हेल्पर',
    Centering: 'सेंटरिंग',
    'Bar bending': 'सरिया मोड़ाई',
    'Binding wire': 'बाइंडिंग तार',
    'Water tanker': 'पानी का टैंकर',
    'JCB / machine': 'JCB / मशीन',
    'Mixer / RMC': 'मिक्सर / RMC',
    'Hamali (loading)': 'हमाली (लोडिंग)',
    'Tiles / paint / hardware': 'टाइल्स / पेंट / हार्डवेयर',
    'Toll / FASTag': 'टोल / FASTag',
    'Driver bhatta': 'ड्राइवर भत्ता',
    'Driver salary': 'ड्राइवर का वेतन',
    Tyre: 'टायर',
    'Challan / fine': 'चालान / जुर्माना',
    'RTO / permit': 'RTO / परमिट',
    'Entry / police': 'एंट्री / पुलिस',
    Hamali: 'हमाली',
    Parking: 'पार्किंग',
    'Oil / grease': 'तेल / ग्रीस',
    'Insurance / EMI': 'बीमा / EMI',
    'Cleaner / helper': 'क्लीनर / हेल्पर',
    Weighbridge: 'धर्मकांटा',
    'DA / bhatta': 'DA / भत्ता',
    'Vehicle freight': 'गाड़ी का भाड़ा',
    Tempo: 'टेम्पो',
    'Bus / auto': 'बस / ऑटो',
    'Salesman salary': 'सेल्समैन का वेतन',
    'Damage / return': 'खराब माल / वापसी',
    'Scheme / discount': 'स्कीम / छूट',
    'Retailer gift': 'दुकानदार को उपहार',
    'Hotel / stay': 'होटल / ठहरना',
  },
  units: {
    litre: 'लीटर',
    day: 'दिन',
    trip: 'फेरा',
    month: 'महीना',
    bag: 'बोरी',
    load: 'लोड',
    kg: 'किलो',
    nos: 'नग',
    sqft: 'वर्ग फुट',
    tanker: 'टैंकर',
    hour: 'घंटा',
  },
};

const tagWordsTa: TagWords = {
  builtin: {
    materials: 'பொருட்கள்',
    repair: 'பழுதுபார்ப்பு',
    rent: 'வாடகை',
    utilities: 'அத்தியாவசிய சேவைகள்',
    equipment: 'உபகரணங்கள்',
    fuel: 'எரிபொருள்',
    transport: 'போக்குவரத்து',
    travel: 'பயணம்',
    food: 'உணவு',
    office: 'அலுவலகம்',
    stay: 'தங்குமிடம்',
    other: 'மற்றவை',
  },
  labels: {
    Diesel: 'டீசல்',
    Petrol: 'பெட்ரோல்',
    'Tea / food': 'தேநீர் / உணவு',
    'Travel (bus/auto)': 'பயணம் (பஸ்/ஆட்டோ)',
    Labour: 'கூலி',
    'Transport / freight': 'போக்குவரத்து / சரக்குக் கட்டணம்',
    Recharge: 'ரீசார்ஜ்',
    Repair: 'பழுதுபார்ப்பு',
    Rent: 'வாடகை',
    Misc: 'மற்றவை',
    Cement: 'சிமெண்ட்',
    Sand: 'மணல்',
    'Jalli / gravel': 'ஜல்லி',
    'Steel / TMT': 'கம்பி / TMT',
    Bricks: 'செங்கல்',
    Mason: 'கொத்தனார்',
    Helper: 'உதவியாளர்',
    Centering: 'சென்ட்ரிங்',
    'Bar bending': 'கம்பி வளைப்பு',
    'Binding wire': 'கட்டுக்கம்பி',
    'Water tanker': 'தண்ணீர் லாரி',
    'JCB / machine': 'JCB / இயந்திரம்',
    'Mixer / RMC': 'மிக்சர் / RMC',
    'Hamali (loading)': 'சுமை கூலி (ஏற்றுதல்)',
    'Tiles / paint / hardware': 'டைல்ஸ் / பெயிண்ட் / ஹார்டுவேர்',
    'Toll / FASTag': 'சுங்கம் / FASTag',
    'Driver bhatta': 'ஓட்டுநர் படி',
    'Driver salary': 'ஓட்டுநர் சம்பளம்',
    Tyre: 'டயர்',
    'Challan / fine': 'சலான் / அபராதம்',
    'RTO / permit': 'RTO / பெர்மிட்',
    'Entry / police': 'நுழைவு / போலீஸ்',
    Hamali: 'சுமை கூலி',
    Parking: 'பார்க்கிங்',
    'Oil / grease': 'ஆயில் / கிரீஸ்',
    'Insurance / EMI': 'காப்பீடு / EMI',
    'Cleaner / helper': 'கிளீனர் / உதவியாளர்',
    Weighbridge: 'எடை மேடை',
    'DA / bhatta': 'DA / படி',
    'Vehicle freight': 'வாகன வாடகை',
    Tempo: 'டெம்போ',
    'Bus / auto': 'பஸ் / ஆட்டோ',
    'Salesman salary': 'விற்பனையாளர் சம்பளம்',
    'Damage / return': 'சேதம் / திரும்பியவை',
    'Scheme / discount': 'திட்டம் / தள்ளுபடி',
    'Retailer gift': 'கடைக்காரருக்குப் பரிசு',
    'Hotel / stay': 'ஹோட்டல் / தங்குமிடம்',
  },
  units: {
    litre: 'லிட்டர்',
    day: 'நாள்',
    trip: 'நடை',
    month: 'மாதம்',
    bag: 'மூட்டை',
    load: 'லோடு',
    kg: 'கிலோ',
    nos: 'எண்ணிக்கை',
    sqft: 'சதுர அடி',
    tanker: 'டேங்கர்',
    hour: 'மணி நேரம்',
  },
};

const tagWordsAr: TagWords = {
  builtin: {
    materials: 'مواد',
    repair: 'إصلاحات',
    rent: 'إيجار',
    utilities: 'خدمات',
    equipment: 'معدات',
    fuel: 'وقود',
    transport: 'نقل',
    travel: 'سفر',
    food: 'طعام',
    office: 'مكتب',
    stay: 'إقامة',
    other: 'أخرى',
  },
  labels: {
    Diesel: 'ديزل',
    Petrol: 'بنزين',
    'Tea / food': 'شاي / طعام',
    'Travel (bus/auto)': 'تنقل (حافلة/أجرة)',
    Labour: 'أجرة عمال',
    'Transport / freight': 'نقل / شحن',
    Recharge: 'شحن رصيد',
    Repair: 'إصلاح',
    Rent: 'إيجار',
    Misc: 'متفرقات',
    Cement: 'أسمنت',
    Sand: 'رمل',
    'Jalli / gravel': 'حصى',
    'Steel / TMT': 'حديد تسليح',
    Bricks: 'طوب',
    Mason: 'بنّاء',
    Helper: 'مساعد',
    Centering: 'شدّات خشبية',
    'Bar bending': 'ثني الحديد',
    'Binding wire': 'سلك ربط',
    'Water tanker': 'صهريج ماء',
    'JCB / machine': 'حفّارة / آلة',
    'Mixer / RMC': 'خلاطة / خرسانة جاهزة',
    'Hamali (loading)': 'عتالة (تحميل)',
    'Tiles / paint / hardware': 'بلاط / دهان / خردوات',
    'Toll / FASTag': 'رسوم الطريق / FASTag',
    'Driver bhatta': 'بدل السائق',
    'Driver salary': 'راتب السائق',
    Tyre: 'إطار',
    'Challan / fine': 'مخالفة / غرامة',
    'RTO / permit': 'رخصة / تصريح',
    'Entry / police': 'رسوم دخول / شرطة',
    Hamali: 'عتالة',
    Parking: 'موقف سيارات',
    'Oil / grease': 'زيت / شحم',
    'Insurance / EMI': 'تأمين / أقساط',
    'Cleaner / helper': 'عامل نظافة / مساعد',
    Weighbridge: 'ميزان الشاحنات',
    'DA / bhatta': 'بدل يومي',
    'Vehicle freight': 'أجرة مركبة الشحن',
    Tempo: 'شاحنة صغيرة',
    'Bus / auto': 'حافلة / أجرة',
    'Salesman salary': 'راتب مندوب المبيعات',
    'Damage / return': 'تالف / مرتجع',
    'Scheme / discount': 'عرض / خصم',
    'Retailer gift': 'هدية لتاجر التجزئة',
    'Hotel / stay': 'فندق / إقامة',
  },
  units: {
    litre: 'لتر',
    day: 'يوم',
    trip: 'رحلة',
    month: 'شهر',
    bag: 'كيس',
    load: 'حمولة',
    kg: 'كجم',
    nos: 'قطعة',
    sqft: 'قدم مربعة',
    tanker: 'صهريج',
    hour: 'ساعة',
  },
};

export const TAG_WORDS = {
  en: tagWordsEn,
  hi: tagWordsHi,
  ta: tagWordsTa,
  ar: tagWordsAr,
} as const satisfies Record<string, TagWords>;

const own = (map: Readonly<Record<string, string>>, word: string): string | undefined =>
  Object.hasOwn(map, word) ? map[word] : undefined;

/** An everyday tag's name, or undefined for any other key. */
export const builtinTagLabel = (words: TagWords, key: string): string | undefined =>
  own(words.builtin, key);

/**
 * The name to draw for a stored tag. A ready-made tag is recognised by its key together with its
 * exact name in any language, because older apps saved the list in the language of whoever saved
 * it. Every other name is somebody's own (one they added carries `addedBy`) and stays as typed.
 */
export function presetTagLabel(words: TagWords, tag: CompanyTag): string {
  if (tag.addedBy) return tag.label;
  const all = Object.values<TagWords>(TAG_WORDS);
  if (all.some((w) => builtinTagLabel(w, tag.key) === tag.label))
    return builtinTagLabel(words, tag.key) ?? tag.label;
  const pack = packs.find(
    (p) =>
      p.key === tag.key &&
      (p.label === tag.label || all.some((w) => own(w.labels, p.label) === tag.label)),
  );
  return pack ? (own(words.labels, pack.label) ?? tag.label) : tag.label;
}

export const tagUnitLabel = (words: TagWords, unit: string): string =>
  own(words.units, unit) ?? unit;

export interface LeaveTypeNames {
  readonly casual: string;
  readonly sick: string;
  readonly earned: string;
}

export const LEAVE_TYPE_NAMES = {
  en: { casual: 'Casual', sick: 'Sick', earned: 'Earned' },
  hi: { casual: 'आकस्मिक', sick: 'बीमारी', earned: 'अर्जित' },
  ta: { casual: 'தற்செயல் விடுப்பு', sick: 'நோய் விடுப்பு', earned: 'ஈட்டிய விடுப்பு' },
  ar: { casual: 'عارضة', sick: 'مرضية', earned: 'مكتسبة' },
} as const satisfies Record<string, LeaveTypeNames>;

/** A starter leave type in the reader's language; a name somebody typed stays as it is. */
export function leaveTypeLabel(name: string, names: LeaveTypeNames): string {
  const key = name
    .trim()
    .toLowerCase()
    .replace(/ leave$/, '');
  return key === 'casual' || key === 'sick' || key === 'earned' ? names[key] : name;
}
