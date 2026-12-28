/**
 * Copy for Family members: everyone joins with their own Waves
 * account and a phone number verified by a code.
 *
 * Tamil, Hindi and Arabic are translated here too: the strings test refuses an
 * English sentence left in another language's table.
 */

export interface FamilyStrings {
  refusalNeedsAccount: string;
  refusalNeedsPhone: string;
  addMyNumber: string;
  // Joining by link or QR.
  joinNeedsPhoneTitle: string;
  joinNeedsPhoneBody: string;
  joinNeedsPhone: string;
  // Your account: why you were sent, and changing the number.
  gateFamilyBody: string;
  changeNumber: string;
  /** {date} */
  changeFrom: string;
  changeTitle: string;
  changeBody: string;
  changeTooSoon: string;
  changed: string;
  phoneTaken: string;
}

export const familyEn: FamilyStrings = {
  refusalNeedsAccount:
    'Family groups only have people with their own Waves account. Invite them by phone number instead.',
  refusalNeedsPhone:
    'Family groups need a verified phone number. Add yours in Settings, Your account.',
  addMyNumber: 'Add my phone number',
  joinNeedsPhoneTitle: 'Add your phone number to join',
  joinNeedsPhoneBody:
    'Family members join with their own Waves account, so everyone sees the same money. Verify your number, then come back here and join.',
  joinNeedsPhone: 'Verify your phone number to join this group.',
  gateFamilyBody: 'Family groups need a verified phone number. Add yours below, then go back.',
  changeNumber: 'Change number',
  changeFrom: 'You can change it from {date}',
  changeTitle: 'New phone number',
  changeBody:
    'We send a code to the new number. When you enter it, the new number replaces the old one.',
  changeTooSoon: 'You can change your number a week after it was added.',
  changed: 'Your number is changed.',
  phoneTaken: 'That number is already on another Waves account.',
};

export const familyTa: FamilyStrings = {
  refusalNeedsAccount:
    'குடும்பக் குழுக்களில் சொந்த Waves கணக்கு உள்ளவர்கள் மட்டுமே இருப்பார்கள். அவர்களை எண்ணால் அழையுங்கள்.',
  refusalNeedsPhone:
    'குடும்பக் குழுக்களுக்குச் சரிபார்க்கப்பட்ட தொலைபேசி எண் தேவை. அமைப்புகள், உங்கள் கணக்கில் சேர்க்கவும்.',
  addMyNumber: 'என் தொலைபேசி எண்ணைச் சேர்',
  joinNeedsPhoneTitle: 'சேர உங்கள் தொலைபேசி எண்ணைச் சேர்க்கவும்',
  joinNeedsPhoneBody:
    'குடும்ப உறுப்பினர்கள் தங்கள் சொந்த Waves கணக்குடன் சேர்கிறார்கள், அதனால் எல்லோரும் ஒரே பணக் கணக்கைப் பார்க்கிறார்கள். எண்ணைச் சரிபார்த்து, இங்கே திரும்பி வந்து சேருங்கள்.',
  joinNeedsPhone: 'இந்தக் குழுவில் சேர உங்கள் தொலைபேசி எண்ணைச் சரிபார்க்கவும்.',
  gateFamilyBody:
    'குடும்பக் குழுக்களுக்குச் சரிபார்க்கப்பட்ட தொலைபேசி எண் தேவை. கீழே சேர்த்துவிட்டுத் திரும்புங்கள்.',
  changeNumber: 'எண்ணை மாற்று',
  changeFrom: '{date} முதல் மாற்றலாம்',
  changeTitle: 'புதிய தொலைபேசி எண்',
  changeBody: 'புதிய எண்ணுக்குக் குறியீடு அனுப்புவோம். அதை உள்ளிட்டதும், புதிய எண் பழையதை மாற்றும்.',
  changeTooSoon: 'எண் சேர்க்கப்பட்ட ஒரு வாரம் கழித்து அதை மாற்றலாம்.',
  changed: 'உங்கள் எண் மாற்றப்பட்டது.',
  phoneTaken: 'அந்த எண் ஏற்கனவே வேறொரு Waves கணக்கில் உள்ளது.',
};

