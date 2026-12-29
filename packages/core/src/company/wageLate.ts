/**
 * Worked days a wage payment misses: attendance changed after the payment was made, and
 * worked days before the first period somebody is ever paid for. The server refuses a second
 * payment over a paid period, so without a word here such days would simply never be paid.
 *
 * An attendance row holds its current value and when it was first marked, last changed and
 * removed, not what it said before. So a day first marked after the payment is certain, and a
 * changed one is only "changed": the days paid and the days marked now are shown beside it.
 */
import { attendanceHoursText, workedDaysText } from './workday';
import type { AttendanceMark, AttendanceStatus, CalendarPayRule } from './workday';
import type { CompanyEntry } from './index';

/** One attendance day with its history, removed ones included. */
export interface AttendanceTouch {
  readonly memberId: string;
  readonly day: string;
  /** What it says now; for a removed mark, what it said when it was removed. */
  readonly status: AttendanceStatus;
  readonly removed: boolean;
  readonly firstAt: string;
  readonly changedAt: string;
}

export interface WageChange {
  readonly entryId: string;
  /** `under`: worked days are not in the payment. `over`: the payment has more than is marked now. */
  readonly kind: 'under' | 'over';
  /** Every day in `days` was first marked (or removed) after the payment, not merely changed. */
  readonly certain: boolean;
  readonly days: readonly string[];
  readonly unit: 'days' | 'hours';
  readonly paid: string;
  readonly now: string;
  /** No later payment covers a later period, so the server lets this one be undone. */
  readonly last: boolean;
}

type Marks = Iterable<
  AttendanceMark & { readonly hours?: string | undefined; readonly otHours?: string | undefined }
>;

/**
 * Payments of this person whose days changed since: the latest one, and any that touches the
 * period on screen. A payment for a fixed amount or for pieces does not depend on days. When the
 * days paid match the days marked now there is nothing to say, whatever changed in between, and a
 * different number typed by the payer is never enough by itself.
 */
export function wageChangesAfterPayment(input: {
  readonly entries: readonly CompanyEntry[];
  readonly touches: readonly AttendanceTouch[];
  readonly marks: Marks;
  readonly rule: CalendarPayRule;
  readonly memberId: string;
  readonly start: string;
  readonly end: string;
}): WageChange[] {
  const marks = [...input.marks];
  const mine = input.touches.filter((x) => x.memberId === input.memberId);
  const payments = input.entries.filter(
    (e) =>
      e.kind === 'wage_payment' &&
      e.memberId === input.memberId &&
      !e.deleted &&
      e.periodStart !== null &&
      e.periodEnd !== null,
  );
  const latest = payments.reduce((max, e) => (e.periodEnd! > max ? e.periodEnd! : max), '');
  const out: WageChange[] = [];
  for (const e of payments) {
    const from = e.periodStart!;
    const to = e.periodEnd!;
    if (to !== latest && !(from <= input.end && to >= input.start)) continue;
    const unit = e.calcMode === 'days_rate' ? 'days' : e.calcMode === 'hours_rate' ? 'hours' : null;
    const paid = unit === 'days' ? e.days : unit === 'hours' ? e.hours : null;
    if (!unit || !paid) continue;
    const now =
      (unit === 'days'
        ? workedDaysText(marks, input.memberId, from, to, input.rule)
        : attendanceHoursText(marks, input.memberId, from, to).hours) || '0';
    const diff = Number(now) - Number(paid);
    if (!Number.isFinite(diff) || diff === 0) continue;
    const paidAt = Date.parse(e.createdAt);
    const isNew = (x: AttendanceTouch): boolean => Date.parse(x.firstAt) > paidAt;
    const changed = mine.filter(
      (x) => x.day >= from && x.day <= to && Date.parse(x.changedAt) > paidAt,
    );
    const days =
      diff > 0
        ? changed.filter((x) => !x.removed && x.status !== 'absent')
        : // A day first marked after the payment was never in it, so it cannot have lowered it.
          changed.filter((x) => !isNew(x) && (x.removed ? x.status !== 'absent' : true));
    if (days.length === 0) continue;
    out.push({
      entryId: e.id,
      kind: diff > 0 ? 'under' : 'over',
      certain: days.every((x) => (diff > 0 ? isNew(x) : x.removed)),
      days: days.map((x) => x.day).sort(),
      unit,
      paid: String(Number(paid)),
      now,
      last: to === latest,
    });
  }
  return out;
}

/**
 * Worked days marked before `start` for somebody never paid wages here. Once a later period is
 * paid the server refuses these, so the payer is asked first; null when there are none.
 */
export function unpaidDaysBefore(
  entries: readonly CompanyEntry[],
  marks: Iterable<AttendanceMark>,
  memberId: string,
  start: string,
): { readonly from: string; readonly days: string } | null {
  if (
    entries.some(
      (e) =>
        e.kind === 'wage_payment' && e.memberId === memberId && !e.deleted && e.periodEnd !== null,
    )
  )
    return null;
  const worked = [...marks].filter(
    (m) => m.memberId === memberId && m.day < start && m.status !== 'absent',
  );
  if (worked.length === 0) return null;
  const from = worked.reduce((min, m) => (m.day < min ? m.day : min), worked[0]!.day);
  return { from, days: String(worked.reduce((n, m) => n + (m.status === 'half' ? 0.5 : 1), 0)) };
}

