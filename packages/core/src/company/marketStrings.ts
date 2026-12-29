/** Words for buying materials through cnote, in every language, shared by the phone and the web. */
export interface MarketStrings {
  readonly title: string;
  readonly open: string;
  readonly intro: string;
  readonly connectTitle: string;
  readonly connectBody: string;
  readonly keyLabel: string;
  readonly connect: string;
  readonly connectedAs: string;
  readonly disconnect: string;
  readonly disconnectBody: string;
  readonly ask: string;
  readonly askTitle: string;
  readonly none: string;
  readonly city: string;
  readonly pincode: string;
  readonly neededBy: string;
  readonly wholeOnly: string;
  readonly shared: string;
  readonly send: string;
  readonly quotes: string;
  readonly askedN: string;
  readonly askedOne: string;
  readonly noSellers: string;
  readonly waiting: string;
  readonly best: string;
  readonly verified: string;
  readonly inclGst: string;
  readonly days: string;
  readonly dayOne: string;
  readonly validTill: string;
  readonly cannotSupply: string;
  readonly accept: string;
  readonly acceptAsk: string;
  readonly acceptBody: string;
  readonly accepted: string;
  readonly saved: string;
  readonly saveOrder: string;
  readonly openOrder: string;
  readonly orderNote: string;
  readonly orderNoteGstIn: string;
  readonly refresh: string;
  readonly errOff: string;
  readonly errKey: string;
  readonly errKeyLimited: string;
  readonly errReconnect: string;
  readonly errChanged: string;
  readonly errRefused: string;
  readonly errDown: string;
}

const en: MarketStrings = {
  title: 'Buy materials',
  open: 'Buy materials',
  intro: 'Ask for prices, compare what sellers quote, and order from one of them.',
  connectTitle: 'Connect cnote',
  connectBody:
    'Sellers are on cnote, a separate marketplace. In cnote, open Account, Developers, and make a key for your business that can post requirements and read messages. Paste it here.',
  keyLabel: 'cnote key',
  connect: 'Connect',
  connectedAs: 'Buying as {name}',
  disconnect: 'Disconnect',
  disconnectBody: 'You can connect again later. Your requests stay in cnote.',
  ask: 'Ask for prices',
  askTitle: 'What do you need?',
  none: 'Nothing asked yet.',
  city: 'Delivery city',
  pincode: 'Pincode (optional)',
  neededBy: 'Needed by (optional)',
  wholeOnly: 'Whole numbers only.',
  shared:
    'The items, delivery place and your business name on cnote are shared with the sellers cnote picks.',
  send: 'Send to sellers',
  quotes: 'Quotes',
  askedN: '{n} sellers asked',
  askedOne: '1 seller asked',
  noSellers: 'No seller found for this yet.',
  waiting: 'No quote yet. Sellers usually need some time.',
  best: 'Lowest price',
  verified: 'Verified by cnote',
  inclGst: 'with GST {gst}',
  days: 'Delivers in {n} days',
  dayOne: 'Delivers in 1 day',
  validTill: 'Valid till {date}',
  cannotSupply: 'Cannot supply',
  accept: 'Accept quote',
  acceptAsk: 'Order from {name}?',
  acceptBody:
    'cnote tells the seller you accepted {amount}. You pay the seller yourself; Waves Business does not move money.',
  accepted: 'Accepted',
  saved: 'Order saved under Vendors.',
  saveOrder: 'Save under Vendors',
  openOrder: 'Open order',
  orderNote:
    'Bought through cnote. GST {gst} is extra. Total {total}. Cancel or change it with the seller on cnote too.',
  orderNoteGstIn:
    'Bought through cnote. Prices include GST {gst}. Total {total}. Cancel or change it with the seller on cnote too.',
  refresh: 'Check again',
  errOff: 'Buying materials is not available yet.',
  errKey: 'That key did not work. Copy the whole key from cnote and try again.',
  errKeyLimited:
    'This key cannot do that. Make one for your business that can post requirements and read messages.',
  errReconnect: 'Connect your cnote account again.',
  errChanged: 'This quote has changed. Check the list again.',
  errRefused: 'cnote did not accept this request. Check the items and place.',
  errDown: 'cnote did not answer. Try again.',
};

