/**
 * The words the app shell added (palette, shortcuts, group panel, rail), in the
 * four languages. Kept out of i18n.ts so that file is not touched while other
 * branches edit it; the shape is closed (`ShellStrings`), so a missing key in
 * any language is a compile error.
 */
import { Language } from '@/i18n';

const en = {
  close: 'Close',
  search: 'Search',
  searchHint: 'Search or jump to…',
  paletteTitle: 'Search and commands',
  palettePlaceholder: 'Search groups, people, expenses, or type a command',
  paletteEmpty: 'Nothing matches. Try a group, a person or an expense name.',
  paletteLoading: 'Loading your groups…',
  headActions: 'Actions',
  headPeople: 'People',
  headExpenses: 'Expenses',
  headGoTo: 'Go to',
  collapseRail: 'Collapse sidebar',
  expandRail: 'Expand sidebar',
  mainNav: 'Main',
  shortcutsTitle: 'Keyboard shortcuts',
  scPalette: 'Search and commands',
  scHelp: 'Show this list',
  scGoHome: 'Go to Overview',
  scGoSettings: 'Go to Settings',
  prefTitle: 'Keyboard shortcuts',
  prefBody: 'Single-key shortcuts like N for a new business. Ctrl or Cmd+K always works.',
};

export type ShellStrings = typeof en;

const ta: ShellStrings = {
  close: 'மூடு',
  search: 'தேடு',
  searchHint: 'தேடு அல்லது செல்லுங்கள்…',
  paletteTitle: 'தேடல் மற்றும் கட்டளைகள்',
  palettePlaceholder: 'குழுக்கள், நபர்கள், செலவுகளைத் தேடுங்கள் அல்லது கட்டளையை எழுதுங்கள்',
  paletteEmpty: 'எதுவும் பொருந்தவில்லை. ஒரு குழு, நபர் அல்லது செலவின் பெயரை முயலுங்கள்.',
  paletteLoading: 'உங்கள் குழுக்கள் ஏற்றப்படுகின்றன…',
  headActions: 'செயல்கள்',
  headPeople: 'நபர்கள்',
  headExpenses: 'செலவுகள்',
  headGoTo: 'செல்ல',
  collapseRail: 'பக்கப்பட்டியைச் சுருக்கு',
  expandRail: 'பக்கப்பட்டியை விரி',
  mainNav: 'முதன்மை',
  shortcutsTitle: 'விசைப்பலகை குறுக்குவழிகள்',
  scPalette: 'தேடல் மற்றும் கட்டளைகள்',
  scHelp: 'இந்தப் பட்டியலைக் காட்டு',
  scGoHome: 'மேலோட்டத்திற்குச் செல்',
  scGoSettings: 'அமைப்புகளுக்குச் செல்',
  prefTitle: 'விசைப்பலகை குறுக்குவழிகள்',
  prefBody: 'புதிய வணிகத்துக்கு N போன்ற ஒற்றை விசை குறுக்குவழிகள். Ctrl அல்லது Cmd+K எப்போதும் வேலை செய்யும்.',
};

const hi: ShellStrings = {
  close: 'बंद करें',
  search: 'खोजें',
  searchHint: 'खोजें या कहीं जाएँ…',
  paletteTitle: 'खोज और कमांड',
  palettePlaceholder: 'समूह, लोग, खर्च खोजें या कमांड लिखें',
  paletteEmpty: 'कुछ नहीं मिला। किसी समूह, व्यक्ति या खर्च का नाम आज़माएँ।',
  paletteLoading: 'आपके समूह लोड हो रहे हैं…',
  headActions: 'कार्रवाइयाँ',
  headPeople: 'लोग',
  headExpenses: 'खर्च',
  headGoTo: 'यहाँ जाएँ',
  collapseRail: 'साइडबार छोटा करें',
  expandRail: 'साइडबार बड़ा करें',
  mainNav: 'मुख्य',
  shortcutsTitle: 'कीबोर्ड शॉर्टकट',
  scPalette: 'खोज और कमांड',
  scHelp: 'यह सूची दिखाएँ',
  scGoHome: 'ओवरव्यू पर जाएँ',
  scGoSettings: 'सेटिंग्स पर जाएँ',
  prefTitle: 'कीबोर्ड शॉर्टकट',
  prefBody: 'नए बिज़नेस के लिए N जैसे एक-कुंजी शॉर्टकट। Ctrl या Cmd+K हमेशा काम करता है।',
};

const ar: ShellStrings = {
  close: 'إغلاق',
  search: 'بحث',
  searchHint: 'ابحث أو انتقل إلى…',
  paletteTitle: 'البحث والأوامر',
  palettePlaceholder: 'ابحث في المجموعات والأشخاص والمصروفات، أو اكتب أمرًا',
  paletteEmpty: 'لا توجد نتائج. جرّب اسم مجموعة أو شخص أو مصروف.',
  paletteLoading: 'جارٍ تحميل مجموعاتك…',
  headActions: 'الإجراءات',
  headPeople: 'الأشخاص',
  headExpenses: 'المصروفات',
  headGoTo: 'انتقال إلى',
  collapseRail: 'طيّ الشريط الجانبي',
  expandRail: 'توسيع الشريط الجانبي',
  mainNav: 'الرئيسية',
  shortcutsTitle: 'اختصارات لوحة المفاتيح',
  scPalette: 'البحث والأوامر',
  scHelp: 'عرض هذه القائمة',
  scGoHome: 'الانتقال إلى نظرة عامة',
  scGoSettings: 'الانتقال إلى الإعدادات',
  prefTitle: 'اختصارات لوحة المفاتيح',
  prefBody: 'اختصارات بمفتاح واحد مثل N لشركة جديدة. يعمل Ctrl أو Cmd+K دائمًا.',
};

const BY_LANGUAGE: Record<Language, ShellStrings> = {
  [Language.En]: en,
  [Language.Ta]: ta,
  [Language.Hi]: hi,
  [Language.Ar]: ar,
};

export function shellStrings(language: Language): ShellStrings {
  return BY_LANGUAGE[language];
}