const TEXT = {
  en: {
    added: 'Marked after payment: {dates}.',
    changed: 'Attendance changed after payment: {dates}.',
    removed: 'Marks removed after payment: {dates}.',
    days: 'Days paid: {paid}. Days marked now: {now}.',
    hours: 'Hours paid: {paid}. Hours marked now: {now}.',
    under: 'Some work may be unpaid.',
    over: 'This may be paid too much.',
    undo: 'Open payment to undo it',
    next: 'This payment can no longer be undone here. Settle the difference in the next payment.',
    earlier: 'Worked before this period and never paid. Days: {days}, from {date}.',
    earlierWhy: 'After you pay this period, those days can no longer be paid here.',
    from: 'Pay from {date}',
  },
  hi: {
    added: 'भुगतान के बाद दर्ज: {dates}.',
    changed: 'भुगतान के बाद हाज़िरी बदली: {dates}.',
    removed: 'भुगतान के बाद हाज़िरी हटाई गई: {dates}.',
    days: 'भुगतान हुए दिन: {paid}. अब दर्ज दिन: {now}.',
    hours: 'भुगतान हुए घंटे: {paid}. अब दर्ज घंटे: {now}.',
    under: 'कुछ काम का भुगतान बाकी हो सकता है।',
    over: 'शायद ज़्यादा भुगतान हो गया है।',
    undo: 'वापस लेने के लिए भुगतान खोलें',
    next: 'यह भुगतान अब यहाँ वापस नहीं लिया जा सकता। अंतर अगले भुगतान में ठीक करें।',
    earlier: 'इस अवधि से पहले काम किया, भुगतान नहीं हुआ। दिन: {days}, {date} से।',
    earlierWhy: 'इस अवधि का भुगतान करने के बाद उन दिनों का भुगतान यहाँ नहीं हो सकेगा।',
    from: '{date} से भुगतान करें',
  },
  ta: {
    added: 'பணம் கொடுத்த பிறகு குறிக்கப்பட்டது: {dates}.',
    changed: 'பணம் கொடுத்த பிறகு வருகை மாற்றப்பட்டது: {dates}.',
    removed: 'பணம் கொடுத்த பிறகு வருகை நீக்கப்பட்டது: {dates}.',
    days: 'பணம் கொடுத்த நாள்கள்: {paid}. இப்போது குறித்த நாள்கள்: {now}.',
    hours: 'பணம் கொடுத்த மணிநேரம்: {paid}. இப்போது குறித்த மணிநேரம்: {now}.',
    under: 'சில வேலைக்குப் பணம் கொடுக்காமல் இருக்கலாம்.',
    over: 'அதிகமாகப் பணம் கொடுத்திருக்கலாம்.',
    undo: 'ரத்து செய்ய பணப் பதிவைத் திறக்கவும்',
    next: 'இந்தப் பணப் பதிவை இனி இங்கே ரத்து செய்ய முடியாது. வித்தியாசத்தை அடுத்த முறை சரிசெய்யவும்.',
    earlier: 'இந்தக் காலத்துக்கு முன் வேலை செய்தும் பணம் கொடுக்கவில்லை. நாள்கள்: {days}, {date} முதல்.',
    earlierWhy: 'இந்தக் காலத்துக்குப் பணம் கொடுத்த பிறகு அந்த நாள்களுக்கு இங்கே பணம் கொடுக்க முடியாது.',
    from: '{date} முதல் பணம் கொடு',
  },
  ar: {
    added: 'سُجّل بعد الدفع: {dates}.',
    changed: 'تغيّر الحضور بعد الدفع: {dates}.',
    removed: 'أُزيل الحضور بعد الدفع: {dates}.',
    days: 'الأيام المدفوعة: {paid}. الأيام المسجّلة الآن: {now}.',
    hours: 'الساعات المدفوعة: {paid}. الساعات المسجّلة الآن: {now}.',
    under: 'قد يكون هناك عمل غير مدفوع.',
    over: 'ربما دُفع أكثر من المستحق.',
    undo: 'افتح الدفعة للتراجع عنها',
    next: 'لم يعد بالإمكان التراجع عن هذه الدفعة هنا. سوِّ الفرق في الدفعة التالية.',
    earlier: 'عمل قبل هذه الفترة ولم يُدفع له. الأيام: {days}، من {date}.',
    earlierWhy: 'بعد دفع هذه الفترة لن يمكن دفع تلك الأيام هنا.',
    from: 'ادفع من {date}',
  },
} as const;

const fill = (text: string, values: Record<string, string>): string =>
  text.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);
const words = (lang: string): (typeof TEXT)[keyof typeof TEXT] =>
  TEXT[(lang in TEXT ? lang : 'en') as keyof typeof TEXT];

/** What to say under a payment whose days changed, and what can be done about it. */
export function wageChangeText(
  change: WageChange,
  lang: string,
  date: (iso: string) => string,
  canUndo: boolean,
): { readonly text: string; readonly action: string | null } {
  const w = words(lang);
  const dates = change.days.slice(0, 4).map(date).join(', ') + (change.days.length > 4 ? ' …' : '');
  const head = !change.certain ? w.changed : change.kind === 'under' ? w.added : w.removed;
  const undo = canUndo && change.last;
  return {
    text: [
      fill(head, { dates }),
      fill(w[change.unit], { paid: change.paid, now: change.now }),
      w[change.kind],
      ...(undo ? [] : [w.next]),
    ].join(' '),
    action: undo ? w.undo : null,
  };
}

/** The offer to start somebody's first payment at their first worked day. */
export function unpaidBeforeText(
  before: { readonly from: string; readonly days: string },
  lang: string,
  date: (iso: string) => string,
): { readonly text: string; readonly action: string } {
  const w = words(lang);
  const day = date(before.from);
  return {
    text: `${fill(w.earlier, { days: before.days, date: day })} ${w.earlierWhy}`,
    action: fill(w.from, { date: day }),
  };
}