const ta: MarketStrings = {
  title: 'பொருட்கள் வாங்கு',
  open: 'பொருட்கள் வாங்கு',
  intro: 'விலை கேளுங்கள், விற்பனையாளர்களின் விலைகளை ஒப்பிட்டு, ஒருவரிடம் ஆர்டர் செய்யுங்கள்.',
  connectTitle: 'cnote-ஐ இணை',
  connectBody:
    'விற்பனையாளர்கள் cnote என்ற தனிச் சந்தையில் உள்ளனர். cnote-இல் Account, Developers திறந்து, தேவைகளைப் பதிவிடவும் செய்திகளைப் படிக்கவும் முடியும் ஒரு கீயை உங்கள் வணிகத்துக்கு உருவாக்கி இங்கே ஒட்டுங்கள்.',
  keyLabel: 'cnote கீ',
  connect: 'இணை',
  connectedAs: '{name} பெயரில் வாங்குகிறீர்கள்',
  disconnect: 'இணைப்பை நீக்கு',
  disconnectBody: 'பிறகு மீண்டும் இணைக்கலாம். உங்கள் கோரிக்கைகள் cnote-இல் இருக்கும்.',
  ask: 'விலை கேள்',
  askTitle: 'என்ன வேண்டும்?',
  none: 'இன்னும் எதுவும் கேட்கவில்லை.',
  city: 'டெலிவரி நகரம்',
  pincode: 'பின்கோடு (விருப்பம்)',
  neededBy: 'எப்போது வேண்டும் (விருப்பம்)',
  wholeOnly: 'முழு எண்கள் மட்டும்.',
  shared:
    'பொருட்கள், டெலிவரி இடம், cnote-இல் உள்ள உங்கள் வணிகப் பெயர் ஆகியவை cnote தேர்ந்தெடுக்கும் விற்பனையாளர்களுக்குப் பகிரப்படும்.',
  send: 'விற்பனையாளர்களுக்கு அனுப்பு',
  quotes: 'வந்த விலைகள்',
  askedN: '{n} விற்பனையாளர்களிடம் கேட்டது',
  askedOne: '1 விற்பனையாளரிடம் கேட்டது',
  noSellers: 'இதற்கு இன்னும் விற்பனையாளர் கிடைக்கவில்லை.',
  waiting: 'இன்னும் விலை வரவில்லை. சிறிது நேரம் ஆகலாம்.',
  best: 'குறைந்த விலை',
  verified: 'cnote சரிபார்த்தது',
  inclGst: 'GST {gst} சேர்த்து',
  days: '{n} நாட்களில் டெலிவரி',
  dayOne: '1 நாளில் டெலிவரி',
  validTill: '{date} வரை செல்லும்',
  cannotSupply: 'வழங்க இயலாது',
  accept: 'விலையை ஏற்கவும்',
  acceptAsk: '{name}-இடம் ஆர்டர் செய்யவா?',
  acceptBody:
    'நீங்கள் {amount}-ஐ ஏற்றதாக cnote விற்பனையாளருக்குச் சொல்லும். பணத்தை நீங்களே செலுத்த வேண்டும்; Waves Business பணம் அனுப்பாது.',
  accepted: 'ஏற்கப்பட்டது',
  saved: 'ஆர்டர் விற்பனையாளர்கள் பகுதியில் சேமிக்கப்பட்டது.',
  saveOrder: 'விற்பனையாளர்களில் சேமி',
  openOrder: 'ஆர்டரைத் திற',
  orderNote:
    'cnote மூலம் வாங்கியது. GST {gst} தனி. மொத்தம் {total}. ரத்து அல்லது மாற்றம் செய்தால் cnote-இல் விற்பனையாளரிடமும் சொல்லுங்கள்.',
  orderNoteGstIn:
    'cnote மூலம் வாங்கியது. விலையில் GST {gst} சேர்ந்தது. மொத்தம் {total}. ரத்து அல்லது மாற்றம் செய்தால் cnote-இல் விற்பனையாளரிடமும் சொல்லுங்கள்.',
  refresh: 'மீண்டும் பார்',
  errOff: 'பொருட்கள் வாங்கும் வசதி இன்னும் கிடைக்கவில்லை.',
  errKey: 'அந்தக் கீ வேலை செய்யவில்லை. cnote-இலிருந்து முழுக் கீயையும் நகலெடுத்து முயலுங்கள்.',
  errKeyLimited:
    'இந்தக் கீயால் அதைச் செய்ய இயலாது. தேவைகளைப் பதிவிடவும் செய்திகளைப் படிக்கவும் முடியும் கீயை உருவாக்குங்கள்.',
  errReconnect: 'உங்கள் cnote கணக்கை மீண்டும் இணையுங்கள்.',
  errChanged: 'இந்த விலை மாறிவிட்டது. பட்டியலை மீண்டும் பாருங்கள்.',
  errRefused: 'cnote இந்தக் கோரிக்கையை ஏற்கவில்லை. பொருட்களையும் இடத்தையும் சரிபாருங்கள்.',
  errDown: 'cnote பதிலளிக்கவில்லை. மீண்டும் முயலுங்கள்.',
};