export const familyHi: FamilyStrings = {
  refusalNeedsAccount:
    'परिवार और जोड़े वाले समूहों में सिर्फ़ अपने Waves खाते वाले लोग होते हैं। उन्हें फ़ोन नंबर से न्योता दें।',
  refusalNeedsPhone: 'परिवार और जोड़े वाले समूहों के लिए सत्यापित फ़ोन नंबर चाहिए। सेटिंग्स, आपका खाता में जोड़ें।',
  addMyNumber: 'मेरा फ़ोन नंबर जोड़ें',
  joinNeedsPhoneTitle: 'जुड़ने के लिए अपना फ़ोन नंबर जोड़ें',
  joinNeedsPhoneBody:
    'परिवार के सदस्य अपने Waves खाते से जुड़ते हैं, ताकि सबको पैसों का एक ही हिसाब दिखे। नंबर सत्यापित करें, फिर यहाँ लौटकर जुड़ें।',
  joinNeedsPhone: 'इस समूह से जुड़ने के लिए अपना फ़ोन नंबर सत्यापित करें।',
  gateFamilyBody: 'परिवार और जोड़े वाले समूहों के लिए सत्यापित फ़ोन नंबर चाहिए। नीचे जोड़ें, फिर वापस जाएँ।',
  changeNumber: 'नंबर बदलें',
  changeFrom: 'आप इसे {date} से बदल सकते हैं',
  changeTitle: 'नया फ़ोन नंबर',
  changeBody: 'हम नए नंबर पर कोड भेजते हैं। कोड डालते ही नया नंबर पुराने की जगह ले लेगा।',
  changeTooSoon: 'नंबर जोड़ने के एक हफ़्ते बाद आप उसे बदल सकते हैं।',
  changed: 'आपका नंबर बदल गया है।',
  phoneTaken: 'यह नंबर पहले से किसी और Waves खाते पर है।',
};

export const familyAr: FamilyStrings = {
  refusalNeedsAccount:
    'مجموعات العائلة تضم فقط من لديهم حساب خاص في Waves. ادعهم برقم الهاتف بدلًا من ذلك.',
  refusalNeedsPhone: 'مجموعات العائلة تحتاج إلى رقم هاتف موثّق. أضف رقمك من الإعدادات، حسابك.',
  addMyNumber: 'إضافة رقم هاتفي',
  joinNeedsPhoneTitle: 'أضف رقم هاتفك للانضمام',
  joinNeedsPhoneBody:
    'ينضم أفراد العائلة بحساباتهم الخاصة في Waves، فيرى الجميع الحساب نفسه. وثّق رقمك ثم عد إلى هنا وانضم.',
  joinNeedsPhone: 'وثّق رقم هاتفك للانضمام إلى هذه المجموعة.',
  gateFamilyBody: 'مجموعات العائلة تحتاج إلى رقم هاتف موثّق. أضف رقمك أدناه ثم ارجع.',
  changeNumber: 'تغيير الرقم',
  changeFrom: 'يمكنك تغييره بدءًا من {date}',
  changeTitle: 'رقم الهاتف الجديد',
  changeBody: 'نرسل رمزًا إلى الرقم الجديد. عند إدخاله يحلّ الرقم الجديد محل القديم.',
  changeTooSoon: 'يمكنك تغيير رقمك بعد أسبوع من إضافته.',
  changed: 'تم تغيير رقمك.',
  phoneTaken: 'هذا الرقم مسجّل بالفعل على حساب آخر في Waves.',
};

/** By language, for code that reads the language without a hook (`friendlyError`). */
export const familyByLanguage: Readonly<Record<string, FamilyStrings>> = {};
