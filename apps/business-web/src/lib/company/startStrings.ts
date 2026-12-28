/** Strings for the business menu, the first steps on Home and adding a person, in all four languages. */
import type { Localized } from './localized';

export type StartStrings = {
  attendance: string;
  tasks: string;
  sites: string;
  firstTitle: string;
  firstBody: string;
  stepPeople: string;
  stepPeopleBody: string;
  stepSite: string;
  stepSiteBody: string;
  stepClient: string;
  stepClientBody: string;
  stepEstimate: string;
  stepEstimateBody: string;
  done: string;
  hide: string;
  addPerson: string;
  addPersonBody: string;
  name: string;
  phone: string;
  phoneHint: string;
  dailyWage: string;
  save: string;
  added: string;
  alreadyHere: string;
  rateNotSaved: string;
  badPhone: string;
  badWage: string;
  sendLink: string;
};

export const startStrings: Localized<StartStrings> = {
  en: {
    attendance: 'Attendance',
    tasks: 'Tasks',
    sites: 'Sites & budgets',
    firstTitle: 'Set up your business',
    firstBody: 'Do these in any order. You can change everything later.',
    stepPeople: 'Add your people',
    stepPeopleBody: 'Name and daily wage. They do not need the app.',
    stepSite: 'Add a site',
    stepSiteBody: 'See what each site costs.',
    stepClient: 'Add a client',
    stepClientBody: 'Keep their inquiries, bills and dues together.',
    stepEstimate: 'Make an estimate',
    stepEstimateBody: 'Turn it into a bill when the client agrees.',
    done: 'Done',
    hide: 'Hide this list',
    addPerson: 'Add a person',
    addPersonBody: 'They do not need the app. Send them a link later if they want to use it.',
    name: 'Name',
    phone: 'Phone (optional)',
    phoneHint: 'With country code, such as +91',
    dailyWage: 'Daily wage (optional)',
    save: 'Add person',
    added: '{name} added.',
    alreadyHere: 'Someone with this phone number is already on the team.',
    rateNotSaved: '{name} was added, but the daily wage was not saved. Set it on their page.',
    badPhone: 'Check the phone number. Include the country code, such as +91.',
    badWage: 'Enter the daily wage as a number.',
    sendLink: 'Send a join link',
  },
  hi: {
    attendance: 'हाज़िरी',
    tasks: 'काम',
    sites: 'साइट और बजट',
    firstTitle: 'अपना बिज़नेस सेट करें',
    firstBody: 'किसी भी क्रम में करें। बाद में सब बदल सकते हैं।',
    stepPeople: 'अपने लोग जोड़ें',
    stepPeopleBody: 'नाम और दिहाड़ी। उन्हें ऐप की ज़रूरत नहीं।',
    stepSite: 'साइट जोड़ें',
    stepSiteBody: 'देखें हर साइट पर कितना खर्च हुआ।',
    stepClient: 'क्लाइंट जोड़ें',
    stepClientBody: 'उनकी पूछताछ, बिल और बकाया एक जगह रखें।',
    stepEstimate: 'एस्टिमेट बनाएँ',
    stepEstimateBody: 'क्लाइंट के हाँ कहने पर इसे बिल में बदलें।',
    done: 'हो गया',
    hide: 'यह सूची छिपाएँ',
    addPerson: 'व्यक्ति जोड़ें',
    addPersonBody: 'उन्हें ऐप की ज़रूरत नहीं। चाहें तो बाद में लिंक भेजें।',
    name: 'नाम',
    phone: 'फ़ोन (वैकल्पिक)',
    phoneHint: 'देश कोड के साथ, जैसे +91',
    dailyWage: 'दिहाड़ी (वैकल्पिक)',
    save: 'व्यक्ति जोड़ें',
    added: '{name} जुड़ गए।',
    alreadyHere: 'इस फ़ोन नंबर वाला व्यक्ति पहले से टीम में है।',
    rateNotSaved: '{name} जुड़ गए, पर दिहाड़ी सेव नहीं हुई। उनके पेज पर सेट करें।',
    badPhone: 'फ़ोन नंबर जाँचें। देश कोड लिखें, जैसे +91।',
    badWage: 'दिहाड़ी संख्या में लिखें।',
    sendLink: 'जुड़ने का लिंक भेजें',
  },
  ta: {
    attendance: 'வருகை',
    tasks: 'பணிகள்',
    sites: 'தளங்கள் & பட்ஜெட்',
    firstTitle: 'உங்கள் வணிகத்தை அமைக்கவும்',
    firstBody: 'எந்த வரிசையிலும் செய்யலாம். பின்னர் எல்லாவற்றையும் மாற்றலாம்.',
    stepPeople: 'உங்கள் ஆட்களைச் சேர்க்கவும்',
    stepPeopleBody: 'பெயரும் தினக்கூலியும் போதும். அவர்களுக்கு ஆப் தேவையில்லை.',
    stepSite: 'தளம் சேர்க்கவும்',
    stepSiteBody: 'ஒவ்வொரு தளத்தின் செலவையும் பார்க்கவும்.',
    stepClient: 'வாடிக்கையாளரைச் சேர்க்கவும்',
    stepClientBody: 'விசாரணை, பில், பாக்கி எல்லாம் ஒரே இடத்தில்.',
    stepEstimate: 'மதிப்பீடு உருவாக்கவும்',
    stepEstimateBody: 'வாடிக்கையாளர் ஒப்புக்கொண்டதும் பில்லாக மாற்றவும்.',
    done: 'முடிந்தது',
    hide: 'இந்தப் பட்டியலை மறை',
    addPerson: 'ஒருவரைச் சேர்',
    addPersonBody: 'அவர்களுக்கு ஆப் தேவையில்லை. வேண்டுமானால் பின்னர் இணைப்பை அனுப்பவும்.',
    name: 'பெயர்',
    phone: 'தொலைபேசி (விருப்பம்)',
    phoneHint: 'நாட்டுக் குறியீட்டுடன், எ.கா. +91',
    dailyWage: 'தினக்கூலி (விருப்பம்)',
    save: 'சேர்',
    added: '{name} சேர்க்கப்பட்டார்.',
    alreadyHere: 'இந்த எண்ணுடன் ஒருவர் ஏற்கனவே குழுவில் இருக்கிறார்.',
    rateNotSaved: '{name} சேர்க்கப்பட்டார், ஆனால் தினக்கூலி சேமிக்கப்படவில்லை. அவரது பக்கத்தில் அமைக்கவும்.',
    badPhone: 'தொலைபேசி எண்ணைச் சரிபார்க்கவும். +91 போன்ற நாட்டுக் குறியீட்டைச் சேர்க்கவும்.',
    badWage: 'தினக்கூலியை எண்ணாக உள்ளிடவும்.',
    sendLink: 'சேரும் இணைப்பை அனுப்பு',
  },
  ar: {
    attendance: 'الحضور',
    tasks: 'المهام',
    sites: 'المواقع والميزانيات',
    firstTitle: 'جهّز منشأتك',
    firstBody: 'نفّذها بأي ترتيب. يمكنك تغيير كل شيء لاحقًا.',
    stepPeople: 'أضف العاملين لديك',
    stepPeopleBody: 'الاسم والأجر اليومي. لا يحتاجون إلى التطبيق.',
    stepSite: 'أضف موقعًا',
    stepSiteBody: 'اعرف تكلفة كل موقع.',
    stepClient: 'أضف عميلًا',
    stepClientBody: 'اجمع استفساراته وفواتيره ومستحقاته في مكان واحد.',
    stepEstimate: 'أنشئ عرض سعر',
    stepEstimateBody: 'حوّله إلى فاتورة عند موافقة العميل.',
    done: 'تم',
    hide: 'إخفاء هذه القائمة',
    addPerson: 'إضافة شخص',
    addPersonBody: 'لا يحتاج إلى التطبيق. أرسل له رابطًا لاحقًا إن أراد استخدامه.',
    name: 'الاسم',
    phone: 'الهاتف (اختياري)',
    phoneHint: 'مع رمز الدولة، مثل ‎+91',
    dailyWage: 'الأجر اليومي (اختياري)',
    save: 'إضافة',
    added: 'تمت إضافة {name}.',
    alreadyHere: 'يوجد في الفريق شخص بهذا الرقم.',
    rateNotSaved: 'تمت إضافة {name}، لكن لم يُحفظ الأجر اليومي. حدّده في صفحته.',
    badPhone: 'تحقق من رقم الهاتف. أضف رمز الدولة، مثل ‎+91.',
    badWage: 'أدخل الأجر اليومي كرقم.',
    sendLink: 'إرسال رابط الانضمام',
  },
};