const hi: MarketStrings = {
  title: 'सामान खरीदें',
  open: 'सामान खरीदें',
  intro: 'दाम पूछें, विक्रेताओं के दाम मिलाएँ और किसी एक से ऑर्डर करें।',
  connectTitle: 'cnote जोड़ें',
  connectBody:
    'विक्रेता cnote पर हैं, जो एक अलग बाज़ार है। cnote में Account, Developers खोलें और अपने कारोबार के लिए ऐसी की बनाएँ जो ज़रूरत पोस्ट कर सके और संदेश पढ़ सके। उसे यहाँ पेस्ट करें।',
  keyLabel: 'cnote की',
  connect: 'जोड़ें',
  connectedAs: '{name} के नाम से खरीद रहे हैं',
  disconnect: 'हटाएँ',
  disconnectBody: 'आप बाद में फिर जोड़ सकते हैं। आपके अनुरोध cnote में रहेंगे।',
  ask: 'दाम पूछें',
  askTitle: 'क्या चाहिए?',
  none: 'अभी कुछ नहीं पूछा।',
  city: 'डिलीवरी का शहर',
  pincode: 'पिनकोड (वैकल्पिक)',
  neededBy: 'कब तक चाहिए (वैकल्पिक)',
  wholeOnly: 'केवल पूरी संख्या।',
  shared:
    'सामान, डिलीवरी की जगह और cnote पर आपके कारोबार का नाम उन विक्रेताओं को दिखेगा जिन्हें cnote चुनता है।',
  send: 'विक्रेताओं को भेजें',
  quotes: 'आए हुए दाम',
  askedN: '{n} विक्रेताओं से पूछा',
  askedOne: '1 विक्रेता से पूछा',
  noSellers: 'इसके लिए अभी कोई विक्रेता नहीं मिला।',
  waiting: 'अभी दाम नहीं आया। विक्रेताओं को थोड़ा समय लगता है।',
  best: 'सबसे कम दाम',
  verified: 'cnote द्वारा सत्यापित',
  inclGst: 'GST {gst} सहित',
  days: '{n} दिन में डिलीवरी',
  dayOne: '1 दिन में डिलीवरी',
  validTill: '{date} तक मान्य',
  cannotSupply: 'नहीं दे सकते',
  accept: 'दाम स्वीकार करें',
  acceptAsk: '{name} से ऑर्डर करें?',
  acceptBody:
    'cnote विक्रेता को बताएगा कि आपने {amount} स्वीकार किया। भुगतान आप खुद विक्रेता को करेंगे; Waves Business पैसे नहीं भेजता।',
  accepted: 'स्वीकार किया',
  saved: 'ऑर्डर विक्रेताओं में सहेजा गया।',
  saveOrder: 'विक्रेताओं में सहेजें',
  openOrder: 'ऑर्डर खोलें',
  orderNote:
    'cnote से खरीदा। GST {gst} अलग। कुल {total}। रद्द या बदलाव करें तो cnote पर विक्रेता को भी बताएँ।',
  orderNoteGstIn:
    'cnote से खरीदा। दाम में GST {gst} शामिल। कुल {total}। रद्द या बदलाव करें तो cnote पर विक्रेता को भी बताएँ।',
  refresh: 'फिर देखें',
  errOff: 'सामान खरीदना अभी उपलब्ध नहीं है।',
  errKey: 'यह की काम नहीं आई। cnote से पूरी की कॉपी करके फिर कोशिश करें।',
  errKeyLimited: 'यह की ऐसा नहीं कर सकती। ऐसी की बनाएँ जो ज़रूरत पोस्ट कर सके और संदेश पढ़ सके।',
  errReconnect: 'अपना cnote खाता फिर जोड़ें।',
  errChanged: 'यह दाम बदल गया है। सूची फिर देखें।',
  errRefused: 'cnote ने यह अनुरोध नहीं लिया। सामान और जगह जाँचें।',
  errDown: 'cnote से जवाब नहीं मिला। फिर कोशिश करें।',
};

