/** Slices 5.1 and 5.2: approve all, undo, hints, rollups. Wording follows the phone's strings in all four languages. */
import type { PluralForms } from '@/i18n';
import type { Localized } from '@/lib/company/localized';

export interface PendingWords {
  approveAllShown: string;
  approveAllTitle: PluralForms;
  approveAllSkipped: PluralForms;
  approvedMany: string;
  reviewedMany: string;
  approvedOne: string;
  rejectedOne: string;
  undo: string;
  sentToReview: string;
  noBillYet: string;
  capOver: string;
  policyFlagged: string;
  decisionNote: string;
  confirm: string;
  vendorBills: PluralForms;
  unpaidBills: PluralForms;
  blockedTasks: PluralForms;
  unmarked: string;
  attention: string;
}

export const pendingWords: Localized<PendingWords> = {
  en: {
    approveAllShown: 'Approve all shown',
    approveAllTitle: {
      one: 'Approve {n} request, {amount}?',
      other: 'Approve {n} requests, {amount}?',
    },
    approveAllSkipped: {
      one: '{n} needs a closer look and is left out.',
      other: '{n} need a closer look and are left out.',
    },
    approvedMany: '{n} approved',
    reviewedMany: '{n} reviewed',
    approvedOne: 'Approved · {name}',
    rejectedOne: 'Rejected · {name}',
    undo: 'Undo',
    sentToReview: 'Sent',
    noBillYet: 'No bill yet',
    capOver: 'Over cap',
    policyFlagged: 'Over policy',
    decisionNote: 'Add a note, optional',
    confirm: 'Confirm',
    vendorBills: { one: '{n} vendor bill to confirm', other: '{n} vendor bills to confirm' },
    unpaidBills: { one: '{n} unpaid bill', other: '{n} unpaid bills' },
    blockedTasks: { one: '{n} blocked task', other: '{n} blocked tasks' },
    unmarked: '{n} not marked today',
    attention: 'Needs attention',
  },
  ta: {
    approveAllShown: 'காட்டியவை அனைத்தையும் ஒப்புக்கொள்',
    approveAllTitle: {
      one: '{n} கோரிக்கை, {amount} ஒப்புக்கொள்ளவா?',
      other: '{n} கோரிக்கைகள், {amount} ஒப்புக்கொள்ளவா?',
    },
    approveAllSkipped: { other: '{n} கவனமாகப் பார்க்க வேண்டியவை, சேர்க்கவில்லை.' },
    approvedMany: '{n} ஒப்புக்கொள்ளப்பட்டது',
    reviewedMany: '{n} பார்க்கப்பட்டது',
    approvedOne: 'ஒப்புக்கொள்ளப்பட்டது · {name}',
    rejectedOne: 'நிராகரிக்கப்பட்டது · {name}',
    undo: 'செயல்தவிர்',
    sentToReview: 'அனுப்பப்பட்டது',
    noBillYet: 'இன்னும் பில் இல்லை',
    capOver: 'வரம்பு மீறல்',
    policyFlagged: 'கொள்கையை மீறியது',
    decisionNote: 'குறிப்பு சேர்க்கவும், விருப்பமானது',
    confirm: 'உறுதிசெய்',
    vendorBills: { one: 'உறுதிசெய்ய {n} விற்பனையாளர் பில்', other: 'உறுதிசெய்ய {n} விற்பனையாளர் பில்கள்' },
    unpaidBills: { one: '{n} செலுத்தப்படாத பில்', other: '{n} செலுத்தப்படாத பில்கள்' },
    blockedTasks: { one: '{n} தடைப்பட்ட பணி', other: '{n} தடைப்பட்ட பணிகள்' },
    unmarked: 'இன்று {n} பேருக்கு குறிக்கவில்லை',
    attention: 'கவனம் தேவை',
  },
  hi: {
    approveAllShown: 'सब दिखाए गए स्वीकृत करें',
    approveAllTitle: { other: '{n} अनुरोध, {amount} स्वीकृत करें?' },
    approveAllSkipped: {
      one: '{n} को ध्यान से देखना है, इसलिए छोड़ा गया।',
      other: '{n} को ध्यान से देखना है, इसलिए छोड़े गए।',
    },
    approvedMany: '{n} स्वीकृत',
    reviewedMany: '{n} की समीक्षा हुई',
    approvedOne: 'स्वीकृत · {name}',
    rejectedOne: 'अस्वीकृत · {name}',
    undo: 'पूर्ववत करें',
    sentToReview: 'भेज दिया',
    noBillYet: 'अभी बिल नहीं',
    capOver: 'सीमा से ऊपर',
    policyFlagged: 'नीति से ऊपर',
    decisionNote: 'नोट जोड़ें, वैकल्पिक',
    confirm: 'पुष्टि करें',
    vendorBills: { other: 'पुष्टि के लिए {n} वेंडर बिल' },
    unpaidBills: { one: '{n} बिना भुगतान वाला बिल', other: '{n} बिना भुगतान वाले बिल' },
    blockedTasks: { one: '{n} अटका हुआ काम', other: '{n} अटके हुए काम' },
    unmarked: 'आज {n} की हाज़िरी नहीं लगी',
    attention: 'ध्यान चाहिए',
  },
  ar: {
    approveAllShown: 'الموافقة على كل المعروض',
    approveAllTitle: {
      one: 'الموافقة على طلب واحد، {amount}؟',
      two: 'الموافقة على طلبين، {amount}؟',
      few: 'الموافقة على {n} طلبات، {amount}؟',
      many: 'الموافقة على {n} طلباً، {amount}؟',
      other: 'الموافقة على {n} طلب، {amount}؟',
    },
    approveAllSkipped: {
      one: 'طلب واحد يحتاج إلى مراجعة أدق وتم استبعاده.',
      other: '{n} تحتاج إلى مراجعة أدق وتم استبعادها.',
    },
    approvedMany: 'تمت الموافقة على {n}',
    reviewedMany: 'تمت مراجعة {n}',
    approvedOne: 'تمت الموافقة · {name}',
    rejectedOne: 'مرفوض · {name}',
    undo: 'تراجع',
    sentToReview: 'تم الإرسال',
    noBillYet: 'لا فاتورة بعد',
    capOver: 'فوق الحد',
    policyFlagged: 'خارج السياسة',
    decisionNote: 'أضف ملاحظة، اختيارية',
    confirm: 'تأكيد',
    vendorBills: {
      one: 'فاتورة مورد واحدة بانتظار التأكيد',
      two: 'فاتورتا مورد بانتظار التأكيد',
      few: '{n} فواتير موردين بانتظار التأكيد',
      many: '{n} فاتورة مورد بانتظار التأكيد',
      other: '{n} فاتورة مورد بانتظار التأكيد',
    },
    unpaidBills: {
      one: 'فاتورة واحدة غير مدفوعة',
      two: 'فاتورتان غير مدفوعتان',
      few: '{n} فواتير غير مدفوعة',
      many: '{n} فاتورة غير مدفوعة',
      other: '{n} فاتورة غير مدفوعة',
    },
    blockedTasks: {
      one: 'مهمة واحدة متعثرة',
      two: 'مهمتان متعثرتان',
      few: '{n} مهام متعثرة',
      many: '{n} مهمة متعثرة',
      other: '{n} مهمة متعثرة',
    },
    unmarked: '{n} لم يُسجَّل حضورهم اليوم',
    attention: 'يحتاج انتباهاً',
  },
};