const ar: MarketStrings = {
  title: 'شراء المواد',
  open: 'شراء المواد',
  intro: 'اطلب الأسعار وقارن عروض البائعين واطلب من أحدهم.',
  connectTitle: 'ربط cnote',
  connectBody:
    'البائعون على cnote، وهو سوق مستقل. في cnote افتح Account ثم Developers وأنشئ مفتاحًا لمنشأتك يمكنه نشر الطلبات وقراءة الرسائل، ثم الصقه هنا.',
  keyLabel: 'مفتاح cnote',
  connect: 'ربط',
  connectedAs: 'الشراء باسم {name}',
  disconnect: 'إلغاء الربط',
  disconnectBody: 'يمكنك الربط مجددًا لاحقًا. تبقى طلباتك في cnote.',
  ask: 'طلب الأسعار',
  askTitle: 'ماذا تحتاج؟',
  none: 'لم تطلب شيئًا بعد.',
  city: 'مدينة التسليم',
  pincode: 'الرمز البريدي (اختياري)',
  neededBy: 'مطلوب بحلول (اختياري)',
  wholeOnly: 'أعداد صحيحة فقط.',
  shared: 'تُشارك المواد ومكان التسليم واسم منشأتك على cnote مع البائعين الذين يختارهم cnote.',
  send: 'إرسال إلى البائعين',
  quotes: 'العروض',
  askedN: 'سُئل {n} بائعين',
  askedOne: 'سُئل بائع واحد',
  noSellers: 'لم يُعثر على بائع لهذا بعد.',
  waiting: 'لا يوجد عرض بعد. يحتاج البائعون عادة إلى بعض الوقت.',
  best: 'أقل سعر',
  verified: 'موثّق من cnote',
  inclGst: 'شامل ضريبة {gst}',
  days: 'التسليم خلال {n} أيام',
  dayOne: 'التسليم خلال يوم واحد',
  validTill: 'صالح حتى {date}',
  cannotSupply: 'لا يمكن توفيره',
  accept: 'قبول العرض',
  acceptAsk: 'الطلب من {name}؟',
  acceptBody:
    'سيخبر cnote البائع بأنك قبلت {amount}. تدفع للبائع بنفسك؛ Waves Business لا ينقل المال.',
  accepted: 'مقبول',
  saved: 'حُفظ الطلب ضمن الموردين.',
  saveOrder: 'حفظ ضمن الموردين',
  openOrder: 'فتح الطلب',
  orderNote:
    'تم الشراء عبر cnote. الضريبة {gst} إضافية. الإجمالي {total}. عند الإلغاء أو التعديل أبلغ البائع على cnote أيضًا.',
  orderNoteGstIn:
    'تم الشراء عبر cnote. الأسعار شاملة ضريبة {gst}. الإجمالي {total}. عند الإلغاء أو التعديل أبلغ البائع على cnote أيضًا.',
  refresh: 'تحقق مجددًا',
  errOff: 'شراء المواد غير متاح بعد.',
  errKey: 'لم يعمل هذا المفتاح. انسخ المفتاح كاملًا من cnote وحاول مجددًا.',
  errKeyLimited: 'لا يمكن لهذا المفتاح فعل ذلك. أنشئ مفتاحًا يمكنه نشر الطلبات وقراءة الرسائل.',
  errReconnect: 'اربط حسابك في cnote مجددًا.',
  errChanged: 'تغيّر هذا العرض. راجع القائمة مجددًا.',
  errRefused: 'لم يقبل cnote هذا الطلب. تحقق من المواد والمكان.',
  errDown: 'لم يستجب cnote. حاول مجددًا.',
};

export const marketStrings = { en, ta, hi, ar } as const;

/** What to say for a refusal from the `market` function; null when it is not one of its own. */
export function marketErrorText(s: MarketStrings, code: string | null): string | null {
  switch (code) {
    case 'MARKET_OFF':
      return s.errOff;
    case 'KEY_INVALID':
    case 'KEY_REFUSED':
      return s.errKey;
    case 'KEY_LIMITED':
      return s.errKeyLimited;
    case 'NOT_CONNECTED':
      return s.errReconnect;
    case 'QUOTE_CHANGED':
    case 'NOT_FOUND':
      return s.errChanged;
    case 'MARKET_REFUSED':
      return s.errRefused;
    case 'MARKET_DOWN':
      return s.errDown;
    default:
      return null;
  }
}

/** The refusal code inside a failed `functions.invoke('market')`; null when it never got an answer. */
export async function marketErrorCode(error: unknown): Promise<string | null> {
  const context = (error as { context?: { json?: () => Promise<unknown> } } | null)?.context;
  if (typeof context?.json !== 'function') return null;
  const body = (await context.json().catch(() => null)) as { code?: unknown } | null;
  return typeof body?.code === 'string' ? body.code : null;
}
