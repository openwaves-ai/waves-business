/**
 * i18n from day one (TDR §11): en, ta, hi and now ar, with locale-aware money
 * and date formatting everywhere. Notification copy lives in
 * @waves/core/notifications so the server sends the same words.
 *
 * The phone's own language is the default and always will be. What sits on top
 * of it now is a choice — `LanguageProvider` in `./language` — because the
 * phone is one setting for one person and this app is used by people who read
 * one language and set their phone to another. Somebody in Chennai with an
 * English phone reads Tamil faster than they read English.
 *
 * Arabic is the first right-to-left language here, and it is more than a fourth
 * column of strings — the whole layout mirrors. React Native does that itself
 * when `I18nManager.isRTL` is true, and it decides that once, natively, at
 * launch. `extra.supportsRTL` in app.json is what lets the native side honour
 * it; `./language` is where the restart that a direction change needs is
 * explained rather than hidden.
 *
 * React Native mirrors more than it gets credit for: with
 * `doLeftAndRightSwapInRTL` — true by default — it swaps `left`/`right` in
 * styles, reverses `flexDirection: 'row'` and flips `textAlign`. So the
 * `marginLeft`s and `paddingRight`s scattered through this app are not bugs in
 * an RTL layout, and rewriting them to `marginStart`/`paddingEnd` would change
 * nothing at all.
 *
 * What it cannot mirror is an **icon**, because an icon is content rather than
 * layout. `chevron-forward` keeps pointing right in a screen that now runs the
 * other way, so "next" points backwards. `directionalIcon` in @waves/ui is the
 * fix, and every arrow in the app goes through it.
 */

import { familyEn, type FamilyStrings } from './family';
import { claimEn, type ClaimStrings } from './claim';
import { createContext, useContext } from 'react';
import type { ActivityText } from '@/lib/companyActivity';
import type { ChangedThing } from '@/lib/refusedChange';
import { getLocales } from 'expo-localization';

import {
  LEAVE_TYPE_NAMES,
  type LeaveTypeNames,
  dialingCodeForCountry,
  railsFor,
  RailId,
  resolveCurrency,
  setDefaultLocale,
  setFallbackCurrency,
  type CategoryId,
  type CurrencyCode,
} from '@waves/core';

import { setDemoGroupName } from '@/demo/label';

export enum Language {
  En = 'en',
  Ta = 'ta',
  Hi = 'hi',
  Ar = 'ar',
}

/** Every language this app speaks, in the order the picker lists them. */
export const LANGUAGES: readonly Language[] = [Language.En, Language.Ta, Language.Hi, Language.Ar];

/** The languages that read right to left. */
export const RTL_LANGUAGES: readonly Language[] = [Language.Ar];

/**
 * What each language calls itself, and what English calls it.
 *
 * The endonym leads. Somebody looking for their own language is scanning for
 * the shape of their own script, and "Tamil" written in Latin letters is not
 * that shape — it is the name of their language in a language they may not
 * read. The English gloss follows for everyone else.
 */
export const LANGUAGE_NAMES: Readonly<Record<Language, { own: string; english: string }>> = {
  [Language.En]: { own: 'English', english: 'English' },
  [Language.Ta]: { own: 'தமிழ்', english: 'Tamil' },
  [Language.Hi]: { own: 'हिन्दी', english: 'Hindi' },
  [Language.Ar]: { own: 'العربية', english: 'Arabic' },
};

export function isRtlLanguage(language: Language): boolean {
  return RTL_LANGUAGES.includes(language);
}

/**
 * The forms a phrase takes as its number changes.
 *
 * English has two and the app was written as though every language does:
 * `${n} expense${n === 1 ? '' : 's'}` appeared in nine files. That is not a
 * shortcut, it is a claim — that "one" and "not one" is the whole of it — and
 * it is false in three of the four languages here. Arabic has six categories
 * and treats 2, 11 and 100 differently; Tamil and Hindi do not build plurals by
 * suffix at all, so the English trick produces a word that does not exist.
 *
 * `other` is the only required form because it is the only one every language
 * uses. `Intl.PluralRules` decides which of the rest apply, so a table that
 * fills in `one` and `other` is correct English and correct Tamil, and a table
 * that fills in all six is correct Arabic.
 */
export interface PluralForms {
  readonly zero?: string;
  readonly one?: string;
  readonly two?: string;
  readonly few?: string;
  readonly many?: string;
  readonly other: string;
}

/**
 * The dictation failure messages, threaded into `dictationError` from the caller.
 *
 * `dictationError` lives in `lib/dictation.ts`, deliberately free of React so it
 * can be tested without a device — so it cannot reach `useStrings` itself. The
 * screen that owns the mic passes this in, the same way the other non-hook
 * helpers here receive their strings.
 */
export interface DictationErrorStrings {
  readonly notAllowed: string;
  readonly noSpeech: string;
  readonly audioBusy: string;
  readonly network: string;
  readonly languageNotSupported: string;
  readonly stopped: string;
}

/**
 * The plural rules for the four languages Waves speaks, written out.
 *
 * `Intl.PluralRules` is not in the Hermes build this app ships on. It is not
 * merely inaccurate there — the constructor throws, so every plural in the app
 * silently fell through to the `other` form and the home screen read "across 1
 * groups". A `catch` that turns a missing API into the wrong word is worse than
 * no plural support at all, because nothing about it looks broken in a test.
 *
 * These are CLDR's rules for the cardinal case, which is all this is used for.
 * A language Waves does not speak still gets the one/other rule, which is right
 * for most European languages and no worse than the old behaviour anywhere.
 */
function selectRule(locale: string, count: number): Intl.LDMLPluralRule | null {
  const language = locale.toLowerCase().split(/[-_]/)[0];

  if (language === 'ar') {
    const mod100 = count % 100;
    if (count === 0) return 'zero';
    if (count === 1) return 'one';
    if (count === 2) return 'two';
    if (mod100 >= 3 && mod100 <= 10) return 'few';
    if (mod100 >= 11 && mod100 <= 99) return 'many';
    return 'other';
  }

  // Tamil and Hindi both take `one` for exactly one. Hindi also takes it for 0,
  // which English does not — "0 बदलाव है" is right and "0 changes" is too.
  if (language === 'hi') return count === 0 || count === 1 ? 'one' : 'other';
  if (language === 'en' || language === 'ta') return count === 1 ? 'one' : 'other';

  // A language Waves does not speak. Let Intl answer if it can.
  return null;
}

/**
 * Picks the form and puts the number in it.
 *
 * `{n}` is replaced with the count formatted for the locale, not with
 * `String(count)` — an Egyptian Arabic locale writes ١٢ and a phrase that says
 * "12" beside Arabic words is a phrase in two number systems.
 */
export function plural(locale: string, count: number, forms: PluralForms): string {
  // Our own rules first, Intl only for a language we do not ship. Asking the
  // platform about the four languages we already know the answer for makes the
  // wording depend on which Android build somebody happens to be holding.
  let rule = selectRule(locale, count);
  if (rule === null) {
    try {
      rule = new Intl.PluralRules(locale).select(count);
    } catch {
      rule = count === 1 ? 'one' : 'other';
    }
  }

  let shown = String(count);
  try {
    shown = new Intl.NumberFormat(locale).format(count);
  } catch {
    // A locale Intl will not take is not a reason to render nothing.
  }

  return (forms[rule] ?? forms.other).replaceAll('{n}', shown);
}

export interface UiStrings {
  family: FamilyStrings;
  claim: ClaimStrings;
  calendar: {
    title: string;
    today: string;
    upcoming: string;
    comingUp: string;
    seeAll: string;
    agendaFor: string;
    nothingPlanned: string;
    filterAll: string;
    filterLeave: string;
    filterMoney: string;
    filterWork: string;
    filterBirthdays: string;
    add: string;
    addHoliday: string;
    addEvent: string;
    recordLeave: string;
    requestLeave: string;
    myDates: string;
    kindHoliday: string;
    kindLeave: string;
    kindWage: string;
    kindVendorBill: string;
    kindCustomerBill: string;
    kindAdvance: string;
    kindTask: string;
    kindEvent: string;
    kindBirthday: string;
    kindAnniversary: string;
    birthdayOf: string;
    anniversaryOf: PluralForms;
    overdue: string;
    overdueItems: PluralForms;
    totalDue: string;
    nothingDue: string;
    nothingOverdue: string;
    nothingUpcoming: string;
    leaveTypeNames: LeaveTypeNames;
    leaveCasual: string;
    leaveSick: string;
    leaveOther: string;
    halfDay: string;
    statusPending: string;
    statusApproved: string;
    statusRejected: string;
    holidayName: string;
    holidayTitle: string;
    holidayPlaceholder: string;
    eventTitle: string;
    eventPeople: string;
    eventEveryone: string;
    eventSite: string;
    eventDate: string;
    eventTimeLabel: string;
    eventSiteLabel: string;
    eventOptional: string;
    eventTitlePlaceholder: string;
    eventSearch: string;
    eventSelected: string;
    eventCreate: string;
    eventSave: string;
    person: string;
    startDate: string;
    endDate: string;
    reason: string;
    leaveType: string;
    save: string;
    cancel: string;
    approve: string;
    reject: string;
    withdraw: string;
    remove: string;
    decisionNote: string;
    decisionTitle: string;
    /** Toasts after the decision sheet; {name} is the person. */
    leaveApprovedToast: string;
    leaveRejectedToast: string;
    errName: string;
    errTitle: string;
    errRange: string;
    errHalfDay: string;
    errOverlap: string;
    errWindow: string;
    errBeforeJoined: string;
    errPeople: string;
    errTime: string;
    birthday: string;
    datesTitle: string;
    datesSubtitle: string;
    joinedLabel: string;
    selectDate: string;
    showBirthday: string;
    showBirthdayHint: string;
    clear: string;
    paidHolidays: string;
    paidHolidaysHint: string;
    paidLeave: string;
    paidLeaveHint: string;
    leavePolicy: string;
    leavePolicyHint: string;
    leavePolicyRow: string;
    leaveTypeAdd: string;
    leaveTypeEdit: string;
    leaveTypeName: string;
    leaveAccrual: string;
    leaveCarry: string;
    leaveCarryHint: string;
    leaveCarryCap: string;
    leaveAnnualCap: string;
    leaveNoLimit: string;
    leavePaid: string;
    leavePaidHint: string;
    leaveOverdraw: string;
    leaveOverdrawHint: string;
    leaveActive: string;
    leaveParked: string;
    leaveNone: string;
    leavePerMonth: string;
    leaveCarries: string;
    leaveResets: string;
    leaveErrName: string;
    leaveErrAccrual: string;
    leaveErrCap: string;
    leaveRemoveTitle: string;
    leaveRemoveBody: string;
    leaveTypeNone: string;
    leaveLeft: string;
    leaveAfter: string;
    /** A count of leave days, "1 day" / "2.5 days": the {n} in the lines below. */
    leaveDayCount: PluralForms;
    leaveDaysSelected: string;
    leaveDaysAvailable: string;
    leaveBalances: string;
    leaveEarned: string;
    leaveTaken: string;
    leaveRequested: string;
    upcomingTimeOff: string;
    leaveOverBalance: string;
    leaveCannotApprove: string;
    wageRuleNote: string;
    leaveOnDay: string;
    pendingLeaveTitle: PluralForms;
  };
  /** A small tag on a just-created group row. */
  tagNew: string;
  home: string;
  members: string;
  /** "3 members" under a group. `members` on its own is a heading, not a count. */
  memberCount: PluralForms;
  notJoinedYet: string;
  /** A list failed to load — shown in place of the empty state so a network
   *  error never reads as "you have nothing". */
  loadError: string;
  loadErrorBody: string;
  couldNotSave: string;
  retry: string;
  /** The ten categories of TDR §8, in the language the phone is set to. */
  categories: Record<CategoryId, string>;
  /**
   * The three cards before sign-in. They were literals in `Onboarding.tsx`
   * until Arabic arrived — which meant the very first screen of an app being
   * launched in the Gulf was in English, and told the reader about rupees and
   * UPI apps. The first screen is the worst place to be somewhere else.
   */
  onboarding: readonly { title: string; body: string }[];
  /** The comment thread on an expense. */
  comments: {
    /** Author label for the current user's own comment. */
    you: string;
    /** Formatting-toolbar accessibility labels. */
    bold: string;
    italic: string;
    strike: string;
  };
  /** The receipt markup editor (pen + text over an image). */
  annotate: {
    clear: string;
  };
  add: string;
  cancel: string;
  skip: string;
  next: string;
  getStarted: string;
  /**
   * The two words on the account screen that have to be in the reader's own
   * language even when the app is in the wrong one — because "Language" is what
   * somebody who has opened the app in a language they cannot read is hunting
   * for, and a row labelled in that same unreadable language is no help at all.
   */
  language: string;
  /**
   * The words that are on almost every screen.
   *
   * "Back" appeared as an English literal in nineteen files, "Close" in seven.
   * Translating each one where it stood would have meant nineteen chances to
   * write a different word for the same button, so they live here once. Nothing
   * belongs in this group unless it is genuinely the same word everywhere —
   * a label that means something slightly different on two screens is two
   * labels, and sharing it is how translations go subtly wrong.
   */
  common: {
    /** The app's name — a wordmark, the same in every locale (not translated). */
    appName: string;
    back: string;
    /** Generic 'Loading…' — the spoken label a skeleton screen carries. */
    loading: string;
    undo: string;
    close: string;
    cancel: string;
    save: string;
    edit: string;
    remove: string;
    delete: string;
    done: string;
    /** Accessibility prefix for a disclosure's info toggle — "About {title}". */
    about: string;
    guest: string;
    name: string;
    yourName: string;
    ok: string;
    /**
     * A 429 from an edge function, said without a number.
     *
     * The server knows exactly how many seconds are left and sends them in
     * `Retry-After`; these two sentences deliberately do not repeat it. A
     * countdown in a sentence needs plural agreement, and Arabic has six forms
     * where English has two — so a template with `{seconds}` in it is either
     * wrong in Arabic or a plural table for a message nobody should be seeing
     * twice. The client picks between them on the length of the wait.
     */
    tooFastMoment: string;
    tooFastLater: string;
  };
  /** Getting the whole ledger out, in full and for free (ADR-012). */
  exportData: {
    exportFailed: string;
    title: string;
    format: string;
    json: string;
    csv: string;
    pdf: string;
    whatToExport: string;
    allMyGroups: string;
    preparing: string;
    ready: string;
    webNote: string;
    shareTitle: string;
  };
  /**
   * A per-group export to PDF or Excel, reached from the group's ••• menu. A
   * client-side statement built from the local mirror — distinct from the
   * account-wide data export under Settings.
   */
  groupExport: {
    /** The format picker. */
    formatLabel: string;
    pdf: string;
    excel: string;
    pdfHint: string;
    excelHint: string;
    /** Action + busy + success. */
    generate: string;
    preparing: string;
    ready: string;
    shareTitle: string;
    /** Shown when this build's native binary predates expo-print. */
    updateNeeded: string;
    exportFailed: string;
    generatedOn: string;
    footer: string;
    /** Table + sheet column headers. */
    colDate: string;
    colAmount: string;
    colStatus: string;
    colMember: string;
    colBalance: string;
  };
  /** Settings > App updates: is this build running an over-the-air update. */
  otaUpdates: {
    row: string;
    builtIn: string;
    overTheAir: string;
    channel: string;
    runtime: string;
    check: string;
    checking: string;
    downloading: string;
    upToDateTitle: string;
    ready: string;
    restart: string;
    failed: string;
    unavailable: string;
    /** The root banner once an update has downloaded in the background. */
    bannerTitle: string;
    bannerBody: string;
    bannerRestart: string;
    bannerRestartA11y: string;
    bannerDismiss: string;
    /** The App updates screen: installed version, store update, improvements. */
    build: string;
    updatedOn: string;
    storeTitle: string;
    storeAvailable: string;
    storeUpdate: string;
    storeCurrent: string;
    improvementsTitle: string;
    technical: string;
    updateId: string;
  };
  /** Settings > Pending changes: every queued change, with why it is waiting. */
  pendingChanges: {
    row: string;
    intro: string;
    empty: string;
    created: string;
    attempts: string;
    lastError: string;
    blockedBy: string;
    retry: string;
    retryAll: string;
    discard: string;
    discardTitle: string;
    discardBody: string;
    copy: string;
    copied: string;
    headline: PluralForms;
    allSynced: string;
    notSynced: string;
    needsLook: string;
    refusedNote: string;
    waiting: string;
    status: string;
    stuckShort: string;
    copyHint: string;
  };
  /** Light, dark, or follow the phone. */
  theme: {
    title: string;
    light: string;
    dark: string;
    lightHint: string;
    darkHint: string;
    /** "Currently {scheme}" — the phone's own setting, on the follow-phone row. */
    currently: string;
    /** Settings-row subtitle when following the phone. */
    followingPhone: string;
    footnote: string;
  };
  /** Which networks sync may use, and what the banner says while it waits. */
  twoStep: {
    row: string;
    rowHint: string;
    title: string;
    bannerVerify: string;
    bannerVerifyGeneric: string;
    wrongCode: string;
    locked: string;
    updateWaves: string;
    tryLater: string;
    checkFailed: string;
    verified: string;
    verifyFirst: string;
    newPhoneTitle: string;
    newPhoneBody: string;
    codeLabel: string;
    continue: string;
    checkAgain: string;
    confirmPrompt: string;
    showCode: string;
    yourCode: string;
    newCodeIn: string;
    codeHint: string;
    authenticatorTitle: string;
    authenticatorOn: string;
    authenticatorSteps: string;
    copyKey: string;
    copied: string;
    openAuthenticator: string;
    noAuthenticatorApp: string;
    confirm: string;
    addAuthenticator: string;
    replaceAuthenticator: string;
    requireTitle: string;
    requireHint: string;
    requireConfirmTitle: string;
    requireConfirmBody: string;
    requireConfirmOld: string;
    requireOn: string;
    requireOffTitle: string;
    requireOffBody: string;
    requireOff: string;
    peopleTitle: string;
    approve: string;
    decline: string;
    approveTitle: string;
    declineTitle: string;
    approveBody: string;
    declineBody: string;
    resetTitle: string;
    resetBody: string;
    reset: string;
    newPhoneRow: string;
    memberOn: string;
    moreFor: string;
  };
  sync: {
    refusal: {
      twoStep: string;
      companyGroup: string;
      adminOnly: string;
      notMember: string;
      archived: string;
      notFound: string;
      conflict: string;
      guestExpired: string;
      memberLeft: string;
      companySlot: string;
      generic: string;
    };
    title: string;
    wifi: string;
    wifiHint: string;
    cellular: string;
    cellularHint: string;
    both: string;
    bothHint: string;
    footnote: string;
    /** Screen-reader suffix on the chosen network row ("Wi‑Fi, selected"). */
    selected: string;
    /** Banner while holding the queue for Wi‑Fi. */
    waitingWifi: string;
    /** Banner while holding the queue for mobile data. */
    waitingCellular: string;
    /** What the refused change was about, before its name: "Vendor: Sharma Traders". */
    changed: Record<ChangedThing, string>;
    /** Before the reason, under the name of the change. */
    notSaved: string;
    /** Opens the form again with what the person typed. */
    openAgain: string;
    vendorNotSaved: string;
    discardTitle: string;
    discardBody: string;
  };
  lock: {
    subtitle: string;
    requireShort: string;
    requireHint: string;
    footnoteShort: string;
    title: string;
    appLock: string;
    unlockPrompt: string;
    unlockFallback: string;
    turnOnPrompt: string;
    turnOffPrompt: string;
    requireHintAndroid: string;
    unsupportedAndroid: string;
    unsupported: string;
    allowScreenshots: string;
    allowScreenshotsHint: string;
    graceImmediate: string;
    graceSeconds: PluralForms;
    graceMinutes: PluralForms;
    signOut: string;
    signOutQuestion: string;
    signOutGuestWarning: string;
    staySignedIn: string;
    learnMore: string;
    learnTitle: string;
    learnTransit: string;
    learnRest: string;
    learnLimits: string;
    accountTitle: string;
    accountSub: string;
    email: string;
    phone: string;
    verified: string;
    addContact: string;
    devicesSub: string;
    activeNow: string;
    seeAll: string;
    dataTitle: string;
    dataSub: string;
    hideAmounts: string;
    hideAmountsHint: string;
    deleteRow: string;
    deleteHint: string;
  };
  /** The page shown for a link the app has no screen for. */
  lostPage: {
    title: string;
    body: string;
    action: string;
  };
  /** The sheet behind Sign out: what leaves the phone with the account, and
   *  the two things you can do about it before you go. */
  signOutSheet: {
    /** Callout title above the guest warning in `lock.signOutGuestWarning`. */
    guestTitle: string;
    /** "Signed in as {email}" — the line under the sheet's title, so the
     *  account being left is named rather than assumed. Omitted for a guest,
     *  who has no address. */
    signedInAs: string;
    /** Said when the queue is empty and every photo has been sent. Scoped to
     *  the ledger on purpose: the backup-key row can appear beside it, and a
     *  reassurance that claimed *everything* comes back would then contradict
     *  the line right under it. */
    allSafeBody: string;
    /** Said when something on this device has not reached the account. It
     *  points at the rows below it, so it must never be shown without them. */
    atRiskBody: string;
    /** The rows under that line. `otherUnsent` counts queued changes to shared
     *  groups (its detail line names them), `personalUnsent` the private
     *  records on the Personal tab, `refused` the ones the server turned down,
     *  which will never go on their own, `receiptsUnsent` the photos still only
     *  on the phone, and `draftsUnsent` the forms somebody had started but
     *  never submitted — those live in the drafts table, which the sign-out
     *  wipe deletes. */
    otherUnsent: PluralForms;
    personalUnsent: PluralForms;
    refused: PluralForms;
    /** Why a refusal is not waiting for a better signal. */
    refusedHint: string;
    /** Shown on the door after the server ended this phone's session. */
    sessionLost: string;
    draftsUnsent: PluralForms;
    /** Shown when nothing can be sent right now — offline, or on a connection
     *  the sync setting does not allow. */
    offlineHint: string;
    syncNow: string;
    syncing: string;
    /** Sending finished with something still queued. */
    syncFailed: string;
    /** Writes everything on the device to a file and opens the share sheet. */
    copyNow: string;
    copying: string;
    copyFailed: string;
    /** "Saved {file}" — `{file}` is the file name. */
    copySaved: string;
    /** Title on the system share sheet. */
    copyShareTitle: string;
  };
  /** The devices screen and the free-tier two-device cap. */
  /** The connected-apps screen: AI assistants authorised over OAuth, and revoking them. */
  connectedApps: {
    title: string;
    row: string;
    rowHint: string;
    /** The Settings row's hint once the list has loaded: how many are connected. */
    rowCount: PluralForms;
    rowNone: string;
    intro: string;
    connectedOn: string;
    disconnect: string;
    confirmTitle: string;
    confirmBody: string;
    disconnected: string;
    couldNotDisconnect: string;
    emptyTitle: string;
    emptyBody: string;
    emptyLink: string;
    scopeProfile: string;
    scopeEmail: string;
    scopePhone: string;
    scopeOther: string;
    unnamed: string;
  };
  devices: {
    couldNotSignOut: string;
    signedOutElsewhere: string;
    title: string;
    subtitle: string;
    infoFree: string;
    infoPaid: string;
    infoBody: string;
    learnMore: string;
    learnTitle: string;
    learnBody: string;
    activeTitle: string;
    otherTitle: string;
    sortBy: string;
    sortLast: string;
    sortName: string;
    addDevice: string;
    addTitle: string;
    addBody: string;
    signOutAllTitle: string;
    thisDevice: string;
    signedOut: string;
    lastActive: string;
    signOutOthers: string;
    eraseOthers: string;
    eraseOthersHint: string;
    signOutOthersHint: string;
    signedOutOthers: PluralForms;
    onlyThisDevice: string;
    historyNote: string;
    gateTitle: string;
    /** The count card: "{active} devices", "{limit} allowed", and the sentence under them. */
    gateDevices: string;
    gateAllowed: string;
    gateDetail: string;
    gateBody: string;
    gateAction: string;
    gateDismiss: string;
  };
  yourData: {
    title: string;
    rowHint: string;
    exportSection: string;
    exportHint: string;
  };
  /** The account screen and its three faces. */
  account: {
    facePaying: string;
    faceSettings: string;
    /** The app's own settings, named apart from a business's settings where both are offered. */
    appSettings: string;
    saved: string;
    displayName: string;
    /** One line in the name editor: who sees it. */
    displayNameHint: string;
    /** One line in the address editor: why it is asked for. */
    addressHint: string;
    currencyLabel: string;
    currencyFromCountry: string;
    currencyChosen: string;
    countryRequired: string;
    addressTitle: string;
    addressOptional: string;
    addressPlaceholder: string;
    you: string;
    /** Title of the sheet that changes your profile photo. */
    updatePhoto: string;
    /** The line under it: the sheet offers ways to add one. */
    updatePhotoBody: string;
    /** Take a new one with the camera, rather than picking a saved one. */
    takeNewPhoto: string;
    /** Pick one already on the phone. */
    chooseFromLibrary: string;
    /** Take the current photo away, leaving initials. */
    removePhoto: string;
    howPeoplePayYou: string;
    yourRailDetails: string;
    handleWrong: string;
    railLinkNote: string;
    railManualNote: string;
    nothingToAdd: string;
    sectionAccount: string;
    sectionHelp: string;
    sectionPreferences: string;
    sectionData: string;
    sectionBackup: string;
    contactUs: string;
    yourAccount: string;
    yourAccountHint: string;
    finishTitle: string;
    finishName: string;
    finishNameHint: string;
    finishPhoto: string;
    finishPhotoHint: string;
    finishContact: string;
    finishContactHint: string;
    finishCountry: string;
    finishCountryHint: string;
    finishPayment: string;
    finishPaymentHint: string;
    notifications: string;
    themeRow: string;
    dollarRow: string;
    dollarAsk: string;
    dollarFootnote: string;
    languageFollowingPhone: string;
    languageRestartHint: string;
    languageRestartHintBack: string;
    restartTitle: string;
    restartNow: string;
    restartBannerMirror: string;
    restartNowMirror: string;
    restartNowUnmirror: string;
    restartBannerUnmirror: string;
    languageFooterNote: string;
    lockOn: string;
    lockOff: string;
    signOutGuestHint: string;
    signOutHint: string;
  };
  /** The assistant's own chrome: intro card, Free teaser, typed composer. */
  assistant: {
    composerPlaceholder: string;
    composerLabel: string;
    composerSend: string;
    composerTypeInstead: string;
    composerUseMic: string;
  };
  companyActivity: {
    you: string;
    youObj: string;
    all: string;
    money: string;
    attendance: string;
    tasks: string;
    people: string;
    vendors: string;
    yesterday: string;
    showOlder: string;
    subtitle: string;
    searchActivity: string;
    filter: string;
    empty: string;
    statusPresent: string;
    statusHalf: string;
    statusAbsent: string;
    expense: string;
    expenseFor: string;
    allowance: string;
    allowanceFor: string;
    advance: string;
    wages: string;
    reimbursed: string;
    cashReturned: string;
    companyPaid: string;
    approved: string;
    rejected: string;
    attendanceOne: string;
    attendanceMany: PluralForms;
    taskAssigned: string;
    taskDone: string;
    taskBlocked: string;
    joined: string;
    joinedManager: string;
    added: string;
    markedNotEmployed: string;
    left: string;
    vendorBill: string;
    vendorBillPending: string;
    vendorBillRejected: string;
    vendorPayment: string;
    vendorAdvance: string;
    vendorReceived: string;
    estimateCreated: string;
    billCreated: string;
    billPaid: string;
    /** Short bold title per row; the sentence goes underneath. */
    heads: Readonly<Record<ActivityText, string>>;
  };
  companyDocs: {
    title: string;
    estimate: string;
    bill: string;
    all: string;
    estimates: string;
    bills: string;
    unpaid: string;
    syncing: string;
    draft: string;
    sent: string;
    accepted: string;
    declined: string;
    part_paid: string;
    paid: string;
    newEstimate: string;
    newBill: string;
    customer: string;
    phone: string;
    date: string;
    description: string;
    qty: string;
    rate: string;
    amount: string;
    addItem: string;
    removeItem: string;
    discount: string;
    notes: string;
    subtotal: string;
    total: string;
    payments: string;
    amountLeft: string;
    dueDate: string;
    noDueDate: string;
    overdue: string;
    dueOn: string;
    remind: string;
    markReceived: string;
    upiTitle: string;
    upiScan: string;
    upiCopy: string;
    upiShare: string;
    upiAdd: string;
    billTo: string;
    estimateFor: string;
    recordPayment: string;
    sharePdf: string;
    convert: string;
    edit: string;
    delete: string;
    save: string;
    notFound: string;
    linkedBill: string;
    linkedEstimate: string;
    footer: string;
    nameError: string;
    itemsError: string;
    itemError: string;
    addTax: string;
    taxName: string;
    taxRate: string;
    removeTax: string;
    taxNumber: string;
    taxError: string;
    discountError: string;
    totalError: string;
    below_paidError: string;
    paymentNotRecorded: string;
    amountError: string;
    overError: string;
    failed: string;
    deleteTitle: string;
    deleteBody: string;
    searchLabel: string;
    searchPlaceholder: string;
    addLabel: string;
    /** Its own figure under the tiles, never part of the bills' total. */
    estimatesOpenTotal: string;
    billsCount: PluralForms;
    noDocsTitle: string;
    noDocsBody: string;
    createBill: string;
    noMatch: string;
    selectCustomer: string;
    pickClient: string;
    itemsCount: string;
    notesOptional: string;
    paymentStatus: string;
    saveShare: string;
    createdBy: string;
    acceptedBy: string;
    declinedBy: string;
    activity: string;
    nextAction: string;
    add: string;
    duplicate: string;
    print: string;
    markSent: string;
    paymentEvt: string;
    viewAll: string;
    showLess: string;
    editEstimate: string;
    editBill: string;
    saveChanges: string;
    preview: string;
    estimateNo: string;
    billNo: string;
    status: string;
    detailsTitle: string;
  };
  company: {
    attendanceTitle: string;
    attendanceMine: string;
    attendanceEmpty: string;
    attendancePresent: string;
    attendanceHalf: string;
    attendanceAbsent: string;
    attendanceMarkAll: string;
    approveAllShown: string;
    approveAllTitle: PluralForms;
    approveAllSkipped: PluralForms;
    approvedMany: string;
    reviewedMany: string;
    sentToReview: string;
    rejectedOne: string;
    swipeApprove: string;
    swipeReject: string;
    attendancePresentCount: string;
    earnedWeekDays: PluralForms;
    earnedWeekHours: PluralForms;
    shareSlip: string;
    payslipTitle: string;
    payslipEmployee: string;
    payslipPeriod: string;
    payslipPaidOn: string;
    payslipDays: string;
    payslipWages: string;
    payslipAllowances: string;
    payslipGross: string;
    payslipAdvanceCut: string;
    payslipDeductions: string;
    payslipNet: string;
    payslipPaidNow: string;
    payslipStillDue: string;
    payslipFooter: string;
    attendanceSearch: string;
    attendanceDepartment: string;
    workToday: string;
    attendanceNote: string;
    attendanceNotePlaceholder: string;
    attendanceHalfDay: string;
    attendanceMark: string;
    attendanceClear: string;
    attendanceFilters: string;
    attendanceStatus: string;
    attendanceNotMarked: string;
    attendanceMore: string;
    attendanceDailyView: string;
    attendanceWeeklyView: string;
    attendanceMonthlyView: string;
    attendanceSetStatus: string;
    attendanceMarkAllAbsent: string;
    attendanceOnLeave: string;
    attendanceLeaveApplied: string;
    attendanceLeave: string;
    attendanceSaving: string;
    attendanceMember: string;
    attendanceMarkHoliday: string;
    attendanceHolidayEdit: string;
    attendancePrevious: string;
    attendanceNext: string;
    attendanceSaved: string;
    attendanceOverwriteTitle: string;
    attendanceOverwriteBody: PluralForms;
    attendanceNoMatch: string;
    attendanceNoMatchBody: string;
    attendanceClearFilters: string;
    attendanceMarkShownBody: string;
    attendanceTasks: PluralForms;
    attendancePreviousMonth: string;
    attendanceNextMonth: string;
    tabDetails: string;
    editEmployee: string;
    changeEmploymentType: string;
    deleteEmployee: string;
    deleteEmployeeTitle: string;
    deleteEmployeeBody: string;
    deleteHasHistory: string;
    statusActive: string;
    attendanceMonthTitle: string;
    daysPresent: string;
    viewReport: string;
    viewFullAttendance: string;
    birthdayJoining: string;
    addBirthdayJoining: string;
    joiningDate: string;
    detailPhone: string;
    detailEmail: string;
    detailMileage: string;
    workTitle: string;
    departments: string;
    department: string;
    departmentNone: string;
    departmentAdd: string;
    departmentRename: string;
    departmentRemove: string;
    departmentActions: string;
    departmentNameError: string;
    departmentsNone: string;
    departmentOwner: string;
    departmentEmpty: string;
    /** Remove a department that still has people: what happens to them. {name} is the department. */
    departmentRemoveBody: PluralForms;
    workSearch: string;
    workAllTasks: string;
    workDueToday: string;
    workCompleted: string;
    workMineTasks: string;
    workFilter: string;
    workTime: string;
    workNoTime: string;
    workMine: string;
    workEmpty: string;
    workByDate: string;
    workByPerson: string;
    workByStatus: string;
    workOverdue: string;
    workPriority: string;
    workPrioNormal: string;
    workPrioUrgent: string;
    workPrioVeryUrgent: string;
    workLateOn: string;
    workOpenN: string;
    workDoneN: string;
    workNoTasks: string;
    workNoTasksHint: string;
    workNoMatch: string;
    workNoneForYou: string;
    workShowTeam: string;
    workBlockedInTeam: string;
    workExport: string;
    workExportRange: string;
    workThisWeek: string;
    workThisMonth: string;
    workCustom: string;
    workFrom: string;
    workTo: string;
    workReportType: string;
    workRepList: string;
    workRepPerson: string;
    workRepSite: string;
    workRepOverdue: string;
    workExportSub: string;
    exportPayments: string;
    exportTasks: string;
    workFileFormat: string;
    workGenerate: string;
    workRepListSub: string;
    workRepPersonSub: string;
    workRepSiteSub: string;
    workRepOverdueSub: string;
    workColNumber: string;
    workColTitle: string;
    workColDate: string;
    workColStatus: string;
    workColOpen: string;
    workColTotal: string;
    workCompletion: string;
    workDaysLate: string;
    workAdd: string;
    workEdit: string;
    workTitleField: string;
    workPerson: string;
    workSite: string;
    workNoSite: string;
    workTodo: string;
    workDoing: string;
    workDone: string;
    workHeaderSub: string;
    workBlocked: string;
    workReason: string;
    workNote: string;
    workDue: string;
    workNotesOptional: string;
    workDueDate: string;
    workDueTime: string;
    workRepeat: string;
    workRemove: string;
    workStatus: string;
    workUpdateStatus: string;
    workAddNote: string;
    workSeeAll: string;
    workSaveError: string;
    taskDescription: string;
    taskDescriptionHint: string;
    taskResponsible: string;
    taskHelpers: string;
    taskHelpersNone: string;
    taskHelpersMax: string;
    taskAssignTitle: string;
    taskAssignN: string;
    workAlsoOn: string;
    taskPeople: PluralForms;
    taskDeadline: string;
    taskPhotoLabel: string;
    taskAddPhoto: string;
    taskVoiceTitle: string;
    taskVoiceBody: string;
    taskSave: string;
    taskNeedTitle: string;
    taskNeedPeople: string;
    taskBadDay: string;
    taskPhotoFailed: string;

    tab: string;
    listTitle: string;
    listSubtitle: string;
    currentCompany: string;
    myStatement: string;
    summary: string;
    employees: string;
    addEntry: string;
    periodMonth: string;
    periodLast: string;
    periodAll: string;
    balance: string;
    companyOwesYou: string;
    settled: string;
    companyOwesAll: string;
    employeesOweAll: string;
    addEmployee: string;
    employeeId: string;
    employeeIdOptional: string;
    addEmployeeId: string;
    employeeIdTaken: string;
    fromPastCompany: string;
    fromPastCompanyBody: string;
    pastSearch: string;
    pastEmpty: string;
    pastAddSelected: string;
    pastFrom: string;
    pastLoadFailed: string;
    welcomeEmployee: string;
    brought: string;
    expenses: string;
    bata: string;
    advances: string;
    wages: string;
    paidOut: string;
    returned: string;
    byCategory: string;
    entries: string;
    none: string;
    noEmployees: string;
    /** Empty People tab for a new company: title and one helper line above Add employee. */
    noEmployeesTitle: string;
    noEmployeesHelper: string;
    pending: string;
    rejected: string;
    kExpense: string;
    kAllowance: string;
    kAdvance: string;
    kWages: string;
    kWriteoff: string;
    leaveCompanyOwes: string;
    leaveTheyOwe: string;
    leaveAllSettled: string;
    leaveSettleNow: string;
    leaveWriteOff: string;
    leaveWriteOffTitle: string;
    leaveWriteOffBody: string;
    undoReasonLabel: string;
    leaveWriteOffConfirm: string;
    leaveReasonTitle: string;
    leaveReasonResigned: string;
    leaveReasonJobOver: string;
    leaveReasonRemoved: string;
    leaveReasonAbsconded: string;
    leaveReasonDeceased: string;
    leaveReasonOther: string;
    writeoffTooHigh: string;
    undoPayment: string;
    undoTitle: string;
    undoBody: string;
    undoDone: string;
    undoLaterDepends: string;
    undoNotAllowed: string;
    undoReasonRequired: string;
    undoFailed: string;
    restoreTitle: string;
    restoreHint: string;
    salaryPayment: string;
    tabOverview: string;
    tabManagers: string;
    tabPayments: string;
    /** The bottom bar only: a fifth of the screen wide. */
    tabVendors: string;
    tabMyTeam: string;
    barPeople: string;
    barPending: string;
    barMore: string;
    barTeam: string;
    teamTabTasks: string;
    moreBudgets: string;
    moreStatements: string;
    agentsTitle: string;
    agentsAllow: string;
    agentsAllowHint: string;
    agentsApproval: string;
    agentsApprovalHint: string;
    agentsConnected: string;
    agentsEmpty: string;
    agentsActivity: string;
    agentsActivityEmpty: string;
    agentsRevoke: string;
    agentsActions: string;
    agentsLastUsed: string;
    agentsNeverUsed: string;
    companyRulesTitle: string;
    moreSettings: string;
    moreSettingsHint: string;
    tileCurrency: string;
    tileDetails: string;
    tileBranding: string;
    tileBrandingHint: string;
    pendingNone: string;
    pendingNoneBody: string;
    pendingVendorBills: PluralForms;
    pendingUnpaidBills: PluralForms;
    pendingBlockedTasks: PluralForms;
    pendingUnmarked: string;
    teamLine: string;
    pillOwner: string;
    /** Employee and manager views: the section listing the company owners, and the line under each name. */
    ownersTitle: string;
    ownersHint: string;
    statOwes: string;
    statPending: PluralForms;
    statPaidMonth: string;
    statVsLast: string;
    statAdvances: string;
    qaInvite: string;
    qaRecord: string;
    overviewActiveToday: string;
    overviewPresent: string;
    overviewAbsent: string;
    overviewUnmarked: string;
    ovBell: string;
    overviewOnLeave: string;
    ovAttendance: string;
    ovPickDate: string;
    ovVsLast: string;
    ovTaskDone: string;
    ovEscAdvance: string;
    ovEscExpense: string;
    ovEscPool: string;
    ovEscBill: string;
    ovEscAbsent: PluralForms;
    ovEscBlocked: string;
    ovAgoNow: string;
    ovAgoMin: string;
    ovAgoHour: string;
    ovAgoDay: string;
    ovAllClearBody: string;
    ovAttention: string;
    ovPresentOf: string;
    ovAllMarked: string;
    ovMarkAttendance: string;
    ovComingUp: string;
    ovOverdue: string;
    ovBlocked: string;
    ovNothingToPay: string;
    ovNoPaymentsYet: string;
    ovNoAdvancesOut: string;
    ovPayrollRun: string;
    ovPaidMonth: string;
    /** The same total where there is room to say whom it covers; `statPaidMonth` is staff only. */
    ovPaidOut: string;
    ovAdvances: string;
    ovCrore: string;
    ovAllClear: string;
    ovPaymentsPendingN: PluralForms;
    ovAttendanceToday: string;
    ovSeeAll: string;
    ovEmptyTitle: string;
    ovEmptyBody: string;
    ovEditLayout: string;
    ovLayoutHint: string;
    ovResetLayout: string;
    ovHiddenCards: string;
    ovHideCard: string;
    ovAddCard: string;
    ovMoveUp: string;
    ovMoveDown: string;
    ovAlwaysFirst: string;
    ovCardAttendance: string;
    ovCardMoney: string;
    ovCardAttention: string;
    ovCardUpcoming: string;
    ovCardActivity: string;
    ovCardBudget: string;
    ovCardStats: string;
    ovCardQuick: string;
    ovCardWorkday: string;
    ovCardTeam: string;
    ovGlance: string;
    ovTilePayments: string;
    ovTileTasks: string;
    ovTileAdvances: string;
    ovNeedBlockedN: PluralForms;
    ovNeedApproveN: PluralForms;
    ovNeedTotal: string;
    ovNeedOverdueN: PluralForms;
    ovNeedDue: string;
    ovCardGlance: string;
    ovCardNeeds: string;
    ovCardMoneyActions: string;
    ovCardComingUp: string;
    ovCdTasksN: PluralForms;
    ovCdThisWeek: string;
    ovCdApprovalsN: PluralForms;
    ovCdWaiting: string;
    ovAddBill: string;
    ovCreateInvoice: string;
    overviewNoOwes: string;
    overviewNoPaid: string;
    overviewNoAdvances: string;
    qaAddTask: string;
    tkAll: string;
    tkLater: string;
    tkScheduled: string;
    tkSites: PluralForms;
    tkMore: string;
    tkNone: string;
    tkMenu: string;
    tkViewAll: string;

    tasksCount: PluralForms;
    attHalfDay: string;
    attNotMarked: string;
    employmentType: string;
    empTypeFullTime: string;
    empTypePartTime: string;
    empTypeContractor: string;
    empTypeNone: string;
    qaAddEmployee: string;
    searchEmployees: string;
    filterEmployees: string;
    peopleSortName: string;
    peopleShowAdmins: string;
    empFilterAll: string;
    viewStatement: string;
    notEmployed: string;
    markNotEmployed: string;
    markEmployed: string;
    employmentHint: string;
    employmentDate: string;
    employmentNote: string;
    employmentPool: string;
    employmentIdTaken: string;
    employmentBlocked: string;
    employmentDenied: string;
    employmentFailed: string;
    employmentInvalidDate: string;
    employeeIdInUseBy: string;
    restoreWithoutId: string;
    pickNewId: string;
    newEmployeeId: string;
    employeeOptions: string;
    noEmployeesMatch: string;
    qaAdvance: string;
    hierTitle: string;
    viewAll: string;
    needsOtherOwner: string;
    secondOwnerTitle: string;
    secondOwnerHint: string;
    secondOwnerFrom: string;
    secondOwnerFromHint: string;
    voiceAdd: string;
    voiceCurrency: string;
    voiceNotYet: string;
    voicePendingNone: string;
    voicePendingReview: string;
    voicePendingMine: string;
    voiceEntryCard: string;
    voiceAttendanceCard: string;
    voiceWhenToday: string;
    voiceWhenYesterday: string;
    voiceAskAmount: string;
    voiceAskWho: string;
    voiceAskUnknown: string;
    voiceAskWhich: string;
    voiceOwnerOnly: string;
    voiceConfirm: string;
    voiceSaved: string;
    voiceSpendAll: string;
    voiceSpendAllCat: string;
    voiceSpendMine: string;
    voiceSpendMineCat: string;
    voiceSpendNone: string;
    voiceSpendTop: string;
    dailyRateHint: string;
    mileageRateHint: string;
    policiesHint: string;
    totalPending: string;
    recentTransactions: string;
    viewPending: string;
    expandNamed: string;
    collapseNamed: string;
    expandAll: string;
    collapseAll: string;
    paymentsNoneBody: string;
    addSiteBody: string;
    budgetsNone: string;
    budgetsNoneBody: string;
    phoneOptional: string;
    emailOptional: string;
    fullNameRequired: string;
    emailHelper: string;
    roleEmployee: string;
    fromContacts: string;
    fromContactsBody: string;
    recentTitle: string;
    recentNone: string;
    yourBudget: string;
    givenOut: string;
    budgetLeft: string;
    budgetAdjusted: string;
    askTitle: string;
    budgetRequests: string;
    paymentsNone: string;
    yourManager: string;
    yourOwners: string;
    wagesThisMonth: string;
    spentLabel: string;
    advancesLabel: string;
    termAdvanceBody: string;
    termBataBody: string;
    termPendingBody: string;
    employeeCount: PluralForms;
    managerCount: PluralForms;
    ownerCount: PluralForms;
    createCompanyNew: string;
    newTitle: string;
    yourNameOptional: string;
    yourNameHint: string;
    createCompany: string;
    nameLabel: string;
    /** The settings edit sheet, for a business. */
    editBusiness: string;
    businessDescription: string;
    businessDescriptionPlaceholder: string;
    namePlaceholder: string;
    companySettings: string;
    /** Group settings, for a business: the exit menu, its dialogs and the actions section say "business", not "group". */
    bizActions: string;
    bizMuteSub: string;
    bizArchive: string;
    bizArchiveQuestion: string;
    bizArchiveBody: string;
    bizLeave: string;
    bizLeaveHint: string;
    bizLeaveQuestion: string;
    bizLeaveBody: string;
    bizDelete: string;
    bizDeleteQuestion: string;
    gaveMoney: string;
    theySpent: string;
    iSpent: string;
    paidWagesVerb: string;
    hasOfYours: string;
    youOweName: string;
    youHaveOfCompany: string;
    shareWhatsApp: string;
    threadEmpty: string;
    moreOptions: string;
    wageFormula: string;
    canPayPeople: string;
    canPayPeopleHint: string;
    employeeDetails: string;
    permissions: string;
    setDailyRate: string;
    kAllocation: string;
    kPoolReturn: string;
    kPoolAdjustment: string;
    noSite: string;
    cashLeft: string;
    cashWithManagers: string;
    giveCash: string;
    takeBack: string;
    correctCash: string;
    reasonRequired: string;
    poolReasonHint: string;
    payWages: string;
    wagesSheetTitle: string;
    periodThisWeek: string;
    periodLastWeek: string;
    giveAdvance: string;
    wageRateTitle: string;
    willSend: string;
    /** Shown instead of willSend while the phone is online and the save is on its way. */
    sendingNow: string;
    balanceOwesCompany: string;
    balanceCompanyOwes: string;
    wagesAdvanceCut: string;
    wagesAdvanceLeft: string;
    wagesBataIn: string;
    wagesDays: string;
    wagesFixedAmount: string;
    wagesDone: string;
    wagesNoTeam: string;
    correctThis: string;
    correctionNote: string;
    wagesHistory: string;
    tilesHint: string;
    advanceLeft: string;
    frozenNote: string;
    companiesEmpty: string;
    wagesPaidTag: string;
    wagesSetPay: string;
    wagesTeam: string;
    wagesWorkingDays: string;
    wagesTotal: string;
    wagesAll: string;
    wagesPresent: string;
    wagesLeave: string;
    wagesAbsent: string;
    wagesNotMarked: string;
    wagesDailyTag: string;
    wagesFixedTag: string;
    wagesRateTimesDays: PluralForms;
    wagesHours: string;
    wagesPerPiece: string;
    wagesMonthly: string;
    wagesQuantity: string;
    wagesUnit: string;
    wagesRateField: string;
    wagesHoursTimes: string;
    wagesPiecesTimes: string;
    wagesOtPlus: string;
    wagesOtHours: string;
    wagesOtRate: string;
    wagesRecovery: string;
    wagesAddDeduction: string;
    wagesDeductionFor: string;
    wagesDeductionAmount: string;
    wagesRound: string;
    wagesPayNow: string;
    wagesDueIn: string;
    wagesDueTag: string;
    wagesPayDue: string;
    wagesLeftTag: string;
    wagesSavePay: string;
    wagesLineInvalid: string;
    attendanceHoursTitle: string;
    attendanceHoursWorked: string;
    attendanceOtWorked: string;
    attendanceHoursTag: string;
    attendanceOtTag: string;
    wagesSelected: string;
    /** Confirm before recording a wage run. {n} people, {amount} total. */
    wagesConfirmTitle: PluralForms;
    /** Under the confirm, when the status filter hides people who are left out. */
    wagesConfirmHidden: PluralForms;
    wagesProgress: string;
    wagesPartial: string;
    wagesTotalPayout: string;
    wagesPayDate: string;
    wagesPayAction: string;
    wagesAddMember: string;
    wagesGross: string;
    sites: string;
    addSite: string;
    suspendedBanner: string;
    reportCompany: string;
    reportTitle: string;
    reportBody: string;
    reportFraud: string;
    reportIllegal: string;
    reportHarassment: string;
    reportWages: string;
    reportOther: string;
    reportPlaceholder: string;
    reportSend: string;
    reportSent: string;
    reportLimit: string;
    reportFailed: string;
    suspendedReadOnly: string;
    siteName: string;
    siteBudget: string;
    siteSpent: string;
    siteSpentOnly: string;
    siteLeft: string;
    siteOver: string;
    reportsTo: string;
    owners: string;
    manager: string;
    historyMoves: string;
    moveTeamFirst: string;
    kReimbursement: string;
    kCashReturned: string;
    companyPayer: string;
    companyPaidDirect: string;
    companyPaidPoolHint: string;
    companySpentMonth: string;
    catOther: string;
    amountToPay: string;
    expensesPending: PluralForms;
    pendingForPayment: string;
    selectAllBtn: string;
    receiptOne: string;
    readyToSettle: string;
    readyBody: string;
    sendWhatsApp: string;
    markPaid: string;
    tileHistory: string;
    tileSummary: string;
    detailPrivacyTitle: string;
    detailPrivacyBody: string;
    kindGive: string;
    kindSubGive: string;
    kindSubSpent: string;
    kindSubAllowance: string;
    paidBy: string;
    selectPerson: string;
    notesLabel: string;
    notePh: string;
    addReceipt: string;
    todayDate: string;
    tagAll: string;
    tagViewAll: string;
    tagNew: string;
    tagNamePh: string;
    tagAdd: string;
    tagsTitle: string;
    tagsShared: string;
    tagRename: string;
    tagHide: string;
    tagShow: string;
    tagAddedBy: string;
    tagsSearch: string;
    industryTitle: string;
    industryConstruction: string;
    industryTransport: string;
    industryFieldSales: string;
    packAdd: PluralForms;
    savedAnother: string;
    addAnother: string;
    doneBtn: string;
    moreOpen: string;
    qtyPh: string;
    tagSave: string;
    formEmployee: string;
    formAmount: string;
    formDays: string;
    formRate: string;
    formTotal: string;
    formDate: string;
    formNote: string;
    formCategory: string;
    payTo: string;
    returnFrom: string;
    wagesTyped: string;
    wagesDaysRate: string;
    wagesWeekly: string;
    save: string;
    needRate: string;
    needAmount: string;
    removeEntry: string;
    removeTitle: string;
    removeBody: string;
    dailyRate: string;
    rateNotSet: string;
    rateTitle: string;
    rateInvalid: string;
    couldNotSave: string;
    privacyEmployee: string;
    privacyAdmin: string;
    daysAt: PluralForms;
    kMileage: string;
    formDistance: string;
    formRatePerKm: string;
    formFrom: string;
    formTo: string;
    mileageAt: string;
    needDistance: string;
    formDistanceMi: string;
    formRatePerMile: string;
    mileageAtMi: string;
    needDistanceMi: string;
    needMileageRateMi: string;
    mileageRateMi: string;
    distanceUnit: string;
    timeZone: string;
    timeZoneHint: string;
    timeZoneAsk: string;
    timeZoneAskBody: string;
    timeZoneUse: string;
    distanceUnitKm: string;
    distanceUnitMi: string;
    unitKm: string;
    unitMi: string;
    distanceUnitHint: string;
    needMileageRate: string;
    mileageRate: string;
    gstSection: string;
    vendor: string;
    gstin: string;
    gstinBad: string;
    invoiceNo: string;
    gstRate: string;
    gstAmount: string;
    gstBefore: string;
    gstTooBig: string;
    gstTotal: string;
    policiesTitle: string;
    policyReceipt: string;
    policyLimit: string;
    policyWarn: string;
    policyBlock: string;
    policyAddReceipt: string;
    policyAddLimit: string;
    policyHintReceipt: string;
    policyHintLimit: string;
    policyBlocked: string;
    policyFlagged: string;
    /** Employee's entry: the receipt rule wants a bill, none attached yet. */
    billDue: string;
    /** Reviewer's list: the same entry. */
    noBillYet: string;
    perDay: string;
    perMonth: string;
    capitalTitle: string;
    capitalLeft: string;
    capitalSet: string;
    capitalAdd: string;
    capitalTakeOut: string;
    capitalHint: string;
    capAdd: string;
    capAddHint: string;
    capRule: string;
    capDay: string;
    cap3Days: string;
    capWeek: string;
    capMonth: string;
    capYear: string;
    capEveryN: string;
    capDaysLabel: string;
    capPerDay: string;
    capPerDays: PluralForms;
    capPerWeek: string;
    capPerMonth: string;
    capPerYear: string;
    capUseToday: string;
    capUseWeek: string;
    capUseMonth: string;
    capUseYear: string;
    capUseDays: PluralForms;
    capUsage: string;
    capOver: string;
    capHintFlag: string;
    select: string;
    selectAllDue: string;
    payCount: string;
    payCredits: string;
    payTotal: string;
    payExternal: string;
    reimbursedOn: string;
    payAlready: PluralForms;
    payNeedMore: string;
    dupHint: string;
    payTitle: string;
    policyEditorHint: string;
    policyNone: string;
    policyRemove: string;
    policyRemoveBody: string;
    policyLimitLabel: string;
    editEntry: string;
    awaiting: string;
    approve: string;
    reject: string;
    rejectTitle: string;
    rejectHint: string;
    statusApproved: string;
    reviewNote: string;
    approvalsTitle: string;
    approvalsHint: string;
    photos: string;
    takePhoto: string;
    choosePhoto: string;
    removePhoto: string;
    removePhotoTitle: string;
    photoFailed: string;
    photoPrivacy: string;
    introPrivacy: string;
    logoRow: string;
    logoUpload: string;
    logoLink: string;
    logoLinkPlaceholder: string;
    logoUse: string;
    logoRemove: string;
    logoSaved: string;
    /** Screen-reader name of the tappable company logo. */
    changeLogo: string;
    logoLater: string;
    logoLocked: string;
    /** The company asks for two-step and this session has not verified it yet. */
    logoTwoStep: string;
    /** The link under logoTwoStep that opens two-step. */
    logoTwoStepVerify: string;
    logoSyncing: string;
    logoErrEmpty: string;
    logoErrInvalid: string;
    logoErrNotHttps: string;
    logoErrBlocked: string;
    logoErrTimeout: string;
    logoErrNetwork: string;
    logoErrHttp: string;
    logoErrNotImage: string;
    logoErrSvg: string;
    logoErrTooLarge: string;
    logoErrRedirects: string;
    logoErrDecode: string;
    currencyRow: string;
    pendingApprovals: string;
    colType: string;
    colReview: string;
    notCounted: string;
    exportAction: string;
  };
  companyTickets: {
    title: string;
    tOpen: string;
    tEscalated: string;
    tResolved: string;
    newComplaint: string;
    editComplaint: string;
    emptyTitle: string;
    emptyBody: string;
    emptyTab: string;
    seeAll: string;
    clientLabel: string;
    noClient: string;
    pickClient: string;
    searchClients: string;
    titlePh: string;
    detailsPh: string;
    priority: string;
    pLow: string;
    pNormal: string;
    pHigh: string;
    pUrgent: string;
    assignedTo: string;
    assignTo: string;
    you: string;
    someone: string;
    owner: string;
    save: string;
    log: string;
    dueIn: string;
    overdue: string;
    escalatedTo: string;
    escalated: string;
    unitM: string;
    unitH: string;
    unitD: string;
    call: string;
    whatsapp: string;
    reassign: string;
    actStart: string;
    actResolve: string;
    actReopen: string;
    actClose: string;
    resolveTitle: string;
    resolvePh: string;
    solved: string;
    stOpen: string;
    stInProgress: string;
    stResolved: string;
    stClosed: string;
    timeline: string;
    tileOverdue: string;
    tileDue: string;
    tileDays: PluralForms;
    tabComments: string;
    emptyList: string;
    tabDetails: string;
    dueOn: string;
    createdOn: string;
    evCreated: string;
    evAssigned: string;
    evStarted: string;
    evReopened: string;
    evEscalated: string;
    evBy: string;
    commentPh: string;
    send: string;
    edit: string;
    remove: string;
    removeConfirm: string;
    more: string;
    notFound: string;
    hubOverdue: string;
    hubOpen: string;
    hubNone: string;
  };
  companyClients: {
    title: string;
    search: string;
    statActive: string;
    statFollowUp: string;
    statInactive: string;
    newInquiry: string;
    quickActions: string;
    createQuote: string;
    open: string;
    sortName: string;
    tAll: string;
    tInquiries: string;
    tQuotes: string;
    tInvoices: string;
    sortBy: string;
    sortUpdated: string;
    sortAmount: string;
    filterTitle: string;
    fStatus: string;
    fDate: string;
    rAll: string;
    rMonth: string;
    rQuarter: string;
    stUnpaid: string;
    stPartPaid: string;
    stPaid: string;
    fClear: string;
    addClient: string;
    createInvoice: string;
    docInquiry: string;
    docQuote: string;
    docInvoice: string;
    today: string;
    daysAgo: string;
    emptyTitle: string;
    emptyBody: string;
    noMatches: string;
    editClient: string;
    more: string;
    empty: string;
    emptyFilter: string;
    stInquiry: string;
    stQuoted: string;
    stClient: string;
    stLost: string;
    srcWalkIn: string;
    srcCall: string;
    srcWhatsapp: string;
    srcReferral: string;
    srcOther: string;
    namePh: string;
    phonePh: string;
    needPh: string;
    cameFrom: string;
    followUp: string;
    fuToday: string;
    fuTomorrow: string;
    fuThreeDays: string;
    fuPick: string;
    fuNone: string;
    whoFollows: string;
    expectedValue: string;
    addressPh: string;
    newInquirySub: string;
    customerDetails: string;
    inquiryDetails: string;
    needLabel: string;
    saveAnother: string;
    existingCustomer: string;
    viewHistory: string;
    useCustomer: string;
    notThisCustomer: string;
    lastActivity: string;
    historyCounts: string;
    emailPh: string;
    companyPh: string;
    category: string;
    selectCategory: string;
    catPlumbing: string;
    catElectrical: string;
    catCivil: string;
    catInteriors: string;
    catMaintenance: string;
    catOther: string;
    priority: string;
    prNormal: string;
    prUrgent: string;
    prHigh: string;
    notesOpt: string;
    notesPh: string;
    saveInquiry: string;
    save: string;
    followTitle: string;
    saveFailed: string;
    markLost: string;
    reopen: string;
    lostWhy: string;
    lostConfirmTitle: string;
    savedToast: string;
    lostConfirmBody: string;
    lostPrice: string;
    lostOther: string;
    lostSilent: string;
    lostSkip: string;
    tabActivity: string;
    tabBills: string;
    tabDocs: string;
    btnMoney: string;
    btnInquiry: string;
    scheduleFollowUp: string;
    noFollowUpHint: string;
    call: string;
    whatsapp: string;
    overdueSince: string;
    dueAt: string;
    done: string;
    noFollowUp: string;
    notePh: string;
    noteSave: string;
    evCreated: string;
    evNote: string;
    fuOverdueDays: string;
    fuSubToday: string;
    fuSubOverdue: string;
    fuSubOn: string;
    howWent: string;
    outSpoke: string;
    outNoAnswer: string;
    outNotInterested: string;
    noteSpoke: string;
    noteNoAnswer: string;
    noteNotInterested: string;
    fuNotifTitle: string;
    inqTitle: string;
    inqNew: string;
    statInquiries: string;
    statWon: string;
    statRejected: string;
    statPayments: string;
    assignedN: string;
    assignTitle: string;
    assignHint: string;
    assignSave: string;
    inqStOpen: string;
    inqStQuoted: string;
    inqStRejected: string;
    inqStWon: string;
    inqFormNew: string;
    inqFormEdit: string;
    inqFieldTitle: string;
    inqFieldDetails: string;
    inqFieldValue: string;
    inqFieldDate: string;
    inqSave: string;
    inqNone: string;
    inqDetails: string;
    inqAmount: string;
    inqDocs: string;
    inqNoDocs: string;
    inqCreateEstimate: string;
    inqReject: string;
    inqRejectWhy: string;
    inqReopen: string;
    inqEdit: string;
    inqRemove: string;
    inqRemoveConfirm: string;
    inqRejectedFor: string;
    inqNotFound: string;
    evFollowUp: string;
    evFollowUpDone: string;
    evReceipt: string;
    billsEmpty: string;
    docsEmpty: string;
    remove: string;
    removeConfirm: string;
    whenNext: string;
    nextTomorrow: string;
    nextWeek: string;
    nextNone: string;
    fuTitle: string;
    gOverdue: string;
    gToday: string;
    gWeek: string;
    gLater: string;
    mine: string;
    everyone: string;
    fuSubtitle: string;
    fuUpcoming: string;
    fuEmptyTitle: string;
    fuEmptyBody: string;
    fuAdd: string;
    fuFromClient: string;
    fuFromClientSub: string;
    fuFromInquiry: string;
    fuFromInquirySub: string;
    hubMoneyIn: string;
    hubMoneyOut: string;
    hubTeam: string;
    hubBooks: string;
    hubToReceive: string;
    hubOpen: string;
    hubToPay: string;
    hubToApprove: string;
    hubNothing: string;
    hubFiles: string;
    hubDue: string;
    hubInSub: string;
    hubOutSub: string;
    hubTeamSub: string;
    hubBooksSub: string;
  };
  companyImport: {
    title: string;
    menuRow: string;
    menuRowSub: string;
    whatTitle: string;
    employees: string;
    employeesSub: string;
    clients: string;
    clientsSub: string;
    vendors: string;
    vendorsSub: string;
    sourceTitle: string;
    srcFile: string;
    srcFileSub: string;
    srcContacts: string;
    srcContactsSub: string;
    srcSheet: string;
    srcSheetSub: string;
    template: string;
    templateFailed: string;
    sheetPlaceholder: string;
    sheetGo: string;
    sheetBad: string;
    sheetPrivate: string;
    sheetTooBig: string;
    sheetNetwork: string;
    fileTooLarge: string;
    fileTooMany: string;
    fileEmpty: string;
    fileEncoding: string;
    fileUnreadable: string;
    noRows: string;
    columnsTitle: string;
    columnsHint: string;
    none: string;
    fName: string;
    fPhone: string;
    fEmployeeId: string;
    fDepartment: string;
    fManager: string;
    fJoinedOn: string;
    fDailyRate: string;
    fNeed: string;
    fSource: string;
    fAddress: string;
    fExpectedValue: string;
    fStage: string;
    fCategory: string;
    fOpeningBalance: string;
    previewTitle: string;
    cNew: string;
    cDup: PluralForms;
    cErr: PluralForms;
    importN: string;
    next: string;
    progress: string;
    resultTitle: string;
    resultLine: string;
    downloadErrors: string;
    done: string;
    pName: string;
    pPhone: string;
    pDate: string;
    pAmount: string;
    pNegative: string;
    pDupFile: string;
    pDupExisting: string;
    pFailed: string;
    warnLine: PluralForms;
    noAccess: string;
    errCsvRow: string;
    errCsvProblem: string;
  };
  companyVendors: {
    subtitle: string;
    receipts: string;
    pendingN: string;
    periodMonth: string;
    periodLast: string;
    periodYear: string;
    periodAll: string;
    allVendors: string;
    pageSubtitle: string;
    totalOutstanding: string;
    toPayCount: PluralForms;
    viewPayments: string;
    allCategories: string;
    categoryFilter: string;
    pendingReview: string;
    photoPrivacy: string;
    historyEmpty: string;
    title: string;
    addVendor: string;
    name: string;
    phone: string;
    category: string;
    empty: string;
    youOwe: string;
    hasAdvance: string;
    settled: string;
    oweName: string;
    advanceName: string;
    settledName: string;
    companyOwes: string;
    yourAdvance: string;
    allSettled: string;
    addBill: string;
    recordPayment: string;
    bill: string;
    advance: string;
    payment: string;
    amount: string;
    date: string;
    note: string;
    /** The note row on a saved line (the form's label says optional; a saved note is just a note). */
    noteShown: string;
    dateHint: string;
    invalidDate: string;
    billHint: string;
    pending: string;
    confirmed: string;
    rejected: string;
    received: string;
    markReceived: string;
    invoiceNo: string;
    site: string;
    duplicateHint: string;
    editBill: string;
    notReceived: string;
    notReceivedWhy: string;
    notReceivedHint: string;
    vendorSays: string;
    reply: string;
    replyWhy: string;
    replyHint: string;
    yourReply: string;
    remind: string;
    reminded: string;
    /** Shown instead of Remind when today's per-vendor nudges are used up. */
    remindLimit: string;
    /** Vendor home title when nothing is due but a payment is marked Not received. */
    booksSettled: string;
    disputedNote: string;
    /** Instead of Remind when the bill is paid only by a payment marked Not received. */
    remindDisputed: string;
    send: string;
    history: string;
    pendingBills: string;
    confirm: string;
    reject: string;
    rejectWhy: string;
    rejectWrongAmount: string;
    rejectNotOurs: string;
    rejectNote: string;
    /** Under the box while it is empty: a decline needs a reason. */
    rejectNeedsReason: string;
    removeLogin: string;
    removeLoginBody: string;
    rejectSkip: string;
    more: string;
    invite: string;
    rename: string;
    delete: string;
    deleteConfirm: string;
    removeEntry: string;
    removeConfirm: string;
    withdraw: string;
    withdrawConfirm: string;
    notFound: string;
    inviteFailed: string;
    save: string;
    close: string;
    addTitle: string;
    addSubtitle: string;
    selectCategory: string;
    chooseCategory: string;
    scanQr: string;
    fromLink: string;
    wavesId: string;
    useLink: string;
    findId: string;
    helpScan: string;
    helpLink: string;
    helpId: string;
    linkPlaceholder: string;
    idPlaceholder: string;
    idHint: string;
    lookupFailed: string;
    allowCamera: string;
    or: string;
    enterManually: string;
    phoneOptional: string;
    /** Soft hint on the add-vendor form: another vendor already has this name. */
    nameTaken: string;
    categoryOptional: string;
    editVendor: string;
    vendorNameRequired: string;
    categories: string;
    addOrSelectCategory: string;
    selectOrAddCategories: string;
    addCategory: string;
    showMore: string;
    showLess: string;
    removeCategory: string;
    cancel: string;
    catMaterials: string;
    catCement: string;
    catElectrical: string;
    catPlumbing: string;
    catPainting: string;
    catHardware: string;
    catLabour: string;
    saveVendor: string;
    catSupplier: string;
    catContractor: string;
    catLandlord: string;
    catUtilities: string;
    catTransport: string;
    catOther: string;
    totalToPay: string;
    overdueCount: string;
    paidThisMonth: string;
    billsToReview: string;
    filterAll: string;
    filterToPay: string;
    filterToReview: string;
    search: string;
    emptyList: string;
    noMatch: string;
    statusOverdue: string;
    statusToReview: string;
    statusToPay: string;
    call: string;
    whatsapp: string;
    statement: string;
    vendorTitle: string;
    activityTab: string;
    billsTab: string;
    lastPaymentLabel: string;
    waitingSync: string;
    entryDetails: string;
    documents: string;
    transactions: string;
    outstanding: string;
    overdueLine: string;
    lastPayment: string;
    noPayments: string;
    noDocs: string;
    dueOn: string;
    dueDate: string;
    /** A bill's due date that falls before the bill's own date. */
    dueBeforeDate: string;
    method: string;
    mUpi: string;
    mBank: string;
    mCash: string;
    mOther: string;
    reference: string;
    proofPhoto: string;
    currentOutstanding: string;
    advanceWithVendor: string;
    remainingAfter: string;
    keptAsAdvance: string;
    recorded: string;
    paymentRecorded: string;
    /** Toasts after the business reviews a vendor's bill. */
    billConfirmedToast: string;
    billRejectedToast: string;
    receipt: string;
    receiptTitle: string;
    receiptFooter: string;
    companyLabel: string;
    vendorLabel: string;
    balanceAfter: string;
    statusLabel: string;
    sharePdf: string;
    viewTransaction: string;
    pdfFailed: string;
    statementTitle: string;
    balance: string;
    receiptsHeading: string;
    billPhotos: string;
    shareWhatsapp: string;
    amountLabel: string;
    dateLabel: string;
    quickFull: string;
    quickOverdue: string;
    stillToPay: string;
    paidBy: string;
    partSaved: string;
    saveRest: string;
    recordsNote: string;
    waitingVendor: string;
    /** Receipt: to the vendor's ledger. No name in it, so the full-width button never cuts it. */
    openVendorLedger: string;
    downloadPdf: string;
    advanceKind: string;
    paidTo: string;
    newOrder: string;
    ordersTab: string;
    orderTitle: string;
    editOrder: string;
    itemName: string;
    itemQty: string;
    itemUnit: string;
    itemPrice: string;
    addItem: string;
    removeItem: string;
    expectedDelivery: string;
    orderTotalItems: PluralForms;
    orderNotBill: string;
    sendOrder: string;
    orderSent: string;
    noOrders: string;
    createOrder: string;
    ordSent: string;
    ordAccepted: string;
    ordRejected: string;
    ordDelivered: string;
    ordCancelled: string;
    accept: string;
    markDelivered: string;
    goodsReceived: string;
    cancelOrder: string;
    cancelOrderConfirm: string;
    orderTimeline: string;
    unitBags: string;
    unitPieces: string;
    unitKg: string;
    unitLitres: string;
    unitMetres: string;
    unitOther: string;
    orderPdf: string;
    purchaseOrder: string;
    expectedOn: string;
    orderItems: string;
    orderTotal: string;
    itemsCount: PluralForms;
  };
  companySlot: {
    addRow: string;
    addRowHint: string;
    title: string;
    body: string;
    subscribe: string;
    restore: string;
    restored: string;
    noneFound: string;
    unavailable: string;
    pending: string;
    buyFailed: string;
    setupSlow: string;
    lapsedBanner: string;
    lapsedReadOnly: string;
    renew: string;
  };
  companyStorage: {
    addMore: string;
    packLine: string;
    packNote: string;
    packElsewhere: string;
    bought: string;
    pending: string;
    buyFailed: string;
    title: string;
    usedOfQuota: string;
    percentUsed: string;
    banner: string;
    note: string;
    full: string;
    loading: string;
  };
  companyFiles: {
    title: string;
    search: string;
    all: string;
    documents: string;
    images: string;
    sheets: string;
    others: string;
    links: string;
    upload: string;
    addLink: string;
    newFolder: string;
    folderItems: PluralForms;
    empty: string;
    emptyBody: string;
    emptyFolder: string;
    noMatches: string;
    open: string;
    rename: string;
    editLink: string;
    whoSees: string;
    openFailed: string;
    uploadFailed: string;
    tooBig: string;
    badType: string;
    storageFull: string;
    saveFailed: string;
    linkName: string;
    linkUrl: string;
    linkUrlBad: string;
    folderName: string;
    fileName: string;
    visEveryone: string;
    visManagers: string;
    visOwners: string;
    visEveryoneHint: string;
    visManagersHint: string;
    visOwnersHint: string;
    deleteFolderTitle: string;
    deleteFolderBody: string;
    deleteFileTitle: string;
    deleteFileBody: string;
    uploading: string;
    listView: string;
    gridView: string;
    more: string;
  };
  companyDetails: {
    title: string;
    vendorDetails: string;
    myDetails: string;
    accountName: string;
    accountNumber: string;
    ifsc: string;
    upi: string;
    address: string;
    phone: string;
    email: string;
    gstin: string;
    pan: string;
    note: string;
    copied: string;
    shareAsText: string;
    edit: string;
    addDetails: string;
    empty: string;
    reveal: string;
    hide: string;
    updatedAgo: string;
    bankChanged: string;
    noted: string;
    save: string;
    invalidField: string;
    saveFailed: string;
    bank: string;
    contact: string;
    subtitle: string;
    active: string;
    companyInfo: string;
    legalName: string;
    peopleAccess: string;
    teamMembers: string;
    businessSetup: string;
    billing: string;
    billingSub: string;
    preferences: string;
    preferencesSub: string;
  };
  household: {
    adminOnly: string;
  };
  groupRecurring: {
    title: string;
  };
  /** The Speak-an-expense capture surface (voice.tsx, VoiceCapture). */
  voiceScreen: {
    headline: string;
    subline: string;
    statusReady: string;
    statusStarting: string;
    statusListening: string;
    statusProcessing: string;
    statusNoSpeech: string;
    statusNoAmount: string;
    statusPermission: string;
    statusError: string;
    statusExpenseReady: string;
    statusCheck: string;
    statusSaving: string;
    statusSaved: string;
    micStart: string;
    micStop: string;
    micRetry: string;
    micBusy: string;
    hearing: string;
    youSaid: string;
    editHeard: string;
    retry: string;
    openSettings: string;
    permissionBody: string;
    addAnother: string;
    done: string;
  };
  voice: {
    /** Shown under the mic while a finger is held on the bar's button. */
    slideToCancel: string;
    title: string;
    /** Miss recovery headline: heard, but no amount landed. */
    noAmount: string;
    anExpense: string;
    unavailable: string;
    searchPeopleShort: string;
  };
  /** Notification preferences, and what the phone will and will not allow. */
  notifications: {
    title: string;
    importantTitle: string;
    pushSub: string;
    emailSub: string;
    neverSpam: string;
    onThisPhone: string;
    offOnPhone: string;
    permissionOn: string;
    permissionOff: string;
    permissionUnset: string;
    granted: string;
    denied: string;
    undetermined: string;
    asking: string;
    turnOn: string;
    pushSection: string;
    involvesMe: string;
    involvesMeBody: string;
    companyUpdates: string;
    companyUpdatesBody: string;
    /** The weekly email is not a push notification, so it gets its own section. */
    emailSection: string;
    emailAll: string;
    emailAllBody: string;
    failDenied: string;
    /** Settings row status, from the phone's permission: on / not asked / refused. */
    rowOn: string;
    rowOff: string;
    rowOffInPhone: string;
    failUnsupported: string;
    failNotSignedIn: string;
    failNotConfigured: string;
    failSaveFailed: string;
    footnote: string;
  };
  /** Attaching an email or phone to the account you already have (ADR-006). */
  /** The ask to add a phone number, shown after sign-in until one is linked. */
  phonePrompt: {
    title: string;
    body: string;
    discoveryHint: string;
    add: string;
    later: string;
    sendCode: string;
    codeSent: string;
    didntReceive: string;
    retry: string;
    retryIn: string;
    confirm: string;
    changeNumber: string;
    done: string;
    doneAction: string;
  };
  /** The in-app update bar above the navigation. */
  storeUpdate: {
    available: string;
    downloading: string;
    ready: string;
    downloadingAction: string;
    restart: string;
    notNow: string;
  };
  contact: {
    unlink: string;
    unlinkPhoneTitle: string;
    unlinkPhoneBody: string;
    unlinkEmailTitle: string;
    unlinkEmailBody: string;
    unlinkFrom: string;
    relinkFrom: string;
    onlyWayIn: string;
    addAnother: string;
    title: string;
    securityTitle: string;
    securitySub: string;
    linkedAccounts: string;
    guestBody: string;
    email: string;
    phone: string;
    emailAddress: string;
    phoneNumber: string;
    emailPlaceholder: string;
    codeEmailed: string;
    codeTexted: string;
    verificationCode: string;
    confirm: string;
    sendCodeEmail: string;
    sendCodePhone: string;
    /** Why a text code could not be sent or checked, by what the person can do. */
    phoneErrors: {
      invalidNumber: string;
      tooMany: string;
      unavailable: string;
      network: string;
      invalidCode: string;
      expired: string;
    };
    useDifferent: string;
    added: string;
    signInMethodsBody: string;
    link: string;
    /**
     * The spoken label for one provider's Link button. The visible pill says
     * only "Link", which is right beside the name and wrong on its own: with
     * two providers listed, a screen reader would otherwise announce two
     * identical buttons. `{provider}` is the brand name, never translated.
     */
    linkProvider: string;
    linked: string;
    footnote: string;
    /** Shown when a guest is sent here by a limit rather than arriving on their own. */
    gateTitle: string;
    gateGroupBody: string;
    gateExpiredBody: string;
    /** A guest sent here from an invite: make the account, then the join finishes. */
    gateJoinBody: string;
  };
  /** Entry copy — the signed-out screens (phone, verify-email, guest intro,
      gateway legal) and the push soft-ask. Kept translatable and RTL-safe. */
  entry: {
    /** The phone step's placeholder and its one line on privacy. */
    phonePlaceholder: string;
    phoneNote: string;
    verifyPhoneTitle: string;
    verifyPhoneBody: string;
    resendCode: string;
    checkInboxBodyNoEmail: string;
    /** The email OTP screen (see `app/verify-email`). */
    emailCodeTitle: string;
    emailCodeBody: string;
    resendIn: string;
    resendLimit: string;
    changeEmail: string;
    /** Carries `{terms}` and `{privacy}` placeholders — the two linked words. */
    agreeTerms: string;
    termsWord: string;
    privacyWord: string;
    notifyTitle: string;
    notifyBody: string;
    /** Carries a `{group}` placeholder — the group somebody just joined. */
    notifyJoinBody: string;
    notifyNotNow: string;
    clear: string;
  };
  /** The one-time coach-mark tour over Home (see `lib/tour`). */
  tour: {
    introTitle: string;
    introBody: string;
    balanceTitle: string;
    balanceBody: string;
    groupTitle: string;
    groupBody: string;
    expenseTitle: string;
    expenseBody: string;
    doneTitle: string;
    doneBody: string;
  };
  /** The welcome and the ways in (ADR-006: nobody registers to split a bill). */
  /** A new business's Home checklist, and adding a person by name. */
  firstSteps: {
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
    hide: string;
    addPersonBody: string;
    dailyWage: string;
    rateNotSaved: string;
  };
  signIn: {
    /** The door's floating example cards. */
    doorAttendance: string;
    doorWages: string;
    doorBills: string;
    /** The door's line under the headline, and its divider's capitalised form. */
    doorBody: string;
    orContinueWithCap: string;
    doorTitle: string;
    /** The muted question before the "Log in" link on the sign-up welcome. */
    haveAccountPrompt: string;
    welcomeBack: string;
    guestAddWay: string;
    phoneNumber: string;
    sendCode: string;
    codeSentTo: string;
    enterCodeTitle: string;
    verify: string;
    differentNumber: string;
    identifier: string;
    password: string;
    addToAccount: string;
    createAccount: string;
    signInAction: string;
    continueGoogle: string;
    continueApple: string;
    /** The email path, named beside "Continue with Google" so the ways in read
     *  as one list rather than a list and an exception. */
    continueEmail: string;
    /** Phone as its own top-level way in on the auth screens. */
    continuePhone: string;
    /** Spoken labels for the reveal toggle on the password field. */
    showPassword: string;
    hidePassword: string;
    continueGuest: string;
    guestFootnote: string;
    /** The passwordless email-code way in, and the recovery link beside the
        password field. */
    passwordShort: string;
    emailAddress: string;
    emailMeACode: string;
    textMeACode: string;
    /** The seam above the icon tiles (Google, Apple, phone). */
    orContinueWith: string;
    /** The one muted line under each door's title. */
    loginSubline: string;
    signupSubline: string;
    /** One-word captions under the icon tiles; the spoken label is the full sentence. */
    providerGoogle: string;
    providerApple: string;
    providerPhone: string;
    providerEmail: string;
    /** Carries {value} — the address the code was mailed to. */
    emailCodeSentTo: string;
    resendCode: string;
    /** Carries {s} — seconds left on the one-minute resend cool-down. */
    resendIn: string;
    usePasswordInstead: string;
    /** Shown when the email-code or forgot-password link is tapped with no
        address typed, since both mail to whatever is in the field. */
    enterEmailFirst: string;
    enterEmailOrPhoneFirst: string;
    /** Fallback when a sign-in attempt fails with nothing a person can act on. */
    couldNotSignIn: string;
    /** What `phone-verify` refused with, by its error code. */
    phoneServerErrors: {
      tooMany: string;
      alreadyUsed: string;
      notVerified: string;
      unavailable: string;
      misconfigured: string;
      phoneTaken: string;
    };
    /** A guest tried to add a Google/Apple login that already has its own
        Waves account. Carries {provider}. */
    accountTakenTitle: string;
    accountTakenBody: string;
    /** What stays behind on the guest account. */
    accountTakenNote: string;
    switchAccount: string;
    stayGuest: string;
    restartToMirror: string;
    restartToUnmirror: string;
  };
  /** The dashboard hero carousel's action slides — the promo-style cards that
      sit in the swipe deck after the balance (scan a receipt, add a person). */
  spaces: {
    switchTitle: string;
    switchedTo: string;
    createTitle: string;
    owner: string;
    manager: string;
    vendor: string;
    pillLabel: string;
    makeDefault: string;
    removeDefault: string;
    moveTo: string;
    moveTitle: string;
    moveBody: string;
    moveEmpty: string;
    movedTo: string;
    moveRetry: string;
    /** "{n} added by voice — review", the strip over a space's list. */
    addedByVoice: PluralForms;
  };
  dashHero: {
    /** A11y labels for the balance eye toggle. */
    hideBalance: string;
    showBalance: string;
  };
  /** Settings › Delete account: the warning, the pills and the stat labels. */
  deleteForm: {
    heroTitle: string;
    staysPill: string;
    subscriptionTitle: string;
    subscriptionBody: string;
    goesPill: string;
    cannotRecover: string;
    statGroups: string;
    balancesLoading: string;
    balancesError: string;
  };
  /** Settings › Export your data: the promise card, the tiles and the included note. */
  exportForm: {
    freeBadge: string;
    jsonSub: string;
    csvSub: string;
    pdfSub: string;
    everythingSub: string;
    oneGroup: string;
    oneGroupSub: string;
    includedTitle: string;
    includedBody: string;
    exportAction: string;
    pickGroup: string;
  };
  /** Settings › Receiving payments: header lines and the country card. */
  receiving: {
    title: string;
    subtitle: string;
    howSub: string;
    change: string;
    settlesWith: string;
    other: string;
  };
  activityScreen: {
    /**
     * The group's own settings and people changing (`group_updated`,
     * `member_*`, `claimed`, `merged`): each a verb-first headline with
     * `{name}`-style holes, and `sentence` putting `{who}` in front of
     * `{event}` for the spoken label ("{who} {event}", "{who} ने {event}").
     */
    group: {
      memberAdded: string;
    };
  };
  /** The Save an expense screen's row subtitles, header line and receipt / location tiles. */
  captureForm: {
    searchCurrency: string;
    recentlyUsed: string;
    allCurrencies: string;
    noCurrencyMatch: string;
  };
  /** The dashboard: the balance card, the action tiles and the groups list. */
  homeDash: {
    totalOwed: string;
    totalOwe: string;
    totalSettled: string;
    downloadingGroups: string;
    youLent: string;
    youOwe: string;
    /** "Across 4 groups", under each side of the balance card. */
    acrossGroups: PluralForms;
  };
  /** Group photos are a paid feature; the cover emoji stays free for everyone. */
  /**
   * The word for each drawn group mark (see `components/GroupMark.tsx`). A mark
   * is a picture, and a picture announces nothing: this is what a screen reader
   * says in its place, and what the cover picker labels each tile with.
   */
  groupMarks: {
    beach: string;
    mountain: string;
    tent: string;
    plane: string;
    car: string;
    boat: string;
    home: string;
    building: string;
    bed: string;
    key: string;
    receipt: string;
    coins: string;
    plate: string;
    pizza: string;
    bowl: string;
    coffee: string;
    cake: string;
    drinks: string;
    party: string;
    gift: string;
    heart: string;
    ball: string;
    star: string;
    people: string;
    bag: string;
    gamepad: string;
    more: string;
  };
  /** The icon-and-colour sheet behind a group's mark (`components/CoverEmojiPicker.tsx`). */
  groupIconPicker: {
    categories: {
      travel: string;
      home: string;
      food: string;
      events: string;
      friends: string;
      work: string;
      sport: string;
      money: string;
      other: string;
    };
    searchPlaceholder: string;
    noMatches: string;
    quick: {
      food: string;
      travel: string;
      home: string;
      friends: string;
      shopping: string;
      event: string;
      car: string;
      wallet: string;
      game: string;
      other: string;
    };
    colours: {
      lilac: string;
      pink: string;
      peach: string;
      coral: string;
      butter: string;
      mint: string;
      sage: string;
      sky: string;
      indigo: string;
      teal: string;
      berry: string;
      slate: string;
      iris: string;
      blue: string;
      aqua: string;
      green: string;
      yellow: string;
      orange: string;
    };
  };
  /** Captures (A34): an expense caught before it has a group, kept in a personal inbox. */
  captures: {
    currencyPickerTitle: string;
  };
  /** Attaching where a spend happened (A43): the opt-in control on the expense
   *  forms and the tappable place on the expense detail. */
  location: {
    openSettings: string;
    /** The map picker's header. */
    pickerTitle: string;
    /** How to use the picker — tap to move the pin. */
    pickerHint: string;
    /** Snap the picker to the device's current position (asks permission). */
    useCurrentLocation: string;
    /** Confirm the picked point. */
    usePlace: string;
    /** Accessibility labels for the picker's zoom controls. */
    zoomIn: string;
    zoomOut: string;
  };
  /** Backing up scanned receipts to the user's own cloud drive (Drive/Dropbox/OneDrive). */
  storage: {
    usedLabel: string;
    row: string;
    title: string;
    usedOfCap: string;
    percentUsed: string;
    freeBody: string;
    paidBody: string;
    full: string;
  };
  /** A group: its screen, its settings, and the ways out of it. */
  group: {
    notFound: string;
    notFoundBody: string;
    /** The not-found screen's actions and its help card. */
    notFoundRetry: string;
    notFoundHome: string;
    notFoundHelpTitle: string;
    notFoundHelp: string;
    loading: string;
    more: string;
    photoUpdated: string;
    groupName: string;
    /** The group's own sentence about itself, under its name on both the create
     *  and the settings screen. Optional, capped at GROUP_DESCRIPTION_MAX. */
    descriptionOptional: string;
    groupDescription: string;
    descriptionPlaceholder: string;
    /** The cover sheet, reached by tapping the group's mark: pick one of the
     *  drawn marks, put a photo from the phone in its place (a Pro feature),
     *  or drop a photo already set. */
    changeCover: string;
    chooseIcon: string;
    usePhotoHint: string;
    removePhoto: string;
    removePhotoHint: string;
    /** Group settings: the per-group mute switch, and what it does. */
    muteNotifications: string;
    muteNotificationsBody: string;
    createdOn: string;
    editGroup: string;
    editGroupHint: string;
    exitActions: string;
    exitActionsHint: string;
    archiveHintShort: string;
    deleteHintShort: string;
    coverSubtitle: string;
    coverTabIcon: string;
    coverTabPhoto: string;
    chooseIconStep: string;
    chooseColourStep: string;
    seeAll: string;
    /** Toast after leaving a group; {name} = group name. */
    leftToast: string;
    /** Leaving a group in which you are the only member. */
    leaveLastOwner: string;
    /** Leaving while this phone still holds changes for the group the server has not taken yet. */
    leaveUnsent: string;
    leaveLastBody: string;
    leave: string;
    /** Toast after archiving a group, with Undo; {name} = group name. */
    unarchivedToast: string;
    archivedToast: string;
    archive: string;
    deleteBody: string;
    delete: string;
    /** The delete confirmation when balances are still open. The intro heads a
     *  list of `deleteOwesWho` rows (`{from}` owes `{to}`, with the amount drawn
     *  beside it as money rather than folded into the sentence), the count
     *  closes it when there are more than the dialog shows, and the warning says
     *  what is actually being thrown away and for whom. The hint is the same
     *  point made in one line under the button, before it is ever tapped. */
    deleteUnsettledIntro: string;
    deleteMoreDebts: PluralForms;
    deleteUnsettledWarning: string;
    /** The RPC's NOT_ADMIN refusal, in case a non-admin ever reaches it. */
    deleteAdminOnly: string;
    /** The archived-groups screen, its empty state, and the way back. */
    archivedTitle: string;
    archivedEmpty: string;
    archivedEmptyBody: string;
    /** Under the title on the archived screen's scene. */
    archivedSubtitle: string;
    unarchive: string;
    /** Subtitle under Unarchive on a group's own settings screen. */
    unarchiveHint: string;
    /** Caption on an archived row — `{date}` is when it was archived. */
    archivedOn: string;
  };
  /** The people in a group, and the link that brings more in. */
  people: {
    /** Shown when a number was typed with no country code and none can be read
     *  from the region — the one friendly ask, never a raw internal code. */
    phoneNeedsCountryCode: string;
    yetToJoin: PluralForms;
    sendInviteLink: string;
    memberNotFound: string;
    memberNotFoundBody: string;
    memberNotSaved: string;
    memberNotSavedBody: string;
    memberRefused: string;
    memberRefusedRetry: string;
    memberRefusedRemove: string;
    memberRefusedRemoveTitle: string;
    memberRefusedRemoveBody: string;
    /** Company member page, owner only: role actions and the confirm copy for each. */
    currentRole: string;
    companyMakeOwner: string;
    companyMakeOwnerTitle: string;
    companyMakeOwnerBody: string;
    companyMakeManager: string;
    companyMakeManagerTitle: string;
    companyMakeManagerBody: string;
    companyMakeEmployee: string;
    companyMakeEmployeeTitle: string;
    companyMakeEmployeeBody: string;
    roleRefusedLastOwner: string;
    roleRefusedVendor: string;
    roleRefusedGuest: string;
    /** Member page: the admin-only row that takes somebody out of the group. */
    removeFromGroup: string;
    /** That row's subtitle. */
    removeFromGroupHint: string;
    /** Confirm sheet title; `{name}` is the person. */
    /** Toast after removing someone from a group. */
    removedToast: string;
    removeConfirmTitle: string;
    /** Prefixed to the body when the person owes; `{name}`, `{amount}`. */
    removeConfirmBodyCompany: string;
    you: string;
    memberName: string;
    /** Heading over role and blocking. */
    manageTitle: string;
    /** Said when a typed UPI handle is not a handle. */
    upiInvalid: string;
    ghostNote: string;
    upiForGroup: string;
    upiForGroupNote: string;
    /** The same row where UPI is not the local rail. */
    payForGroup: string;
    payForGroupNote: string;
    inviteTitle: string;
    /** The whole explanation the join link gets — one plain sentence. */
    /** The trust line under the invite card. Carries `{group}`. */
    inviteTrust: string;
    /** "3 people already here" on the invite card. */
    inviteMembersHere: PluralForms;
    /** Short label of the last tile in the share row (opens the picture and the OS sheet). */
    shareMore: string;
    /** Shared invite image: bold line over the QR. */
    cardScanTitle: string;
    /** Shared invite image: divider between the QR and the link. */
    cardOr: string;
    /** Shared invite image: heading of the link box. */
    cardJoinLink: string;
    /** Shared invite image: the (decorative) copy pill. */
    cardCopy: string;
    /** Shared invite image: footer, first point. */
    cardNoApp: string;
    /** Shared invite image: footer, second point. */
    cardJoinFast: string;
    companyInviteSubtitle: string;
    companyScanToJoin: string;
    companyShareMessage: string;
    companyCardScanSubtitle: string;
    companyCardStart: string;
    /** The pill that opens the members screen: "5 members". */
    inviteMembersPill: PluralForms;
    /** Label on the divider above the channel buttons. */
    shareVia: string;
    whatsapp: string;
    /** The clipboard item on the invite screen's share row. */
    copyLink: string;
    createLink: string;
    /** Admin button after someone was removed: their old link no longer lets them back in. */
    newLink: string;
    newLinkConfirm: string;
    /** removedHint for a business: someone left it, and the link is the way back. */
    companyRemovedHint: string;
    emailSubject: string;
  };
  /** One person's profile, finding a person, and your own say in both. */
  person: {
    findTitle: string;
    findRateLimited: string;
    /** The Settings row that opens the discovery screen. */
    discoveryRow: string;
    discoveryRowHint: string;
    discoveryTitle: string;
    discoveryIntro: string;
    discoveryPhone: string;
    discoveryPhoneHint: string;
    discoveryEmail: string;
    discoveryEmailHint: string;
    visibilityTitle: string;
    visibilityGroups: string;
    visibilityGroupsHint: string;
    visibilityNobody: string;
    visibilityNobodyHint: string;
    discoveryFootnote: string;
  };
  /** Adding and editing an expense, and reading one off a bill. */
  expense: {
    /** The server left someone who had since left the group off a bill this phone sent. */
    leftOutAfterSync: string;
    /** The collapsible that folds category, payment, location and FX away. */
    moreDetails: string;
  };
  /** Starting a group, joining one by link, and the odds and ends around both. */
  misc: {
    /** Toast on landing in a group just joined by invite; {name} = group name. */
    joinedToast: string;
    couldNotAddGeneric: string;
    tryAgainMoment: string;
    couldNotJoin: string;
    rateFetchFailed: string;
    scanToJoin: string;
    scanHint: string;
    scanDenied: string;
    scanInvalid: string;
    scanRebuild: string;
    /** Title on the pre-permission "ask" screen. The `[bracketed]` part is drawn in brand purple. */
    scanAskTitle: string;
    scanAskSubtitle: string;
    /** The gradient pill that requests camera permission. */
    scanAskAllow: string;
    /** The divider word between the gradient pill and the paste-a-link pill. */
    scanAskOr: string;
    scanAskFeatureSecureTitle: string;
    scanAskFeatureSecureBody: string;
    scanAskFeatureFastTitle: string;
    scanAskFeatureFastBody: string;
    scanAskFeatureNoDataTitle: string;
    scanAskFeatureNoDataBody: string;
    scanDeniedTitle: string;
    scanCameraFailedTitle: string;
    scanCameraFailed: string;
    scanModelTitle: string;
    scanModelBody: string;
    scanModelFailed: string;
    scanModelRetry: string;
    scanFound: string;
    scanViewfinder: string;
    scanTorchOn: string;
    scanTorchOff: string;
    scanPasteLink: string;
    scanFromPhotos: string;
    scanPhotoNoQr: string;
    joinWithCode: string;
    scanPasteTitle: string;
    scanPasteBody: string;
    scanPastePlaceholder: string;
    scanPasteAction: string;
    scanPasteInvalid: string;
    scanAnother: string;
    linkMissingCode: string;
    claimDeclinedTitle: string;
    claimDeclinedBody: string;
    linkNoLongerWorks: string;
    linkNoLongerWorksBody: string;
    linkNetworkTitle: string;
    linkNetworkBody: string;
    goToWaves: string;
    joinFreeBadge: string;
    isOneOfTheseYou: string;
    /** Partial add-contacts failure, carrying why the server refused. `{reason}`. */
    couldNotAddSome: string;
    unnamed: string;
    joinCompanyLine: string;
    joinCompany: string;
    /** Join screen, for someone already in it: the button opens it instead. */
    joinOpenCompany: string;
    joinCompanyAddTitle: string;
    joinCompanyAddBody: string;
    joinCompanyPrivateTitle: string;
    joinCompanyPrivateBody: string;
    joinCompanyTeamTitle: string;
    joinCompanyTeamBody: string;
    /** Invite screen, signed out: the two ways in. */
    joinSignUp: string;
    joinLogIn: string;
    /** Why joining needs an account; `{group}` is the group's name. */
    joinAccountWhy: string;
    /** A guest opening an invite: upgrade the account they have, then join. */
    joinGuestUpgrade: string;
    joinGuestWhy: string;
    /** The server refused a guest join (an older screen, or a race). */
    joinAccountRequired: string;
    joinNotEmployed: string;
    joinRemovedCompany: string;
    joinLeftCompany: string;
    /** A vendor link opened by an account already in that business. */
    joinVendorForMember: string;
    joinVendorAddTitle: string;
    joinVendorAddBody: string;
    joinVendorTeamTitle: string;
    joinVendorTeamBody: string;
    /** Calm line when an admin removed you and the group left this phone. */
    removedFromGroup: string;
    fromYourContacts: string;
    someone: string;
    offlineSaved: string;
    offlineWithCount: PluralForms;
    cantReachServer: PluralForms;
    /** Server unreachable but nothing is queued — no count to quote. */
    cantReachServerIdle: string;
    /** A network call failed for a reason that is not worth quoting (the raw
     *  transport error is internal noise). Said on foreground actions like
     *  signing in, where "saved here" does not apply. */
    connectionProblem: string;
    /** Shown on a 429 from the one-time-code buttons — the request was fine,
        there were just too many in a short window. */
    tooManyTries: string;
    /** The same, when the server names the wait: `{s}` is seconds. */
    tooManyTriesWait: string;
    syncingCount: PluralForms;
    notARate: string;
    askingRate: string;
    micPermission: string;
    micBlocked: string;
    /** Our short explainer shown before any system permission dialog. */
    permission: {
      continue: string;
      notNow: string;
      openSettings: string;
      /** Appended when the system will no longer ask. */
      blocked: string;
      kinds: Record<
        'mic' | 'contacts' | 'notifications' | 'location' | 'camera' | 'photos',
        { title: string; body: string }
      >;
    };
    dictationFailed: string;
    /** Every way dictation can end, in words — threaded into `dictationError`. */
    dictationErrors: DictationErrorStrings;
    stopDictating: string;
    dictateNote: string;
    updateWaves: string;
    alreadyUpdated: string;
    update: string;
    updateNow: string;
    newVersion: string;
    notNow: string;
    changeGroupPhoto: string;
    addGroupPhoto: string;
    changeYourPhoto: string;
    addYourPhoto: string;
    followMyPhone: string;
    currentlyLanguage: string;
    rightToLeft: string;
    listening: string;
    whereSettle: string;
    youHaveVersion: string;
    versionAvailable: string;
    copied: string;
    noUpiYet: string;
    noPaymentYet: string;
    // CurrencyRate: the rate methods, labels and notes that were literals.
    rateFetchFailedSuffix: string;
    // The update wall's fallback body and the banner's title.
    versionStoppedBody: string;
    wavesVersionOut: string;
  };
  allActions: {
    search: string;
    noMatch: string;
  };
  /** Picking people, a country, and the dates a trip runs between. */
  pickers: {
    contactsDeniedTitle: string;
    contactsDenied: string;
    openSettings: string;
    contactsUnavailableTitle: string;
    contactsUnavailable: string;
    tryAgain: string;
    searchContacts: string;
    contactCount: PluralForms;
    clearSearch: string;
    nobodyHere: string;
    noContactMatches: string;
    noneHasEmailOrNumber: string;
    onlyPickedAreSent: string;
    jumpToLetter: string;
    country: string;
    /** Title of the phone dialing-code picker sheet. */
    dialCodeTitle: string;
    /** Search field placeholder in the dialing-code picker. */
    searchCountry: string;
    notSet: string;
    notSetRails: string;
    countryNote: string;
    nobodyPickedYet: string;
    alreadyAddedName: string;
    alreadyInGroup: string;
    /** Heading over the contacts you have already written into a group. */
    splitWithBefore: string;
    /** A contact who is already in exactly one of your groups: "Already in {group}". */
    knownInGroup: string;
    /** A contact who is in several of them. */
    knownInGroups: PluralForms;
    /** iOS 18's partial contacts grant — said out loud so a short list is not a lie. */
    contactsLimited: string;
    removeName: string;
    /** The compact contact-picker's subtitle, under its hero title. */
    fromYourContactsSubtitle: string;
    /** The compact picker's filter pills — "All (907)". */
    filterAll: string;
    filterSelected: string;
    /** The compact picker's bottom strip: "{n} people selected". */
    peopleSelectedCount: PluralForms;
    /** Drops everyone ticked, from the compact picker's bottom strip. */
    clearAllSelected: string;
    /** The compact picker's confirm button: "Add {n} people to Waves". */
    addPeopleToWaves: PluralForms;
  };
  /** The door where a paid tier would be, and what stays free. */
  upgradeScreen: {
    manageSubscription: string;
  };
  /** The Purchases settings screen (`/settings/purchases`). */
  purchases: {
    title: string;
    row: string;
    rowHint: string;
    proMonthly: string;
    proYearly: string;
    status: {
      active: string;
      trial: string;
      renewsOff: string;
      billingIssue: string;
      expired: string;
      refunded: string;
      promo: string;
    };
    test: string;
    renews: string;
    ends: string;
    ended: string;
    promoUntil: string;
    billingIssueLine: string;
    manageOnAndroid: string;
    manageOnIphone: string;
    receiptsNotePlay: string;
    receiptsNoteApple: string;
    help: string;
    getReceipt: string;
    orderId: string;
    contactSupport: string;
    copied: string;
    emptyTitle: string;
    emptyBody: string;
    googlePlay: string;
    appStore: string;
  };
  /**
   * The paywall (`/paywall`, behind the `paywall` route flag): the Pro
   * card priced from the store through RevenueCat, a monthly/yearly switch
   * once yearly plans exist, and the restore-purchases row both stores require.
   */
  paywall: {
    restore: string;
    restoring: string;
    restoredSuccess: string;
    restoredNothing: string;
    genericError: string;
  };
  claims: {
    askToJoinAs: string;
    needsConfirming: string;
    waitingTitle: string;
    waitingBody: string;
    joinAsNewInstead: string;
    /** The join prompt's explicit "none of these" choice. */
    imNew: string;
    requestsTitle: string;
    saysTheyAre: string;
    approve: string;
    decline: string;
    decideFailed: string;
    alreadyDecided: string;
    placeTaken: string;
    theyAreAlreadyIn: string;
    /** "This is me": a member taking the placeholder added for them. */
    thisIsMe: string;
    thisIsMeHint: string;
    thisIsMeConfirmTitle: string;
    thisIsMeConfirmBody: string;
    thisIsMeConfirmBodyAdmin: string;
    thisIsMeAsked: string;
    thisIsMeDone: string;
    thisIsMeFailed: string;
    youHaveHistory: string;
    theyHaveHistory: string;
  };
  /**
   * "Link to a Waves user": an admin saying which real person a placeholder is
   * (link_placeholder_member). Merge when they are already here; ask them
   * when they are not. And the card the person asked sees.
   */
  link: {
    /** A placeholder row on Members: not on Waves yet, and a tap links it. */
    placeholderTap: string;
    row: string;
    rowHint: string;
    waiting: string;
    waitingHint: string;
    cancelAsk: string;
    sheetTitle: string;
    sheetHint: string;
    inThisGroup: string;
    peopleYouKnow: string;
    searchPlaceholder: string;
    noMatches: string;
    notFound: string;
    lookUp: string;
    askConfirmTitle: string;
    askConfirmBody: string;
    askAction: string;
    askSent: string;
    failed: string;
    guest: string;
    thatIsYou: string;
    rateLimited: string;
    notAllowed: string;
    /** NOT_ALLOWED for a member this phone has but the server may not. */
    notSavedYet: string;
    cardTitle: string;
    cardBody: string;
    cardHint: string;
    accept: string;
    notMe: string;
    accepted: string;
    declined: string;
    needsAccount: string;
    placeTaken: string;
    empty: string;
    /** Screen title over every ask waiting on me. */
    screenTitle: string;
    /** Member list: a placeholder whose person has been asked, or said no. */
    invitedWaiting: string;
    invitedDeclined: string;
  };
  /** The rest: one or two strings each, from a dozen screens. */
  /** Feedback, the policy screens, and erasure. */
  blocked: {
    row: string;
    rowHint: string;
    title: string;
    emptyTitle: string;
    emptyBody: string;
    note: string;
    action: string;
    unblock: string;
    confirmTitle: string;
    confirmBody: string;
    badge: string;
  };
  /** Settings → Privacy → Network activity: the on-device list of connections. */
  netlog: {
    row: string;
    rowHint: string;
    title: string;
    explainer: string;
    empty: string;
    emptyFiltered: string;
    today: string;
    yesterday: string;
    filterAll: string;
    clear: string;
    clearTitle: string;
    clearBody: string;
    clearConfirm: string;
    statusFailed: string;
    statusOffline: string;
    /** Spoken label for a row: time, call, status. */
    rowLabel: string;
    statusOk: string;
    /** The one summary row for background sync; `{n}` is the count in the last 7 days. */
    syncSummary: PluralForms;
    /** Under it: when the latest sync was, `{time}`. */
    syncLast: string;
    /** What each call is named; an unknown host is shown as it is. */
    calls: Record<
      | 'exchangeRate'
      | 'statement'
      | 'screenshot'
      | 'receipt'
      | 'voice'
      | 'upload'
      | 'signIn'
      | 'analytics'
      | 'purchases'
      | 'crashReport'
      | 'mapTiles'
      | 'google'
      | 'appStore'
      | 'accountDelete'
      | 'exportData'
      | 'invite'
      | 'connectedApps'
      | 'serverRequest',
      string
    >;
    purposes: {
      sync: string;
      signIn: string;
      analytics: string;
      files: string;
      exchangeRates: string;
      serverTask: string;
      purchases: string;
      crashReports: string;
      google: string;
      maps: string;
      other: string;
    };
    servicesTitle: string;
    usedFor: string;
    dataLabel: string;
    svc: Record<
      'supabase' | 'files' | 'purchases' | 'sentry' | 'firebase' | 'maps' | 'appStore',
      { purpose: string; data: string }
    >;
    builtinNote: string;
    unseenNote: string;
  };
  privacy: {
    /** The on/off choice for usage counts, and the question asked once after sign-in. */
    usageToggle: string;
    usageToggleHint: string;
    usageAskTitle: string;
    usageAskBody: string;
    usageAskYes: string;
    usageAskNo: string;
    policyWebRow: string;
    exportMine: string;
    row: string;
    title: string;
    storeTitle: string;
    storeBody: string;
    protectTitle: string;
    protectBody: string;
    choicesTitle: string;
    choicesBody: string;
    couldNotSave: string;
    analyticsTitle: string;
    analyticsBody: string;
    servicesTitle: string;
    servicesBody: string;
    retentionTitle: string;
    retentionBody: string;
    controlsSection: string;
    blockedNone: string;
    policySection: string;
    dataSection: string;
    supportRow: string;
    /** Carries `{date}` — when this policy text last changed. */
    lastUpdated: string;
    storeSummary: string;
    protectSummary: string;
    servicesSummary: string;
    analyticsSummary: string;
    retentionSummary: string;
    choicesSummary: string;
    deviceTitle: string;
    deviceSummary: string;
    deviceBody: string;
    licensesRow: string;
    licensesTitle: string;
    licensesIntro: string;
    /** Heading over the artwork credits, below the software list. */
    artworkTitle: string;
    licenseNote: string;
    feedbackRow: string;
    feedbackTitle: string;
    feedbackHint: string;
    feedbackPlaceholder: string;
    feedbackSend: string;
    feedbackThanks: string;
    /** Under the thanks: what actually happens to what they just wrote. */
    feedbackThanksBody: string;
    /** Back to an empty form, for the thought that arrives straight after. */
    feedbackAnother: string;
    feedbackRating: string;
    feedbackRatingHint: string;
    /** A star's accessibility label, e.g. "3 stars". `{n}` is the star. */
    feedbackStarLabel: PluralForms;
    /** Read out on the chosen star: a second tap removes the rating. */
    feedbackStarClearHint: string;
    feedbackAttachNote: string;
    /** The card grid's heading: what a piece of feedback is about. */
    feedbackTopicsTitle: string;
    /**
     * The card labels, keyed by the slug the database stores. Adding a key here
     * means adding it to `FEEDBACK_TOPICS`, the `feedback_topics_known`
     * constraint and `waves_submit_feedback`'s filter — all four, or the card
     * is drawn and then silently dropped on the way in.
     */
    feedbackTopics: {
      splitting: string;
      receipts: string;
      voice: string;
      groups: string;
      speed: string;
      design: string;
      bug: string;
      idea: string;
    };
    /**
     * Storyset's free licence is free *with attribution*: the credit has to be
     * visible wherever the illustrations are, which is this screen.
     */
    feedbackArtCredit: string;
    deleteRow: string;
    deleteRowHint: string;
    deleteTitle: string;
    deleteIntro: string;
    deleteGoesTitle: string;
    deleteGoesBody: string;
    deleteShared: string;
    deleteStaysTitle: string;
    deleteStaysBody: string;
    deleteExportFirst: string;
    deleteWhyLabel: string;
    deleteWhyPlaceholder: string;
    deleteConfirmLabel: string;
    deleteConfirmWord: string;
    /** Account deletion refused: the only owner of a company that still has people in it. {name} is the company. */
    deleteLastOwnerCompany: string;
    /** Opens that company, to hand it over or delete it. */
    deleteOpenCompany: string;
    deleteButton: string;
    deleteWorking: string;
    deleteDone: string;
    deleteSummary: PluralForms;
  };
  clone: {
    star: string;
    unstar: string;
    favoriteTitle: string;
    /** Favourite, on a business: nothing is cloned from one, so the star only orders the add-people-from-elsewhere list. */
    favoriteHintBusiness: string;
  };
  extras: {
    typeCompany: string;
    claimHistoryNote: string;
    theirPastBecomesYours: string;
    lockedTitle: string;
    lockedBody: string;
    unlock: string;
    oneChangeFailed: string;
    tryAgain: string;
    discardIt: string;
    needsUpdating: string;
    nothingIsLost: string;
    worthAMinute: string;
    sms: string;
    email: string;
  };
  errorBoundary: {
    title: string;
    body: string;
    action: string;
  };
  /** What the operator is currently saying to every running app: a newer build,
   *  a maintenance window, an incident, an announcement. The *shape* of each
   *  message is translated here; the operator's own words, when there are any,
   *  arrive from the server untranslated and are labelled with the language
   *  they were written in (`writtenIn`). */
  status: {
    /** Titles, one per kind. */
    maintenancePlanned: string;
    maintenanceNow: string;
    incident: string;
    announcement: string;
    /** Bodies composed from the window, with no operator text involved. */
    maintenanceFrom: string;
    maintenanceUntil: string;
    maintenanceSoon: string;
    incidentBody: string;
    /** The sentence that must be on every one of them. */
    keepGoing: string;
    /** "Written in English." — shown when the operator wrote in another language. */
    writtenIn: string;
    dismiss: string;
    /** Screen-reader announcement when the version wall takes the screen. */
    blockedAnnouncement: string;
  };
  /** A group's settle currency and the rates it converts foreign bills with —
   *  set once for the trip, overridable on a single bill (ADR-003, extended). */
  fx: {
    settlesIn: string;
    settlesInHint: string;
    settlesInLocked: string;
    /** The settings row listing the currencies pinned beside the group's own. */
    otherCurrencies: string;
    /** The currency picker's leading cards: the group's pinned currencies. */
    groupCurrencies: string;
    balancesIn: string;
    groupCurrencyLine: string;
    currencyOnly: string;
    tripRates: string;
    tripRatesBody: string;
    addRate: string;
    otherCurrenciesSubtitleTrip: string;
    otherCurrenciesSubtitleGroup: string;
    ratesInfoFetched: string;
    ratesInfoKept: string;
    editRate: string;
    newRate: string;
    removeRate: string;
    noRates: string;
    adminOnly: string;
    /** The direction switch on the rate editor: "1 {from} = … {to}". */
    swap: string;
    /** The quiet link that fills the rate in from today’s mid-market rate. */
    useTodaysRate: string;
    /** The link after a failed fetch, and the retry button after a partial backfill. */
    retryRate: string;
    /** A backfill skipped {n} bills that could only get a rate from another day (earliest {date}). */
    missingRatesStale: string;
    /** Runs the backfill again, accepting rates from other days. */
    missingRatesUseStale: string;
    /** "Add missing rates" banner. {n} is the number of bills without a rate. */
    /** Bold lead of the idle callout; the rest follows in muted type. */
    missingRatesLead: string;
    missingRatesRest: string;
    /** Short label on the callout's outlined pill. */
    missingRatesAddShort: string;
    missingRatesAction: string;
    /** {done} of {total}. */
    missingRatesProgress: string;
    /** {n} bills updated. */
    missingRatesDone: string;
    /** {n} updated, {failed} could not get a rate. */
    missingRatesPartial: string;
    /** Some bills are somebody else's to change. */
    missingRatesOthers: string;
    /** Says the number showing was fetched, not invented — the caption under a rate the app filled in. */
    todaysRate: string;
    /** Confirmation before a pinned rate is dropped. */
    removeConfirm: string;
    /** What a pinned rate does and does not touch. */
    appliesNote: string;
  };
  dashboard: {
    myDates: string;
    leave: string;
    vendorBalance: string;
  };
  personal: {
    clearFilters: string;
    prevMonth: string;
    nextMonth: string;
  };
  /** The client-side demo trip a brand-new account sees before it has any
   *  group of its own — the "Demo" pill, the group's banner, the
   *  write-blocked sheet, and Settings' own remove row. See `@/demo`. */
  demo: {
    /** The demo group's display name, wherever a group name is shown. */
    groupName: string;
    /** The destructive row — the group's ••• menu and Settings alike. */
    removeAction: string;
    /** Settings' own subtitle under `removeAction`. */
    removeHint: string;
    removeConfirmTitle: string;
    removeConfirmBody: string;
    removeConfirmCta: string;
    /** The sheet shown instead of saving, the moment a demo write is
     *  attempted — add expense, settle up, add a member, edit, invite. */
    gateTitle: string;
    gateBody: string;
    gateCreateGroup: string;
    gateKeepExploring: string;
  };
}

const en: UiStrings = {
  family: familyEn,
  claim: claimEn,
  calendar: {
    title: 'Calendar',
    today: 'Today',
    upcoming: 'Upcoming',
    comingUp: 'Coming up',
    seeAll: 'See all',
    agendaFor: 'Agenda · {date}',
    nothingPlanned: 'Nothing planned',
    filterAll: 'All',
    filterLeave: 'Leave & holidays',
    filterMoney: 'Money',
    filterWork: 'Work & events',
    filterBirthdays: 'Birthdays',
    add: 'Add',
    addHoliday: 'Holiday',
    addEvent: 'Event',
    recordLeave: 'Record leave',
    requestLeave: 'Request leave',
    myDates: 'My birthday & joining date',
    kindHoliday: 'Holiday',
    kindLeave: 'Leave',
    kindWage: 'Wages due',
    kindVendorBill: 'Vendor bill',
    kindCustomerBill: 'Customer bill unpaid',
    kindAdvance: 'Advance outstanding',
    kindTask: 'Work',
    kindEvent: 'Event',
    kindBirthday: 'Birthday',
    kindAnniversary: 'Work anniversary',
    birthdayOf: "{name}'s birthday",
    anniversaryOf: { one: '{name} · {n} year', other: '{name} · {n} years' },
    overdue: 'Overdue',
    overdueItems: { one: '{n} item overdue', other: '{n} items overdue' },
    totalDue: 'Total due {amount}',
    nothingDue: 'Nothing due',
    nothingOverdue: 'Nothing overdue',
    nothingUpcoming: 'Nothing upcoming',
    leaveTypeNames: LEAVE_TYPE_NAMES.en,
    leaveCasual: 'Casual',
    leaveSick: 'Sick',
    leaveOther: 'Other',
    halfDay: 'Half day',
    statusPending: 'Pending',
    statusApproved: 'Approved',
    statusRejected: 'Rejected',
    holidayName: 'Holiday name',
    holidayTitle: 'Add holiday',
    holidayPlaceholder: 'e.g. Diwali, office holiday',
    eventTitle: 'Event title',
    eventPeople: 'People involved',
    eventEveryone: 'Everyone',
    eventSite: 'Site, optional',
    eventDate: 'Date',
    eventTimeLabel: 'Time',
    eventSiteLabel: 'Site',
    eventOptional: '(optional)',
    eventTitlePlaceholder: 'e.g. Site visit, Team meeting',
    eventSearch: 'Search people…',
    eventSelected: 'Selected: {n}',
    eventCreate: 'Create event',
    eventSave: 'Save event',
    person: 'Person',
    startDate: 'From',
    endDate: 'To',
    reason: 'Reason, optional',
    leaveType: 'Type',
    save: 'Save',
    cancel: 'Cancel',
    approve: 'Approve',
    reject: 'Reject',
    withdraw: 'Withdraw request',
    remove: 'Remove',
    decisionNote: 'Add a note, optional',
    decisionTitle: 'Leave request',
    leaveApprovedToast: 'Leave approved for {name}',
    leaveRejectedToast: 'Leave declined for {name}',
    errName: 'Enter a name',
    errTitle: 'Enter a title',
    errRange: 'End date must be on or after the start',
    errHalfDay: 'Half day is for a single day',
    errOverlap: 'This overlaps other leave for the person',
    errWindow: 'Pick a date within the allowed range',
    errBeforeJoined: 'Leave can start from the joining date, {date}. Pick a day on or after it.',
    errPeople: 'Pick at least one person from your team',
    errTime: 'Use a time like 14:30',
    birthday: 'Birthday',
    datesTitle: 'Birthday & Joining Date',
    datesSubtitle: 'Keep these dates to remember and celebrate',
    joinedLabel: 'Joining date (optional)',
    selectDate: 'Select date',
    showBirthday: 'Show my birthday to colleagues',
    showBirthdayHint: 'Off by default. Only the day and month are saved, never the year.',
    clear: 'Clear',
    paidHolidays: 'Paid holidays',
    paidHolidaysHint: 'Holidays count as paid days in wage runs.',
    paidLeave: 'Paid sick/casual leave',
    paidLeaveHint: 'Approved sick and casual leave counts as paid days. Other leave is unpaid.',
    leavePolicy: 'Leave policy',
    leavePolicyHint: 'Casual, sick and other leave: how much each person earns every month.',
    leavePolicyRow: 'Casual, sick and other leave each person earns',
    leaveTypeAdd: 'Add leave type',
    leaveTypeEdit: 'Edit leave type',
    leaveTypeName: 'Name',
    leaveAccrual: 'Days earned per month (0 to 5, halves ok)',
    leaveCarry: 'Carry forward to next year',
    leaveCarryHint:
      'Unused days move into the next year. Off: they reset when the new leave year starts.',
    leaveCarryCap: 'Carry forward at most (days)',
    leaveAnnualCap: 'Earn at most per year (days)',
    leaveNoLimit: 'No limit',
    leavePaid: 'Paid leave',
    leavePaidHint: 'Counts as a paid day in wages',
    leaveOverdraw: 'Allow going below zero',
    leaveOverdrawHint: 'Off: a request beyond the balance cannot be approved.',
    leaveActive: 'In use',
    leaveParked: 'Not in use',
    leaveNone: 'No leave types yet. The owner can add them here.',
    leavePerMonth: '{n} a month',
    leaveCarries: 'carries forward',
    leaveResets: 'resets every year',
    leaveErrName: 'Give it a name.',
    leaveErrAccrual: 'Days per month must be 0 to 5 in steps of 0.5.',
    leaveErrCap: 'Limits must be a number of days, or empty for no limit.',
    leaveRemoveTitle: 'Remove {name}?',
    leaveRemoveBody:
      'Nobody will be able to request this leave type any more. To keep it for existing balances, turn it off instead.',
    leaveTypeNone: 'Other (not counted)',
    leaveLeft: '{n} left',
    leaveAfter: '{n} left after this',
    leaveDayCount: { one: '{n} day', other: '{n} days' },
    leaveDaysSelected: '{n} selected',
    leaveDaysAvailable: '{n} available',
    leaveBalances: 'Leave balance',
    leaveEarned: 'Earned',
    leaveTaken: 'Taken',
    leaveRequested: 'Requested',
    upcomingTimeOff: 'Upcoming time off',
    leaveOverBalance: 'Only {n} left in {type}. This request is longer.',
    leaveCannotApprove: 'Cannot approve: only {n} left in {type}.',
    wageRuleNote:
      'Wage days follow attendance. Holidays count as paid days when Paid holidays is on; approved leave counts as absent unless paid leave is on.',
    leaveOnDay: 'On leave',
    pendingLeaveTitle: {
      one: '{n} leave request to decide',
      other: '{n} leave requests to decide',
    },
  },
  tagNew: 'New',
  home: 'Home',
  members: 'Members',
  memberCount: { one: '{n} member', other: '{n} members' },
  notJoinedYet: 'Not joined yet',
  loadError: "Couldn't load this",
  loadErrorBody: 'Check your connection and pull to refresh, or try again.',
  couldNotSave: 'Could not save this. Please try again.',
  retry: 'Try again',
  categories: {
    food: 'Food & drink',
    groceries: 'Groceries',
    travel: 'Travel',
    stay: 'Stay',
    shopping: 'Shopping',
    entertainment: 'Fun',
    home: 'Home & bills',
    health: 'Health',
    gifts: 'Gifts',
    other: 'Other',
  },
  comments: {
    you: 'You',
    bold: 'Bold',
    italic: 'Italic',
    strike: 'Strikethrough',
  },
  annotate: {
    clear: 'Clear',
  },
  add: 'Add',
  cancel: 'Cancel',
  skip: 'Skip intro',
  next: 'Next',
  getStarted: 'Get started',
  language: 'Language',
  common: {
    appName: 'Waves Business',
    back: 'Back',
    loading: 'Loading…',
    undo: 'Undo',
    close: 'Close',
    cancel: 'Cancel',
    save: 'Save',
    edit: 'Edit',
    remove: 'Remove',
    delete: 'Delete',
    done: 'Done',
    about: 'About {title}',
    guest: 'Guest',
    name: 'Name',
    yourName: 'Your name',
    ok: 'OK',
    tooFastMoment: 'That was a lot at once. Wait a moment and try again.',
    tooFastLater: 'That was a lot at once. Try again in a little while.',
  },
  onboarding: [
    {
      title: 'Run your team',
      body: 'Attendance, wages and tasks for everyone in one place.',
    },
    {
      title: 'Invite with a link',
      body: 'Your staff join from a link and see only what is theirs.',
    },
    {
      // "payment app", not "UPI app": this is the first screen somebody in Dubai
      // or São Paulo sees, and UPI means nothing there.
      title: 'Get paid on time',
      body: 'Send estimates and bills, and see who still owes you.',
    },
  ],
  exportData: {
    exportFailed: 'Could not export your data. Please try again.',
    title: 'Export your data',
    format: 'Format',
    json: 'JSON (most detail)',
    csv: 'CSV (spreadsheet)',
    pdf: 'PDF (printable)',
    whatToExport: 'What to export',
    allMyGroups: 'All my businesses',
    preparing: 'Preparing…',
    ready: 'Export ready',
    webNote: 'On web the file is written to the app cache; use a device to share it onward.',
    shareTitle: 'Your Waves Business export',
  },
  groupExport: {
    formatLabel: 'Export format',
    pdf: 'PDF',
    excel: 'Excel',
    pdfHint: 'A clean, printable statement',
    excelHint: 'A detailed workbook for analysis',
    generate: 'Generate',
    preparing: 'Preparing…',
    ready: 'Export ready',
    shareTitle: 'Group export',
    updateNeeded: 'Update the app to export to PDF.',
    exportFailed: 'Could not build the export. Please try again.',
    generatedOn: 'Generated on',
    footer: 'Generated by Waves Business',
    colDate: 'Date',
    colAmount: 'Amount',
    colStatus: 'Status',
    colMember: 'Member',
    colBalance: 'Balance',
  },
  otaUpdates: {
    row: 'App updates',
    builtIn: 'Built-in',
    overTheAir: 'Over-the-air',
    channel: 'Channel',
    runtime: 'Runtime version',
    check: 'Check for updates',
    checking: 'Checking for updates…',
    downloading: 'Downloading the update…',
    upToDateTitle: "You're up to date",
    ready: 'Update downloaded. Restart to use it.',
    restart: 'Restart now',
    failed: 'Could not check for updates. Try again later.',
    unavailable: 'Updates are not available in this build.',
    bannerTitle: 'Latest update ready',
    bannerBody: "Restart to use it. You'll come back right here.",
    bannerRestart: 'Restart',
    bannerRestartA11y: 'Restart Waves Business to use the latest update',
    bannerDismiss: 'Not now',
    build: 'Build',
    updatedOn: 'Updated',
    storeTitle: 'App version',
    storeAvailable: 'Version {version} is available',
    storeUpdate: 'Update',
    storeCurrent: 'Up to date',
    improvementsTitle: 'Latest improvements',
    technical: 'Technical details',
    updateId: 'Update ID',
  },
  pendingChanges: {
    row: 'Pending changes',
    intro:
      'Changes saved on this phone that have not reached the server yet. Retry sends one again now; Discard removes it from this phone.',
    empty: 'Nothing is waiting. Every change has reached the server.',
    created: 'Made',
    attempts: 'Attempts',
    lastError: 'Last error',
    blockedBy: 'Waiting behind',
    retry: 'Retry now',
    retryAll: 'Retry all',
    discard: 'Discard',
    discardTitle: 'Discard this change?',
    discardBody:
      'It is removed from this phone and never sent. What the server has will show instead.',
    copy: 'Copy report',
    copied: 'Report copied',
    headline: { one: '{n} change waiting to sync', other: '{n} changes waiting to sync' },
    allSynced: 'Everything is synced',
    notSynced: 'Sending soon',
    needsLook: 'Needs review',
    refusedNote: "This change can't be sent as it is. Try again, or discard it.",
    waiting: 'Waiting',
    status: 'Status',
    stuckShort: 'Older than a day, not shown on screen',
    copyHint: 'Copy details to share or troubleshoot',
  },
  theme: {
    title: 'Appearance',
    light: 'Light',
    dark: 'Dark',
    lightHint: 'The pale lavender canvas.',
    darkHint: 'Easier on the eyes at night.',
    currently: 'Currently {scheme}',
    followingPhone: 'Following your phone',
    footnote: 'Following your phone lets the app turn dark when your phone does.',
  },
  twoStep: {
    row: 'Two-step login',
    rowHint: 'Codes for businesses that ask for them',
    title: 'Two-step login',
    bannerVerify: 'Verify two-step to keep working in {company}',
    bannerVerifyGeneric: 'Verify two-step to keep working',
    wrongCode: 'That code is not right.',
    locked: 'Too many tries. Please wait a while.',
    updateWaves: 'Please update Waves Business to continue.',
    tryLater: 'Could not do that. Try again in a moment.',
    checkFailed: 'Could not check this phone. Check your connection, then try again.',
    verified: 'Verified',
    verifyFirst: 'Verify two-step on this phone first.',
    newPhoneTitle: 'New phone',
    newPhoneBody: 'Enter the code from your other device, or ask your owner to approve this phone.',
    codeLabel: '6-digit code',
    continue: 'Continue',
    checkAgain: 'Check again',
    confirmPrompt: 'Confirm it is you',
    showCode: 'Show code',
    yourCode: 'Your code',
    newCodeIn: 'New code in {n}s',
    codeHint: 'Your business may ask for this code when you sign in on a new phone.',
    authenticatorTitle: 'Add an authenticator app',
    authenticatorOn: 'An authenticator app is set up.',
    authenticatorSteps:
      'Copy the key into your authenticator app, then type the 6-digit code it shows.',
    copyKey: 'Copy key',
    copied: 'Copied',
    openAuthenticator: 'Open in authenticator',
    noAuthenticatorApp: 'No authenticator app found. Copy the key instead.',
    confirm: 'Confirm',
    addAuthenticator: 'Add an authenticator app',
    replaceAuthenticator: 'Replace authenticator app',
    requireTitle: 'Require two-step login',
    requireHint: 'Everyone must verify on their phone before seeing business data.',
    requireConfirmTitle: 'Require two-step login?',
    requireConfirmBody: 'Everyone will need to verify two-step to open this business.',
    requireConfirmOld: 'They will need to update Waves Business: {names}.',
    requireOn: 'Turn on',
    requireOffTitle: 'Turn off two-step?',
    requireOffBody: 'Anyone with the business link will be able to open it without verifying.',
    requireOff: 'Turn off',
    peopleTitle: 'Two-step',
    approve: 'Approve',
    decline: 'Decline',
    approveTitle: "Approve {name}'s new phone?",
    declineTitle: "Decline {name}'s new phone?",
    approveBody:
      'They will be able to open the business on that phone. Their code moves to the new phone and the old phone stops working.',
    declineBody: 'That phone will not be let in.',
    resetTitle: 'Reset two-step for {name}?',
    resetBody:
      'Their codes and every verified session, including browsers, are removed in all businesses that require two-step. They set up the authenticator again and verify again.',
    reset: 'Reset two-step',
    newPhoneRow: 'New phone {platform}',
    memberOn: 'Two-step is on',
    moreFor: 'More actions for {name}',
  },
  sync: {
    refusal: {
      twoStep: 'Verify two-step on this phone, then this change will be saved.',
      companyGroup:
        "This is a business group, so this can't be added as a shared expense. Add it as a business entry instead.",
      adminOnly: 'Only an owner can make this change.',
      notMember: "You're no longer in this group, so this change can't be saved.",
      archived: "This business was closed or deleted, so this change can't be saved.",
      notFound: "Something this change refers to was removed, so it can't be saved.",
      conflict: 'Someone else changed this at the same time. Review it and try again.',
      guestExpired: 'Your guest trial has ended. Sign up to keep saving.',
      memberLeft:
        'Someone on this entry has left the business, so this change was not saved. Discard it, then make it again with the people who are still in.',
      companySlot:
        'An extra business needs its own subscription. Discard this one, then subscribe from Add business.',
      generic: 'The server did not accept it. Try again, or discard it.',
    },
    changed: {
      vendor: 'Vendor',
      bill: 'Vendor bill',
      payment: 'Vendor payment',
      advance: 'Vendor advance',
      order: 'Material order',
      client: 'Client',
      inquiry: 'Inquiry',
      complaint: 'Complaint',
      document: 'Estimate or bill',
      entry: 'Entry',
      wages: 'Wage payment',
      attendance: 'Attendance',
      leave: 'Leave',
      calendar: 'Calendar',
      task: 'Task',
      project: 'Project',
      staff: 'Staff member',
      settings: 'Business settings',
    },
    notSaved: 'Not saved.',
    openAgain: 'Open again',
    vendorNotSaved: 'Not saved yet. Open it again to correct it.',
    title: 'Sync over',
    wifi: 'Wi‑Fi only',
    wifiHint: 'Sync only on Wi‑Fi. Never spends mobile data.',
    cellular: 'Mobile data only',
    cellularHint: 'Sync only on mobile data, never Wi‑Fi.',
    both: 'Wi‑Fi & mobile data',
    bothHint: 'Sync on whatever connection is up.',
    footnote: 'Changes are always saved on your phone. This only decides when they leave it.',
    selected: 'selected',
    waitingWifi: 'Saved — waiting for Wi‑Fi to sync.',
    waitingCellular: 'Saved — waiting for mobile data to sync.',
    discardTitle: 'Discard this change?',
    discardBody: 'It is only on this phone. Once discarded, it is gone.',
  },
  lock: {
    subtitle: 'Keep your information private and your account safe.',
    requireShort: 'App lock',
    requireHint: 'Use Face ID, fingerprint or device PIN to open the app.',
    requireHintAndroid: 'Use a fingerprint, face unlock or device PIN to open the app.',
    footnoteShort: 'Your data is encrypted in transit and at rest.',
    title: 'Security',
    appLock: 'App lock',
    unlockPrompt: 'Unlock Waves Business',
    unlockFallback: 'Use passcode',
    turnOnPrompt: 'Confirm to turn on app lock',
    turnOffPrompt: 'Confirm to turn off app lock',
    unsupported: 'No Face ID, fingerprint or screen lock is set up on this device.',
    unsupportedAndroid: 'No fingerprint, face unlock or screen lock is set up on this device.',
    allowScreenshots: 'Allow screenshots',
    allowScreenshotsHint:
      'Off: screenshots and screen recordings of Waves Business come out blank.',
    graceImmediate: 'Straight away',
    graceSeconds: { one: 'After {n} second', other: 'After {n} seconds' },
    graceMinutes: { one: 'After a minute', other: 'After {n} minutes' },
    signOut: 'Sign out',
    signOutQuestion: 'Sign out?',
    signOutGuestWarning:
      'This is a guest account, so signing out leaves no way back into it. Add an email or phone number first if you want to keep it.',
    staySignedIn: 'Stay signed in',
    learnMore: 'Learn more',
    learnTitle: 'How your data is protected',
    learnTransit:
      'Everything between the app and our servers travels over an encrypted (TLS) connection.',
    learnRest: 'Data stored on our servers is encrypted at rest by our hosting providers.',
    learnLimits:
      'This is not end-to-end encryption: synced data can be processed by our servers to run the app. App lock protects this phone only.',
    accountTitle: 'Account security',
    accountSub: 'Manage how you sign in and keep your account secure.',
    email: 'Email',
    phone: 'Phone number',
    verified: 'Verified',
    addContact: 'Add an email or phone number',
    devicesSub: 'Manage devices signed in to your account.',
    activeNow: 'Active now',
    seeAll: 'See all',
    dataTitle: 'Data & privacy',
    dataSub: 'Control your data and privacy settings.',
    hideAmounts: 'Hide sensitive amounts',
    hideAmountsHint: 'Hides the figures on your Personal dashboard',
    deleteRow: 'Delete account',
    deleteHint: 'Permanently delete your account and data',
  },
  lostPage: {
    title: "This page isn't available",
    body: 'The link may be old or the page may have moved.',
    action: 'Go home',
  },
  signOutSheet: {
    guestTitle: 'This account cannot be signed back into',
    signedInAs: 'Signed in as {email}',
    allSafeBody:
      "Every change on this device has reached your account. Signing out clears this phone's copy — sign back in and your ledger comes back.",
    atRiskBody:
      "Signing out clears this phone's copy. These have not reached your account yet, so they go with it:",
    otherUnsent: {
      one: '{n} change to your businesses has not been sent',
      other: '{n} changes to your businesses have not been sent',
    },
    personalUnsent: {
      one: '{n} personal record has not been sent',
      other: '{n} personal records have not been sent',
    },
    refused: {
      one: "{n} change hasn't synced",
      other: "{n} changes haven't synced",
    },
    refusedHint: 'Waiting longer will not send these. Save a copy to keep them.',
    sessionLost: 'You were signed out. Sign in again to keep syncing.',
    draftsUnsent: {
      one: '{n} expense you were still typing',
      other: '{n} expenses you were still typing',
    },
    offlineHint: 'Nothing can be sent right now. Save a copy before you go.',
    syncNow: 'Sync now',
    syncing: 'Sending…',
    syncFailed: 'Could not send everything. Try again, or save a copy.',
    copyNow: 'Save a copy',
    copying: 'Preparing…',
    copyFailed: 'Could not make the file.',
    copySaved: 'Saved {file}',
    copyShareTitle: 'Your Waves Business data',
  },
  connectedApps: {
    title: 'Connected apps',
    row: 'Connected apps',
    rowHint: 'AI assistants that can reach your Waves account',
    rowCount: { one: '{n} connected', other: '{n} connected' },
    rowNone: 'None connected',
    intro:
      'AI assistants you have allowed to use your Waves account. Disconnect one and it loses access straight away.',
    connectedOn: 'Connected {when}',
    disconnect: 'Disconnect',
    confirmTitle: 'Disconnect {name}?',
    confirmBody:
      'It loses access to your Waves account straight away. You can connect it again later.',
    disconnected: '{name} disconnected.',
    couldNotDisconnect: 'Could not disconnect. Please try again.',
    emptyTitle: 'No connected apps',
    emptyBody: 'AI assistants you connect to your Waves account will show up here.',
    emptyLink: 'How to connect an assistant',
    scopeProfile: 'Your name and photo',
    scopeEmail: 'Your email address',
    scopePhone: 'Your phone number',
    scopeOther: 'Your Waves account data',
    unnamed: 'Unnamed app',
  },
  devices: {
    couldNotSignOut: 'Could not sign out the other devices. Please try again.',
    signedOutElsewhere:
      'You were signed out because you logged out this device from another device.',
    title: 'Devices',
    subtitle: 'Manage devices signed in to your account',
    infoFree: 'Free plan allows {n} active devices at a time.',
    infoPaid: 'Your plan allows {n} active devices at a time.',
    infoBody: "A device you haven't used in a while stops counting automatically.",
    learnMore: 'Learn more',
    learnTitle: 'How device limits work',
    learnBody:
      'You can use {limit} active devices at a time. A device you have not used in {days} days stops counting on its own, and signing a device out frees its place straight away.',
    activeTitle: 'Active devices ({active}/{limit})',
    otherTitle: 'Other devices',
    sortBy: 'Sort by',
    sortLast: 'Last active',
    sortName: 'Name',
    addDevice: 'Add device',
    addTitle: 'Add another device',
    addBody:
      'Install Waves Business on the other device and sign in with the same email. It shows up here once it is signed in.',
    signOutAllTitle: 'Sign out of all other devices?',
    thisDevice: 'This device',
    signedOut: 'Signed out',
    lastActive: 'Last active {when}',
    signOutOthers: 'Log out all other devices',
    eraseOthers: 'Sign out and erase other devices',
    eraseOthersHint:
      'For a lost phone: also wipes the other devices. Changes on them that have not synced yet will be lost for good.',
    signOutOthersHint: 'Signs out every device except this one. They ask for a login next time.',
    signedOutOthers: {
      one: 'Signed out {n} other device.',
      other: 'Signed out {n} other devices.',
    },
    onlyThisDevice: 'This is the only device signed in.',
    historyNote: 'Showing the last three months.',
    gateTitle: 'Signed in on too many devices',
    gateDevices: '{active} devices',
    gateAllowed: '{limit} allowed',
    gateDetail: "You're signed in on {active} devices, but your free plan allows {limit}.",
    gateBody:
      'The free plan covers {limit} devices at a time, and this account is over that. Log out the others to keep using Waves Business on this one.',
    gateAction: 'Log out other devices',
    gateDismiss: 'Not now',
  },
  yourData: {
    title: 'Your data',
    rowHint: 'Export your data',
    exportSection: 'Export',
    exportHint: 'Save as JSON, CSV or PDF',
  },
  account: {
    facePaying: 'Paying',
    faceSettings: 'Settings',
    appSettings: 'App settings',
    saved: 'Saved',
    displayName: 'Display name',
    displayNameHint: 'Everyone you share a group with sees this.',
    addressHint: 'Never posted to. Kept for your own records.',
    currencyLabel: 'Currency',
    currencyFromCountry: 'Set from your country',
    currencyChosen: 'Chosen by you',
    countryRequired: 'Pick your country to set your currency and payment options.',
    addressTitle: 'Address',
    addressOptional: 'Optional',
    addressPlaceholder: 'Street, city, postal code',
    you: 'You',
    updatePhoto: 'Update photo',
    updatePhotoBody: 'Choose how you want to add your photo.',
    takeNewPhoto: 'Take a photo',
    chooseFromLibrary: 'Choose from gallery',
    removePhoto: 'Remove photo',
    howPeoplePayYou: 'How people pay you',
    yourRailDetails: 'Your {rail} details',
    handleWrong: 'That does not look like {hint}.',
    railLinkNote:
      'People paying you get a one-tap payment. Waves Business never handles the money.',
    railManualNote:
      'People paying you see this, to pay from their own bank app. Waves Business never handles the money.',
    nothingToAdd: 'Nothing to add — people will record what they paid you by hand.',
    sectionAccount: 'Account',
    sectionHelp: 'Help',
    sectionPreferences: 'Preferences',
    sectionData: 'Privacy & security',
    sectionBackup: 'Data & backup',
    contactUs: 'Contact us',
    yourAccount: 'Your account',
    yourAccountHint: 'Email, phone, or a linked account',
    finishTitle: 'Finish your profile · {done} of {total}',
    finishName: 'Add your name',
    finishNameHint: 'So your team knows it’s you',
    finishPhoto: 'Add a photo',
    finishPhotoHint: 'So your team knows who you are',
    finishContact: 'Add an email or phone',
    finishContactHint: 'Keeps your account safe if you change phones',
    finishCountry: 'Set your country',
    finishCountryHint: 'Picks your currency and payment apps',
    finishPayment: 'Add how you get paid',
    finishPaymentHint: 'UPI or PayPal, so clients can pay you in one tap',
    notifications: 'Notifications',
    themeRow: 'Appearance',
    dollarRow: 'Dollar ($) means',
    dollarAsk: 'Ask each time',
    dollarFootnote:
      'Applies when you type or say $, dollars or bucks. Naming one (A$, US dollars, AUD) always wins.',
    languageFollowingPhone: 'Following your phone — {language}',
    languageRestartHint: '{language} · reopen Waves Business to mirror it',
    languageRestartHintBack: '{language} · reopen Waves Business to turn the layout back',
    restartTitle: 'Close and open Waves Business again',
    restartNow: 'Restart Waves Business',
    restartNowMirror: 'Restart Waves Business now to mirror the layout?',
    restartNowUnmirror: 'Restart Waves Business now to turn the layout back?',
    restartBannerMirror:
      'The words have changed already. Mirroring the layout — the arrows, the sides everything sits on — is something the phone decides when the app starts, so it takes effect next time you open it.',
    restartBannerUnmirror:
      'The words have changed already. Turning the mirrored layout back the other way is something the phone decides when the app starts, so it takes effect next time you open it.',
    languageFooterNote:
      "Your phone's language is the default, and choosing one here only changes Waves Business. Amounts and dates still follow where you are — reading the app in Hindi in Dubai does not move you to India.",
    lockOn: 'App lock on · asks {when}',
    lockOff: 'App lock off · anyone holding your phone can open Waves Business',
    signOutGuestHint: 'This guest account lives on this device only',
    signOutHint: 'Nothing is deleted; sign back in whenever',
  },
  assistant: {
    composerPlaceholder: 'Ask or add… e.g. 800 lunch with Anu',
    composerLabel: 'Type a command or a question',
    composerSend: 'Send',
    composerTypeInstead: 'Type instead',
    composerUseMic: 'Use the mic',
  },
  companyActivity: {
    you: 'You',
    youObj: 'you',
    all: 'All',
    money: 'Money',
    attendance: 'Attendance',
    tasks: 'Tasks',
    people: 'People',
    vendors: 'Vendors & bills',
    yesterday: 'Yesterday',
    showOlder: 'Show older',
    subtitle: 'Payments, bills, advances and more',
    searchActivity: 'Search activity',
    filter: 'Filter',
    empty: 'Nothing has happened yet',
    statusPresent: 'present',
    statusHalf: 'half day',
    statusAbsent: 'absent',
    expense: '{actor} added an expense',
    expenseFor: '{actor} added an expense for {name}',
    allowance: '{actor} added daily allowance',
    allowanceFor: '{actor} added daily allowance for {name}',
    advance: '{actor} gave {name} an advance',
    wages: '{actor} paid wages to {name}',
    reimbursed: '{actor} reimbursed {name}',
    cashReturned: '{actor} recorded cash returned by {name}',
    companyPaid: '{actor} recorded a business payment',
    approved: '{actor} approved the claim of {name}',
    rejected: '{actor} rejected the claim of {name}',
    attendanceOne: '{actor} marked {name} {status}',
    attendanceMany: { other: '{actor} marked {n} people {status}' },
    taskAssigned: "Task '{title}' assigned to {name}",
    taskDone: "Task '{title}' done by {name}",
    taskBlocked: "Task '{title}' blocked for {name}",
    joined: '{name} joined',
    joinedManager: '{name} joined as a manager',
    added: '{name} was added',
    markedNotEmployed: '{actor} marked {name} not employed',
    left: '{name} left',
    vendorBill: '{actor} added a bill from {vendor}',
    vendorBillPending: '{actor} added a bill from {vendor}, waiting for confirmation',
    vendorBillRejected: 'Bill from {vendor} was rejected',
    vendorPayment: '{actor} recorded a payment to {vendor}',
    vendorAdvance: '{actor} gave {vendor} an advance',
    vendorReceived: '{vendor} confirmed the payment',
    estimateCreated: '{actor} created estimate {number} for {customer}',
    billCreated: '{actor} created bill {number} for {customer}',
    billPaid: 'Bill {number} for {customer} was paid',
    heads: {
      expense: 'Expense added',
      expenseFor: 'Expense added',
      allowance: 'Daily allowance added',
      allowanceFor: 'Daily allowance added',
      advance: 'Advance given',
      wages: 'Wages paid',
      reimbursed: 'Reimbursed',
      cashReturned: 'Cash returned',
      companyPaid: 'Business payment',
      approved: 'Claim approved',
      rejected: 'Claim rejected',
      attendanceOne: 'Attendance updated',
      attendanceMany: 'Attendance updated',
      taskAssigned: 'Task assigned',
      taskDone: 'Task done',
      taskBlocked: 'Task blocked',
      joined: 'Joined',
      joinedManager: 'Manager joined',
      added: 'Person added',
      markedNotEmployed: 'Marked not employed',
      left: 'Left',
      vendorBill: 'Vendor bill',
      vendorBillPending: 'Vendor bill pending',
      vendorBillRejected: 'Vendor bill rejected',
      vendorPayment: 'Vendor payment',
      vendorAdvance: 'Vendor advance',
      vendorReceived: 'Payment confirmed',
      estimateCreated: 'Estimate created · {number}',
      billCreated: 'Bill created · {number}',
      billPaid: 'Bill paid · {number}',
    },
  },
  companyDocs: {
    title: 'Estimates & Bills',
    estimate: 'Estimate',
    bill: 'Bill',
    all: 'All',
    estimates: 'Estimates',
    bills: 'Bills',
    unpaid: 'Unpaid',
    syncing: 'Syncing',
    draft: 'Draft',
    sent: 'Sent',
    accepted: 'Accepted',
    declined: 'Declined',
    part_paid: 'Part paid',
    paid: 'Paid',
    newEstimate: 'New estimate',
    newBill: 'New bill',
    customer: 'Customer name',
    phone: 'Phone (optional)',
    date: 'Date',
    description: 'Description',
    qty: 'Qty',
    rate: 'Rate',
    amount: 'Amount',
    addItem: 'Add item',
    removeItem: 'Remove item',
    discount: 'Discount (optional)',
    notes: 'Notes (optional)',
    subtotal: 'Subtotal',
    total: 'Total',
    payments: 'Payments received',
    amountLeft: 'Balance due',
    dueDate: 'Due date (optional)',
    noDueDate: 'No due date',
    overdue: 'Overdue',
    dueOn: 'Due {date}',
    remind: 'Remind on WhatsApp',
    markReceived: 'Mark received',
    upiTitle: 'Pay by UPI',
    upiScan: 'Scan to pay {amount}',
    upiCopy: 'Copy UPI ID',
    upiShare: 'Share',
    upiAdd: 'Add your UPI ID to show a payment QR',
    billTo: 'Bill to',
    estimateFor: 'Estimate for',
    recordPayment: 'Record payment',
    sharePdf: 'Share PDF',
    convert: 'Convert to bill',
    edit: 'Edit',
    delete: 'Delete',
    save: 'Save',
    notFound: 'Document not found',
    linkedBill: 'View bill',
    linkedEstimate: 'View estimate',
    footer: 'This is not a tax invoice.',
    nameError: 'Enter a customer name (up to 120 characters).',
    itemsError: 'Add 1–50 items.',
    itemError: 'Enter a description, positive quantity and valid rate.',
    addTax: 'Add tax',
    taxName: 'Tax name',
    taxRate: 'Tax rate, percent',
    removeTax: 'Remove tax',
    taxNumber: 'GSTIN',
    taxError: 'Enter a tax name and a rate from 0.01 to 100.',
    discountError: 'Discount must be less than the subtotal.',
    totalError: 'Enter a positive total within the allowed limit.',
    below_paidError: 'Total cannot be less than payments received.',
    amountError: 'Enter a positive payment amount.',
    overError: 'Amount exceeds the balance due.',
    paymentNotRecorded:
      'The bill was saved, but the payment was not recorded. Record it from here.',
    failed: 'Could not save. Please try again.',
    deleteTitle: 'Delete document?',
    deleteBody: 'This document will be removed.',
    searchLabel: 'Search',
    searchPlaceholder: 'Search by number, name or title',
    addLabel: 'New',
    estimatesOpenTotal: 'Estimates not billed yet: {amount} ({n})',
    billsCount: { one: '{n} bill', other: '{n} bills' },
    noDocsTitle: 'No estimates or bills yet',
    noDocsBody: 'Create estimates, add bills, and track payments in one place.',
    createBill: 'Create bill',
    noMatch: 'Nothing matches',
    selectCustomer: 'Select or add customer',
    pickClient: 'Pick a client',
    itemsCount: 'Items ({n})',
    notesOptional: 'Notes (optional)',
    paymentStatus: 'Payment status',
    saveShare: 'Save & share',
    createdBy: 'Created by',
    acceptedBy: 'Accepted by',
    declinedBy: 'Declined by',
    activity: 'Activity',
    nextAction: 'Next action',
    add: 'Add',
    duplicate: 'Duplicate',
    print: 'Print',
    markSent: 'Mark as sent',
    paymentEvt: 'Payment received',
    viewAll: 'View all',
    showLess: 'Show less',
    editEstimate: 'Edit estimate',
    editBill: 'Edit bill',
    saveChanges: 'Save changes',
    preview: 'Preview',
    estimateNo: 'Estimate no.',
    billNo: 'Bill no.',
    status: 'Status',
    detailsTitle: '{type} details',
  },
  company: {
    attendanceTitle: 'Attendance',
    attendanceMine: 'My attendance',
    attendanceEmpty: 'Add employees to get started.',
    attendancePresent: 'Present',
    attendanceHalf: 'Half',
    attendanceAbsent: 'Absent',
    attendanceMarkAll: 'Mark all present',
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
    sentToReview: 'Sent',
    rejectedOne: 'Rejected · {name}',
    swipeApprove: 'Approve',
    swipeReject: 'Reject',
    attendancePresentCount: '{n} present',
    earnedWeekDays: {
      one: 'This week: {n} day, about {amount}',
      other: 'This week: {n} days, about {amount}',
    },
    earnedWeekHours: {
      one: 'This week: {n} hour, about {amount}',
      other: 'This week: {n} hours, about {amount}',
    },
    shareSlip: 'Share slip',
    payslipTitle: 'Payslip',
    payslipEmployee: 'Employee',
    payslipPeriod: 'Period',
    payslipPaidOn: 'Paid on',
    payslipDays: 'Days worked',
    payslipWages: 'Wages',
    payslipAllowances: 'Allowances',
    payslipGross: 'Gross',
    payslipAdvanceCut: 'Advance recovered',
    payslipDeductions: 'Deductions',
    payslipNet: 'Net pay',
    payslipPaidNow: 'Paid now',
    payslipStillDue: 'Still due',
    payslipFooter: 'A record of wages paid, made with Waves Business.',
    attendanceSearch: 'Search employees...',
    attendanceDepartment: 'Department',
    workToday: 'Today',
    attendanceNote: 'Add note',
    attendanceNotePlaceholder: 'Add a note (optional)',
    attendanceHalfDay: 'Half day',
    attendanceMark: 'Mark',
    attendanceClear: 'Clear',
    attendanceFilters: 'Filters',
    attendanceStatus: 'Status',
    attendanceNotMarked: 'Not marked',
    attendanceMore: 'More options',
    attendanceDailyView: 'Daily view',
    attendanceWeeklyView: 'Weekly view',
    attendanceMonthlyView: 'Monthly view',
    attendanceSetStatus: 'Mark attendance',
    attendanceMarkAllAbsent: 'Mark all absent',
    attendanceOnLeave: 'On leave',
    attendanceLeaveApplied: 'Leave applied',
    attendanceLeave: 'Leave',
    attendanceSaving: 'Saving',
    attendanceMember: 'Member',
    attendanceMarkHoliday: 'Mark as holiday',
    attendanceHolidayEdit: 'Holiday: {name}',
    attendancePrevious: 'Previous',
    attendanceNext: 'Next',
    attendanceSaved: 'Saved',
    attendanceOverwriteTitle: 'Replace existing marks?',
    attendanceOverwriteBody: {
      one: '{n} person already has a different mark for this day. Replace it?',
      other: '{n} people already have a different mark for this day. Replace them?',
    },
    attendanceNoMatch: 'No one matches',
    attendanceNoMatchBody: 'Your search or filters hide everyone. Clear them to see the team.',
    attendanceClearFilters: 'Clear filters',
    attendanceMarkShownBody:
      'This marks only the {n} people shown. Anyone hidden by your search or filters is left out.',
    attendanceTasks: { one: '{n} task', other: '{n} tasks' },
    attendancePreviousMonth: 'Previous month',
    attendanceNextMonth: 'Next month',
    tabDetails: 'Details',
    editEmployee: 'Edit employee',
    changeEmploymentType: 'Change employment type',
    deleteEmployee: 'Delete employee',
    deleteEmployeeTitle: 'Delete {name}?',
    deleteEmployeeBody:
      'They are removed from your team. Nothing is lost: they have no entries or attendance.',
    deleteHasHistory: 'Has history — mark as not employed instead',
    statusActive: 'Active',
    attendanceMonthTitle: 'Attendance ({month})',
    daysPresent: 'days present',
    viewReport: 'View report',
    viewFullAttendance: 'View full attendance',
    birthdayJoining: 'Birthday & Joining',
    addBirthdayJoining: 'Add birthday and joining date',
    joiningDate: 'Joining date',
    detailPhone: 'Phone',
    detailEmail: 'Email',
    detailMileage: 'Mileage rate',
    workTitle: 'Daily work',
    departments: 'Departments',
    department: 'Department',
    departmentNone: 'None',
    departmentAdd: 'Add department',
    departmentRename: 'Rename department',
    departmentRemove: 'Remove department',
    departmentActions: 'Department actions',
    departmentNameError: 'Enter a different department name.',
    departmentsNone: 'No departments yet',
    departmentOwner: 'Owner',
    departmentEmpty: 'No one in this department yet',
    departmentRemoveBody: {
      one: 'The 1 person in {name} will have no department.',
      other: 'The {n} people in {name} will have no department.',
    },
    workSearch: 'Search tasks, employees...',
    workAllTasks: 'All tasks',
    workDueToday: 'Due today',
    workCompleted: 'Completed',
    workMineTasks: 'My tasks',
    workFilter: 'Filter',
    workTime: 'Time (HH:MM)',
    workNoTime: 'No time',
    workMine: 'My work today',
    workEmpty: 'No tasks for this day.',
    workByDate: 'By date',
    workByPerson: 'By person',
    workByStatus: 'By status',
    workOverdue: 'Overdue',
    workPriority: 'Priority',
    workPrioNormal: 'Normal',
    workPrioUrgent: 'Urgent',
    workPrioVeryUrgent: 'Very urgent',
    workLateOn: 'Late · {date}',
    workOpenN: '{n} open',
    workDoneN: 'Done · {n}',
    workNoTasks: 'No tasks yet',
    workNoTasksHint: 'Add a task to assign work, set a due date and keep track easily.',
    workNoMatch: 'No tasks match "{q}"',
    workNoneForYou: 'No tasks for you',
    workShowTeam: 'Show team tasks',
    workBlockedInTeam: '{n} blocked in the team',
    workExport: 'Export report',
    workExportRange: 'Time period',
    workThisWeek: 'This week',
    workThisMonth: 'This month',
    workCustom: 'Custom',
    workFrom: 'From',
    workTo: 'To',
    workReportType: 'Report type',
    workRepList: 'Task list',
    workRepPerson: 'Per person',
    workRepSite: 'Per site',
    workRepOverdue: 'Overdue & completion',
    workExportSub: 'Get a report of your tasks in PDF or Excel.',
    exportPayments: 'Payments',
    exportTasks: 'Tasks',
    workFileFormat: 'File format',
    workGenerate: 'Generate report',
    workRepListSub: 'All tasks with status',
    workRepPersonSub: 'Tasks by assignee',
    workRepSiteSub: 'Tasks by site/location',
    workRepOverdueSub: 'Overdue, completed & pending',
    workColNumber: '#',
    workColTitle: 'Task',
    workColDate: 'Date',
    workColStatus: 'Status',
    workColOpen: 'Open',
    workColTotal: 'Total',
    workCompletion: 'Completion rate',
    workDaysLate: 'Days late',
    workAdd: 'Add task',
    workEdit: 'Edit task',
    workTitleField: 'Task title',
    workPerson: 'Person',
    workSite: 'Site',
    workNoSite: 'No site',
    workTodo: 'To do',
    workDoing: 'In progress',
    workDone: 'Done',
    workHeaderSub: 'Site work, visits and follow-ups',
    workBlocked: 'Blocked',
    workReason: 'Why is it blocked?',
    workNote: 'Note',
    workDue: 'Due date & time',
    workNotesOptional: 'Notes (optional)',
    workDueDate: 'Due date',
    workDueTime: 'Due time',
    workRepeat: 'Repeat tomorrow',
    workRemove: 'Remove',
    workStatus: 'Status',
    workUpdateStatus: 'Update status',
    workAddNote: 'Add a note (optional)',
    workSeeAll: 'See all',
    workSaveError: 'Could not save. Try again.',
    taskDescription: 'Task description',
    taskDescriptionHint: 'What do you want to do?',
    taskResponsible: 'Responsible',
    taskHelpers: 'Also working on it (optional)',
    taskHelpersNone: 'Nobody',
    taskHelpersMax: 'Up to 5 people',
    taskAssignTitle: 'Assign to people',
    taskAssignN: 'Assign ({n})',
    workAlsoOn: 'Also on it: {names}',
    taskPeople: { one: '{n} person', other: '{n} people' },
    taskDeadline: 'Deadline (optional)',
    taskPhotoLabel: 'Attach photo (optional)',
    taskAddPhoto: 'Add Photo',
    taskVoiceTitle: 'Or just say it…',
    taskVoiceBody: 'Tap the mic to add your task by voice',
    taskSave: 'Save Task',
    taskNeedTitle: 'Write what needs to be done.',
    taskNeedPeople: 'Choose at least one person.',
    taskBadDay: 'Pick a deadline from today to a week ahead.',
    taskPhotoFailed: 'Tasks saved, but a photo did not upload. Tap Save Task to try it again.',

    tab: 'Business',
    listTitle: 'Your businesses',
    listSubtitle: 'Manage and switch between your businesses',
    currentCompany: 'Current business',
    myStatement: 'My statement',
    summary: 'Business summary',
    employees: 'Employees',
    addEntry: 'Add entry',
    periodMonth: 'This month',
    periodLast: 'Last month',
    periodAll: 'All time',
    balance: 'Balance',
    companyOwesYou: 'Business owes you',
    settled: 'All settled',
    companyOwesAll: 'Business owes employees',
    employeesOweAll: 'Employees owe the business {amount}',
    addEmployee: 'Add employee',
    employeeId: 'Employee ID',
    employeeIdOptional: 'Employee ID (optional)',
    addEmployeeId: 'Add employee ID',
    employeeIdTaken: 'That employee ID is already used by someone else.',
    fromPastCompany: 'From another business',
    fromPastCompanyBody: 'Reuse people you manage elsewhere',
    pastSearch: 'Search by name or business',
    pastEmpty: 'No one to add from your other businesses.',
    pastAddSelected: 'Add {n} selected',
    pastFrom: 'From {companies}',
    pastLoadFailed: "Couldn't load your other businesses.",
    welcomeEmployee:
      'Add your fuel, travel and daily allowance here. Only you and the business admin can see your entries.',
    brought: 'Brought forward',
    expenses: 'Expenses',
    bata: 'Daily allowance',
    advances: 'Advances',
    wages: 'Wages paid',
    paidOut: 'Paid to employee',
    returned: 'Returned by employee',
    byCategory: 'Expenses by category',
    entries: 'Entries',
    none: 'Nothing recorded in this period',
    noEmployees: 'No employees yet. Invite them to start.',
    noEmployeesTitle: 'No employees yet',
    noEmployeesHelper: 'Add your team to track their expenses, attendance and wages.',
    pending: 'Waiting for approval',
    rejected: 'Rejected',
    kExpense: 'Expense',
    kAllowance: 'Daily allowance',
    kAdvance: 'Advance given',
    kWages: 'Wages paid',
    kWriteoff: 'Advance written off',
    leaveCompanyOwes: 'Business owes {amount}',
    leaveTheyOwe: 'They owe {amount}',
    leaveAllSettled: 'Nothing owed either way',
    leaveSettleNow: 'Settle now',
    leaveWriteOff: 'Write off',
    leaveWriteOffTitle: 'Write off what they owe',
    leaveWriteOffBody:
      'This clears the advance without any cash moving. It stays in the statement and cannot be undone.',
    undoReasonLabel: 'Reason (required)',
    leaveWriteOffConfirm: 'Write off {amount}',
    leaveReasonTitle: 'Why are they leaving?',
    leaveReasonResigned: 'Resigned',
    leaveReasonJobOver: 'Job is over',
    leaveReasonRemoved: 'Removed',
    leaveReasonAbsconded: 'Absconded',
    leaveReasonDeceased: 'Passed away',
    leaveReasonOther: 'Other',
    writeoffTooHigh: 'That is more than they owe.',
    undoPayment: 'Undo payment',
    undoTitle: 'Undo this payment?',
    undoBody:
      'The payment is voided and what it covered goes back to unpaid. The employee is told.',
    undoDone: 'Payment undone',
    undoLaterDepends: 'A later payment depends on this one. Undo the latest payment first.',
    undoNotAllowed: 'Only the owner can do this, or whoever made it within 24 hours.',
    undoReasonRequired: 'Write a reason first.',
    undoFailed: 'Could not finish this. Check your connection and try again.',
    restoreTitle: 'Past employees',
    restoreHint: 'Did they work here before? Mark them as working again, then send their invite.',
    salaryPayment: 'Salary payment',
    tabOverview: 'Overview',
    tabManagers: 'Managers',
    tabPayments: 'Payments',
    tabVendors: 'Vendors',
    tabMyTeam: 'My team',
    barPeople: 'People',
    barPending: 'Pending',
    barMore: 'More',
    barTeam: 'Team',
    teamTabTasks: 'Tasks',
    moreBudgets: 'Budgets & sites',
    moreStatements: 'Statements & export',
    agentsTitle: 'AI agents',
    agentsAllow: 'Allow AI agents',
    agentsAllowHint: 'People can connect Claude or ChatGPT to this business.',
    agentsApproval: 'Agent changes need approval',
    agentsApprovalHint: 'Expenses an agent adds wait for you to approve them.',
    agentsConnected: 'Connected',
    agentsEmpty: 'No agents connected. People connect from Claude/ChatGPT via Connect → Waves.',
    agentsActivity: 'Agent activity',
    agentsActivityEmpty: 'Nothing yet.',
    agentsRevoke: 'Revoke',
    agentsActions: 'Agent actions',
    agentsLastUsed: 'Last used {when}',
    agentsNeverUsed: 'Not used yet',
    companyRulesTitle: 'Business rules',
    moreSettings: 'More settings',
    moreSettingsHint: 'Attendance, expenses, estimates, bills and more',
    tileCurrency: 'Currency',
    tileDetails: 'Details',
    tileBranding: 'Branding',
    tileBrandingHint: 'Logo',
    pendingNone: 'Nothing is waiting',
    pendingNoneBody: 'Claims and budget requests that need you show up here.',
    pendingVendorBills: { one: '{n} vendor bill to confirm', other: '{n} vendor bills to confirm' },
    pendingUnpaidBills: { one: '{n} unpaid bill', other: '{n} unpaid bills' },
    pendingBlockedTasks: { one: '{n} blocked task', other: '{n} blocked tasks' },
    pendingUnmarked: '{n} not marked today',
    teamLine: 'Your team · {employees}',
    pillOwner: 'Owner',
    ownersTitle: 'Owners',
    ownersHint: 'Runs the company: pay, roles and settings',
    statOwes: 'Business owes employees',
    statPending: { one: '{n} pending payment', other: '{n} pending payments' },
    statPaidMonth: 'Paid to staff this month',
    statVsLast: '{pct}% vs last month',
    statAdvances: 'Total advances outstanding',
    qaInvite: 'Invite employees',
    qaRecord: 'Record payment',
    overviewActiveToday: 'Active today',
    overviewPresent: 'Present',
    overviewAbsent: 'Absent',
    overviewUnmarked: 'Pending',
    ovBell: 'Notifications',
    overviewOnLeave: 'On leave',
    ovAttendance: 'Attendance',
    ovPickDate: 'Pick a day',
    ovVsLast: '{pct} vs last month',
    ovTaskDone: 'Mark done: {title}',
    ovEscAdvance: 'Advance request',
    ovEscExpense: 'Expense approval pending',
    ovEscPool: 'Fund request',
    ovEscBill: 'Vendor bill to confirm',
    ovEscAbsent: { one: 'Attendance missed for {n} day', other: 'Attendance missed for {n} days' },
    ovEscBlocked: 'Task blocked: {title}',
    ovAgoNow: 'Just now',
    ovAgoMin: '{n}m ago',
    ovAgoHour: '{n}h ago',
    ovAgoDay: '{n}d ago',
    ovAllClearBody: 'No pending tasks or urgent issues.',
    ovAttention: 'Needs your attention',
    ovPresentOf: '{n} of {total} present',
    ovAllMarked: 'All marked',
    ovMarkAttendance: 'Mark attendance',
    ovComingUp: 'Coming up',
    ovOverdue: 'Late',
    ovBlocked: 'Blocked',
    ovNothingToPay: 'Nothing to pay',
    ovNoPaymentsYet: 'No payments yet this month',
    ovNoAdvancesOut: 'No advances out',
    ovPayrollRun: 'Payroll run',
    ovPaidMonth: 'Paid this month',
    ovPaidOut: 'Paid to staff and vendors this month',
    ovAdvances: 'Outstanding advances',
    ovCrore: '{n} Cr',
    ovAllClear: 'All clear',
    ovPaymentsPendingN: { one: '{n} payment pending', other: '{n} payments pending' },
    ovAttendanceToday: "Today's attendance",
    ovSeeAll: 'See all',
    ovEmptyTitle: 'Add your first employee',
    ovEmptyBody: 'Invite people to see attendance, tasks and payments here.',
    ovEditLayout: 'Edit layout',
    ovLayoutHint: 'Hold ≡ and drag to reorder',
    ovResetLayout: 'Reset to default',
    ovHiddenCards: 'Hidden cards',
    ovHideCard: 'Hide {name}',
    ovAddCard: 'Add {name}',
    ovMoveUp: 'Move up',
    ovMoveDown: 'Move down',
    ovAlwaysFirst: 'Always first',
    ovCardAttendance: 'Attendance',
    ovCardMoney: 'Money',
    ovCardAttention: 'Needs attention',
    ovCardUpcoming: 'Coming up',
    ovCardActivity: 'Recent activity',
    ovCardBudget: 'Your budget',
    ovCardStats: 'Team stats',
    ovCardQuick: 'Quick actions',
    ovCardWorkday: 'Workday',
    ovCardTeam: 'My team',
    ovGlance: "Here's your business at a glance.",
    ovTilePayments: 'Payments due',
    ovTileTasks: 'Open tasks',
    ovTileAdvances: 'Staff advances',
    ovNeedBlockedN: { one: '{n} blocked task', other: '{n} blocked tasks' },
    ovNeedApproveN: { one: '{n} payment to approve', other: '{n} payments to approve' },
    ovNeedTotal: '{amount} total',
    ovNeedOverdueN: { one: '{n} overdue task', other: '{n} overdue tasks' },
    ovNeedDue: '{title} · Due {time}',
    ovCardGlance: 'At a glance',
    ovCardNeeds: 'Attention summary',
    ovCardMoneyActions: 'Money actions',
    ovCardComingUp: 'This week',
    ovCdTasksN: { one: '{n} due task', other: '{n} due tasks' },
    ovCdThisWeek: 'This week',
    ovCdApprovalsN: { one: '{n} to approve', other: '{n} to approve' },
    ovCdWaiting: 'Waiting for you',
    ovAddBill: 'Vendor bill',
    ovCreateInvoice: 'Create bill',
    overviewNoOwes: 'No amount owed',
    overviewNoPaid: 'Nothing paid yet',
    overviewNoAdvances: 'No advances',
    qaAddTask: 'Add task',
    tkAll: 'All',
    tkLater: 'Later',
    tkScheduled: 'Scheduled',
    tkSites: { one: '{n} site', other: '{n} sites' },
    tkMore: '+{n}',
    tkNone: 'Nothing here',
    tkMenu: 'Task options',
    tkViewAll: 'View all',

    qaAddEmployee: 'Add employee',
    tasksCount: { one: '{n} task', other: '{n} tasks' },
    attHalfDay: 'Half day',
    attNotMarked: 'Not marked',
    employmentType: 'Employment type',
    empTypeFullTime: 'Full-time',
    empTypePartTime: 'Part-time',
    empTypeContractor: 'Contractor',
    empTypeNone: 'Not set',
    searchEmployees: 'Search employees...',
    filterEmployees: 'Show employees',
    peopleSortName: 'Sort by name (A–Z)',
    peopleShowAdmins: 'Show admins',
    empFilterAll: 'All',
    viewStatement: 'View statement',
    notEmployed: 'Not employed',
    markNotEmployed: 'Mark as not employed',
    markEmployed: 'Mark as employed',
    employmentHint: "They won't get any new business updates. Their past entries stay.",
    employmentDate: 'Last working day',
    employmentNote: 'Short note (optional)',
    employmentPool: 'Settle their float first',
    employmentIdTaken: 'This employee ID is already in use',
    employmentBlocked: 'This business is suspended',
    employmentDenied: 'You cannot change this person’s employment status',
    employmentFailed: 'Could not update employment. Try again.',
    employmentInvalidDate: 'Enter a valid date (YYYY-MM-DD)',
    employeeIdInUseBy: '{id} is now used by {name}',
    restoreWithoutId: 'Restore without an ID',
    pickNewId: 'Pick a new ID',
    newEmployeeId: 'New employee ID',
    employeeOptions: 'Employee options',
    noEmployeesMatch: 'No employee matches',
    qaAdvance: 'Give advance',
    hierTitle: 'Team hierarchy',
    viewAll: 'View all',
    needsOtherOwner: 'Another owner must approve this.',
    secondOwnerTitle: 'Second owner approves',
    secondOwnerHint:
      'Large claims, and claims an owner raised, need a different owner to approve them.',
    secondOwnerFrom: 'Large from',
    secondOwnerFromHint:
      'Claims at or above this amount need a second owner. Leave empty for owner-raised claims only.',
    voiceAdd: 'Speak an expense',
    voiceCurrency: "Say the amount in {currency}, the business's currency.",
    voiceNotYet:
      'Voice adds your own expenses here. Add advances, wages, allowances and attendance from the business screen.',
    voicePendingNone: 'Nothing is waiting for approval.',
    voicePendingReview: 'Waiting for your approval: {count} · {amount}',
    voicePendingMine: 'Your entries waiting for approval: {count} · {amount}',
    voiceEntryCard: '{kind} {amount} to {name}, {when}',
    voiceAttendanceCard: '{name}: {status}, {when}',
    voiceWhenToday: 'today',
    voiceWhenYesterday: 'yesterday',
    voiceAskAmount: 'How much? Say it again with the amount.',
    voiceAskWho: 'Who is it for? Say it again with the name.',
    voiceAskUnknown: "I couldn't find {name} in your team. Say it again with the name as saved.",
    voiceAskWhich: 'Which one: {names}? Say it again with the full name.',
    voiceOwnerOnly: 'Only an owner records wages. Add an advance or bata instead.',
    voiceConfirm: 'Confirm',
    voiceSaved: 'Saved.',
    voiceSpendAll: 'Total spent: {amount} · {period}',
    voiceSpendAllCat: 'Total spent on {category}: {amount} · {period}',
    voiceSpendMine: 'You spent {amount} · {period}',
    voiceSpendMineCat: 'You spent {amount} on {category} · {period}',
    voiceSpendNone: 'No spending found · {period}',
    voiceSpendTop: '{name} spent the most: {amount} · {period}',
    dailyRateHint: 'Use this for daily allowance calculations',
    mileageRateHint: 'Use this for travel reimbursements',
    policiesHint: 'Guidelines for your team',
    totalPending: 'Total pending',
    recentTransactions: 'Recent transactions',
    viewPending: 'View pending payments',
    expandNamed: 'Expand {name}',
    collapseNamed: 'Collapse {name}',
    expandAll: 'Expand all',
    collapseAll: 'Collapse all',
    paymentsNoneBody: 'Record wages or money given to get started.',
    addSiteBody: 'Add sites or locations to organise budgets by place or department.',
    budgetsNone: 'No budgets yet',
    budgetsNoneBody: 'Create budgets for your sites and managers to track spending.',
    phoneOptional: 'Phone number (optional)',
    emailOptional: 'Email (optional)',
    fullNameRequired: 'Full name *',
    emailHelper: 'Share an invite link by email',
    roleEmployee: 'Employee',
    fromContacts: 'From phone contacts',
    fromContactsBody: 'Find and add from your contacts',
    recentTitle: 'Recent activity',
    recentNone: 'Nothing yet',
    yourBudget: 'Your budget',
    givenOut: 'Given out',
    budgetLeft: 'Left',
    budgetAdjusted: 'Returned or adjusted {amount}',
    askTitle: 'Ask owner for budget',
    budgetRequests: 'Budget requests',
    paymentsNone: 'No payments yet',
    yourManager: 'Your manager: {name}',
    yourOwners: 'Your business owner',
    wagesThisMonth: 'Wages paid this month',
    spentLabel: 'Spent',
    advancesLabel: 'Advances',
    termAdvanceBody:
      'Advance: money given to an employee before it is spent or earned. It is taken back from wages or cleared by their expenses.',
    termBataBody: 'Bata: a fixed daily allowance paid on top of wages, for food or travel.',
    termPendingBody:
      'Pending: what is waiting on you, such as approvals, unpaid bills, blocked tasks and unmarked attendance.',
    employeeCount: { one: '{n} employee', other: '{n} employees' },
    managerCount: { one: '{n} manager', other: '{n} managers' },
    ownerCount: { one: '{n} owner', other: '{n} owners' },
    createCompanyNew: 'Create new',
    newTitle: 'New business',
    yourNameOptional: 'Your name (optional)',
    yourNameHint: 'Your team sees this name.',
    createCompany: 'Create business',
    nameLabel: 'Business name',
    editBusiness: 'Edit business',
    businessDescription: 'Business description',
    businessDescriptionPlaceholder: 'What does this business do?',
    namePlaceholder: 'e.g. Bright Star Traders',
    companySettings: 'Business settings',
    bizActions: 'Business actions',
    bizMuteSub: 'Turn off notifications from this business',
    bizArchive: 'Archive business',
    bizArchiveQuestion: 'Archive this business?',
    bizArchiveBody:
      'It will be removed from your list, but nothing is deleted. Its people, payments and records are kept, and it can be unarchived later.',
    bizLeave: 'Leave business',
    bizLeaveHint: 'You step out, the business carries on',
    bizLeaveQuestion: 'Leave this business?',
    bizLeaveBody: 'Your past entries stay in the business history.',
    bizDelete: 'Delete business',
    bizDeleteQuestion: 'Delete this business?',
    gaveMoney: 'Gave money',
    theySpent: 'They spent',
    iSpent: 'I spent',
    paidWagesVerb: 'Paid wages',
    hasOfYours: '{name} has {amount} of yours',
    youOweName: 'You owe {name} {amount}',
    youHaveOfCompany: 'You have {amount} of business money',
    shareWhatsApp: 'Send on WhatsApp',
    threadEmpty: 'Tap + to add the first one',
    moreOptions: 'More',
    wageFormula: '{gross} - advance {cut} = {net}',
    canPayPeople: 'Make manager',
    canPayPeopleHint:
      'A manager records payments and leads a team. Other employees can then report to them.',
    employeeDetails: 'Employee Details',
    permissions: 'Permissions',
    setDailyRate: 'Set daily rate',
    kAllocation: 'Cash given to manager',
    kPoolReturn: 'Cash taken back',
    kPoolAdjustment: 'Correction',
    noSite: 'No site',
    cashLeft: 'Cash left',
    cashWithManagers: 'Cash with managers',
    giveCash: 'Give cash',
    takeBack: 'Take back',
    correctCash: 'Correct',
    reasonRequired: 'Reason (required)',
    poolReasonHint: 'Write why. It is kept in the history.',
    payWages: 'Pay wages',
    wagesSheetTitle: 'Pay wages',
    periodThisWeek: 'This week',
    periodLastWeek: 'Last week',
    giveAdvance: 'Give advance',
    wageRateTitle: 'Daily wage rate',
    willSend: 'Will send when online',
    sendingNow: 'Sending…',
    balanceOwesCompany: '{name} owes the business {amount}',
    balanceCompanyOwes: 'Business owes {name} {amount}',
    wagesAdvanceCut: 'Advance cut {amount}',
    wagesAdvanceLeft: 'Advance left {amount}',
    wagesBataIn: 'Daily allowance {amount} included',
    wagesDays: 'Days',
    wagesFixedAmount: 'Fixed amount',
    wagesDone: 'Wages recorded',
    wagesNoTeam: 'Add people first.',
    correctThis: 'Correct this',
    correctionNote: 'Correction for wages paid on {date}',
    wagesHistory: 'Pay history',
    tilesHint: 'Advances: money given to you. Spent: what you paid for work and daily allowance.',
    advanceLeft: 'Advance left to recover: {amount}',
    frozenNote:
      'This is already paid, so it cannot be removed. To fix it, add a new entry for the difference.',
    companiesEmpty:
      'You are not in a business yet. Create one for your team, or join one with the code or QR your manager gave you.',
    wagesPaidTag: 'Paid',
    wagesSetPay: 'Set pay',
    wagesTeam: 'Team',
    wagesWorkingDays: 'Working days',
    wagesTotal: 'Total wages',
    wagesAll: 'All',
    wagesPresent: 'Present',
    wagesLeave: 'Leave',
    wagesAbsent: 'Absent',
    wagesNotMarked: 'Not marked',
    wagesDailyTag: 'Daily',
    wagesFixedTag: 'Fixed',
    wagesRateTimesDays: { one: '{rate} × {n} day', other: '{rate} × {n} days' },
    wagesHours: 'Hours',
    wagesPerPiece: 'Per piece',
    wagesMonthly: 'Monthly',
    wagesQuantity: 'Quantity',
    wagesUnit: 'Unit (bricks, sq ft)',
    wagesRateField: 'Rate',
    wagesHoursTimes: '{rate} × {n} h',
    wagesPiecesTimes: '{rate} × {n} {unit}',
    wagesOtPlus: ' + {ot} h OT',
    wagesOtHours: 'Overtime hours',
    wagesOtRate: 'Overtime rate',
    wagesRecovery: 'Advance to take back (up to {max})',
    wagesAddDeduction: 'Add deduction',
    wagesDeductionFor: 'What for',
    wagesDeductionAmount: 'Amount',
    wagesRound: 'Round off (+ or −)',
    wagesPayNow: 'Pay now (blank = all)',
    wagesDueIn: 'Include wages due {amount}',
    wagesDueTag: '{amount} due',
    wagesPayDue: 'Pay {amount} due',
    wagesLeftTag: 'Left {date}',
    wagesSavePay: 'Save as their pay',
    wagesLineInvalid: 'Check this line: advance, deduction or round-off is too high',
    attendanceHoursTitle: 'Hours / Overtime',
    attendanceHoursWorked: 'Hours worked',
    attendanceOtWorked: 'Overtime hours',
    attendanceHoursTag: '{h} h',
    attendanceOtTag: '+{ot} h OT',
    wagesSelected: '{n} selected',
    wagesConfirmTitle: { one: 'Pay {n} person {amount}?', other: 'Pay {n} people {amount}?' },
    wagesConfirmHidden: {
      one: '{n} person hidden by the filter is not included.',
      other: '{n} people hidden by the filter are not included.',
    },
    wagesProgress: 'Paying {n} of {total}…',
    wagesPartial: '{paid} paid. {left} still unpaid: {names}. Tap Pay to send the rest.',
    wagesTotalPayout: 'Total payout',
    wagesPayDate: 'Date paid',
    wagesPayAction: 'Pay wages',
    wagesAddMember: 'Add member',
    wagesGross: 'Wages {amount}',
    sites: 'Sites',
    addSite: 'Add a site',
    suspendedBanner:
      'This business is suspended by Waves Business. It is read-only for now. Contact hello@openwaves.ai.',
    reportCompany: 'Report this business',
    reportTitle: 'Report this business',
    reportBody:
      'Tell us what is wrong. Waves Business reviews every report. The business is not told who reported it.',
    reportFraud: 'Fraud',
    reportIllegal: 'Illegal activity',
    reportHarassment: 'Harassment',
    reportWages: 'Unpaid wages',
    reportOther: 'Something else',
    reportPlaceholder: 'What happened? (short)',
    reportSend: 'Send report',
    reportSent: 'Thanks. Waves Business will look into it.',
    reportLimit: 'You have sent several reports today. Try again tomorrow.',
    reportFailed: 'Could not send the report. Check your connection and try again.',
    suspendedReadOnly:
      'This business is suspended. You can view and export, but not add or change anything.',
    siteName: 'Site name',
    siteBudget: 'Budget (optional)',
    siteSpent: '{spent} of {budget}',
    siteSpentOnly: '{spent} spent',
    siteLeft: '{amount} left',
    siteOver: '{amount} over',
    reportsTo: 'Reports to',
    owners: 'Owners',
    manager: 'Manager',
    historyMoves: 'The new manager sees all past entries. The old manager no longer does.',
    moveTeamFirst: 'Move their team first',
    kReimbursement: 'Reimbursement',
    kCashReturned: 'Cash returned',
    companyPayer: 'Business',
    companyPaidDirect: 'Business (paid directly)',
    companyPaidPoolHint: 'Paid from your cash pool',
    companySpentMonth: 'Business spent this month',
    catOther: 'Other',
    amountToPay: 'Amount to pay',
    expensesPending: { one: '{n} expense pending', other: '{n} expenses pending' },
    pendingForPayment: 'Pending for payment',
    selectAllBtn: 'Select all',
    receiptOne: '1 receipt',
    readyToSettle: 'Ready to settle',
    readyBody: 'Pay them your usual way, then mark as paid.',
    sendWhatsApp: 'Send on WhatsApp',
    markPaid: 'Mark as paid',
    tileHistory: 'View all expenses',
    tileSummary: 'Employee summary',
    detailPrivacyTitle: 'Employees see only their own entries.',
    detailPrivacyBody: 'They can add expenses and see their payment status.',
    kindGive: 'Give money',
    kindSubGive: 'Advance / Reimburse',
    kindSubSpent: 'Record expense',
    kindSubAllowance: 'Daily allowance',
    paidBy: 'Paid by',
    selectPerson: 'Select person',
    notesLabel: 'Notes (optional)',
    notePh: 'Add a note...',
    addReceipt: 'Add receipt or photo (optional)',
    todayDate: 'Today, {date}',
    tagAll: 'All tags',
    tagViewAll: 'View all',
    tagNew: 'New tag',
    tagNamePh: 'Tag name',
    tagAdd: 'Add',
    tagsTitle: 'Expense tags',
    tagsShared: 'Shared with everyone in the business',
    tagRename: 'Rename',
    tagHide: 'Hide',
    tagShow: 'Show',
    tagAddedBy: 'added by {name}',
    tagsSearch: 'Search tags',
    industryTitle: 'What kind of work?',
    industryConstruction: 'Construction',
    industryTransport: 'Transport & logistics',
    industryFieldSales: 'Field sales',
    packAdd: { one: 'Add {n} tag', other: 'Add {n} tags' },
    savedAnother: 'Saved',
    addAnother: 'Add another',
    doneBtn: 'Done',
    moreOpen: 'More',
    qtyPh: 'Quantity (optional)',
    tagSave: 'Save',
    formEmployee: 'Employee',
    formAmount: 'Amount',
    formDays: 'Days',
    formRate: 'Daily rate',
    formTotal: 'Total',
    formDate: 'Date',
    formNote: 'Note (optional)',
    formCategory: 'Category',
    payTo: 'Paid to employee',
    returnFrom: 'Returned by employee',
    wagesTyped: 'Amount',
    wagesDaysRate: 'Days x rate',
    wagesWeekly: 'Weekly wage',
    save: 'Save entry',
    needRate: 'Enter days and a daily rate',
    needAmount: 'Enter an amount',
    removeEntry: 'Remove entry',
    removeTitle: 'Remove this entry?',
    removeBody: 'It stays in the history but no longer counts.',
    dailyRate: 'Daily allowance rate',
    rateNotSet: 'Not set',
    rateTitle: 'Daily wage',
    rateInvalid: 'Enter an amount above zero.',
    couldNotSave: 'Could not save. Try again.',
    privacyEmployee: 'Only you, the owner and your manager can see these entries.',
    privacyAdmin: 'Employees see only their own entries.',
    daysAt: { one: '{n} day x {rate}', other: '{n} days x {rate}' },
    kMileage: 'Mileage',
    formDistance: 'Distance (km)',
    formRatePerKm: 'Rate per km',
    formFrom: 'From (optional)',
    formTo: 'To (optional)',
    mileageAt: '{km} km at {rate}/km',
    needDistance: 'Enter the distance in km',
    formDistanceMi: 'Distance (miles)',
    formRatePerMile: 'Rate per mile',
    mileageAtMi: '{km} mi at {rate}/mi',
    needDistanceMi: 'Enter the distance in miles',
    needMileageRateMi: 'Set a rate per mile',
    mileageRateMi: 'Mileage rate per mile',
    distanceUnit: 'Distance unit',
    timeZone: 'Time zone',
    timeZoneHint: 'Days, leave and reminders follow it',
    timeZoneAsk: 'Use {zone}?',
    timeZoneAskBody:
      'This phone is in {zone}. Days, leave and reminders of the business will follow it.',
    timeZoneUse: 'Use it',
    distanceUnitKm: 'Kilometres',
    distanceUnitMi: 'Miles',
    unitKm: 'km',
    unitMi: 'mi',
    distanceUnitHint: 'Applies to new entries; old ones keep their unit',
    needMileageRate: 'Set a rate per km',
    mileageRate: 'Mileage rate per km',
    gstSection: 'GST and vendor (optional)',
    vendor: 'Vendor',
    gstin: 'GSTIN',
    gstinBad: 'Enter a valid 15-character GSTIN',
    invoiceNo: 'Invoice number',
    gstRate: 'GST rate',
    gstAmount: 'GST included',
    gstBefore: 'Before GST',
    gstTooBig: "GST can't be more than the amount",
    gstTotal: 'GST total',
    policiesTitle: 'Policy hints',
    policyReceipt: 'Receipt above {amount}',
    policyLimit: '{what} over {amount} a {period}',
    policyWarn: 'Warn',
    policyBlock: 'Block',
    policyAddReceipt: 'Receipt rule',
    policyAddLimit: 'Limit rule',
    policyHintReceipt: 'Over {limit}: add a receipt photo',
    policyHintLimit: 'Makes {actual} for the {period}; limit is {limit}',
    policyBlocked: 'Over the limit of {limit}. Lower the amount.',
    policyFlagged: 'Over policy',
    billDue: 'Bill due',
    noBillYet: 'No bill yet',
    perDay: 'day',
    perMonth: 'month',
    capitalTitle: 'Working capital',
    capitalLeft: '{left} left of {total}',
    capitalSet: 'Set working capital',
    capitalAdd: 'Add money',
    capitalTakeOut: 'Take out',
    capitalHint: 'The money the business has in hand. Spending reduces it.',
    capAdd: 'Spending cap',
    capAddHint: 'Warns when business spending passes an amount',
    capRule: 'Business spending over {amount} {period}',
    capDay: 'Day',
    cap3Days: '3 days',
    capWeek: 'Week',
    capMonth: 'Month',
    capYear: 'Year',
    capEveryN: 'Every N days',
    capDaysLabel: 'Number of days',
    capPerDay: 'a day',
    capPerDays: { one: 'every {n} day', other: 'every {n} days' },
    capPerWeek: 'a week',
    capPerMonth: 'a month',
    capPerYear: 'a year',
    capUseToday: 'today',
    capUseWeek: 'this week',
    capUseMonth: 'this month',
    capUseYear: 'this year',
    capUseDays: { one: 'in the last {n} day', other: 'in the last {n} days' },
    capUsage: '{used} of {limit} {period}',
    capOver: 'Over cap',
    capHintFlag: 'Business spending makes {actual} {period}; cap is {limit}',
    select: 'Select',
    selectAllDue: 'All due',
    payCount: '{count} selected',
    payCredits: 'Less advances and earlier payments {amount}',
    payTotal: 'Record payment of {amount}',
    payExternal: 'Payment already made outside Waves Business',
    reimbursedOn: 'Reimbursed on {date}',
    payAlready: {
      one: '1 entry was already paid by {name}',
      other: '{n} entries were already paid by {name}',
    },
    payNeedMore: 'Selected claims are less than advances already paid',
    dupHint: 'Looks like an entry you already added',
    payTitle: 'Pay what is due',
    policyEditorHint: 'Warn or block when an entry goes over',
    policyNone: 'No rules yet',
    policyRemove: 'Remove rule',
    policyRemoveBody: 'This rule stops applying to new entries straight away.',
    policyLimitLabel: 'Limit',
    editEntry: 'Entry',
    awaiting: 'Awaiting approval',
    approve: 'Approve',
    reject: 'Reject',
    rejectTitle: 'Reject this entry',
    rejectHint: 'Tell {name} why. They will see this note.',
    statusApproved: 'Approved',
    reviewNote: 'Note from admin',
    approvalsTitle: 'Require approval',
    approvalsHint:
      'New entries wait for an admin to approve them. Only approved entries count towards what is owed.',
    photos: 'Photos',
    takePhoto: 'Take photo',
    choosePhoto: 'Choose photo',
    removePhoto: 'Remove photo',
    removePhotoTitle: 'Remove this photo?',
    photoFailed: 'Could not add the photo. The entry is saved.',
    photoPrivacy: 'Only the employee, their manager and the owner can see these photos.',
    introPrivacy: 'Only you, the owner and your manager can see your entries and photos.',
    logoRow: 'Business logo',
    logoUpload: 'Upload',
    logoLink: 'Paste a logo link',
    logoLinkPlaceholder: 'https://example.com/logo.png',
    logoUse: 'Use this link',
    logoRemove: 'Remove logo',
    logoSaved: 'Logo updated',
    changeLogo: 'Change business logo',
    logoLater: 'Could not add the logo. Add it from business settings.',
    logoLocked: 'Only an admin can change the logo.',
    logoTwoStep: 'Verify with two-step on this phone to change the logo.',
    logoTwoStepVerify: 'Verify now',
    logoSyncing: 'Your business is still syncing. Try the logo again in a moment.',
    logoErrEmpty: 'Paste a link first.',
    logoErrInvalid: 'That does not look like a link.',
    logoErrNotHttps: 'The link must start with https://',
    logoErrBlocked: 'That link cannot be used.',
    logoErrTimeout: 'That link took too long to load.',
    logoErrNetwork: 'Could not reach that link.',
    logoErrHttp: 'That link did not open.',
    logoErrNotImage: "That link isn't an image.",
    logoErrSvg: 'SVG logos are not supported. Use a PNG, JPG or WebP link.',
    logoErrTooLarge: 'Too large. Use an image under 2 MB.',
    logoErrRedirects: 'That link redirects too many times.',
    logoErrDecode: 'Could not read that image.',
    currencyRow: 'Currency',
    pendingApprovals: 'Waiting for approval',
    colType: 'Type',
    colReview: 'Review note',
    notCounted: 'Not counted until approved',
    exportAction: 'Export',
  },
  companyTickets: {
    title: 'Complaints',
    tOpen: 'Open · {n}',
    tEscalated: 'Escalated · {n}',
    tResolved: 'Resolved · {n}',
    newComplaint: 'New complaint',
    editComplaint: 'Edit complaint',
    emptyTitle: 'No complaints yet',
    emptyBody:
      'Log a customer complaint and give it to someone. If it is not solved in time it moves up to their manager, then the owner.',
    emptyTab: 'Nothing here',
    seeAll: 'All',
    clientLabel: 'Client',
    noClient: 'No client',
    pickClient: 'Choose client',
    searchClients: 'Search clients',
    titlePh: 'What is the complaint?',
    detailsPh: 'Details (optional)',
    priority: 'Priority',
    pLow: 'Low',
    pNormal: 'Normal',
    pHigh: 'High',
    pUrgent: 'Urgent',
    assignedTo: 'Assigned to',
    assignTo: 'Assign to',
    you: 'You',
    someone: 'Someone',
    owner: 'the owner',
    save: 'Save',
    log: 'Log complaint',
    dueIn: 'Due in {t}',
    overdue: 'Overdue {t}',
    escalatedTo: 'Escalated to {name}',
    escalated: 'Escalated',
    unitM: '{n}m',
    unitH: '{n}h',
    unitD: '{n}d',
    call: 'Call',
    whatsapp: 'WhatsApp',
    reassign: 'Reassign',
    actStart: 'Start',
    actResolve: 'Resolve',
    actReopen: 'Reopen',
    actClose: 'Close',
    resolveTitle: 'How was it solved?',
    resolvePh: 'Short note for the record',
    solved: 'Solved: {note}',
    stOpen: 'Open',
    stInProgress: 'In progress',
    stResolved: 'Resolved',
    stClosed: 'Closed',
    timeline: 'Timeline',
    tileOverdue: 'Overdue by',
    tileDue: 'Due in',
    tileDays: { one: '{n} day', other: '{n} days' },
    tabComments: 'Comments ({n})',
    emptyList: 'Nothing here yet',
    tabDetails: 'Details',
    dueOn: 'Due',
    createdOn: 'Logged',
    evCreated: 'Logged · assigned to {name}',
    evAssigned: 'Assigned to {name}',
    evStarted: 'Started',
    evReopened: 'Reopened',
    evEscalated: 'Escalated to {name}',
    evBy: 'by {name}',
    commentPh: 'Add a comment',
    send: 'Send',
    edit: 'Edit',
    remove: 'Delete',
    removeConfirm: 'Delete this complaint?',
    more: 'More',
    notFound: 'This complaint is not available.',
    hubOverdue: '{n} overdue',
    hubOpen: '{n} open',
    hubNone: 'All on time',
  },
  companyClients: {
    title: 'Clients',
    search: 'Search clients',
    statActive: 'Active',
    statFollowUp: 'Follow-up',
    statInactive: 'Inactive',
    newInquiry: 'New inquiry',
    quickActions: 'Quick actions',
    createQuote: 'Create estimate',
    open: 'Open',
    sortName: 'Name',
    tAll: 'All ({n})',
    tInquiries: 'Inquiries ({n})',
    tQuotes: 'Quotes ({n})',
    tInvoices: 'Bills ({n})',
    sortBy: 'Sort: {by}',
    sortUpdated: 'Last updated',
    sortAmount: 'Amount',
    filterTitle: 'Filter',
    fStatus: 'Status',
    fDate: 'Date',
    rAll: 'All time',
    rMonth: 'This month',
    rQuarter: 'Last 3 months',
    stUnpaid: 'Unpaid',
    stPartPaid: 'Part paid',
    stPaid: 'Paid',
    fClear: 'Clear',
    addClient: 'Add client',
    createInvoice: 'Create bill',
    docInquiry: 'Inquiry',
    docQuote: 'Quote',
    docInvoice: 'Bill',
    today: 'Today',
    daysAgo: '{n}d ago',
    emptyTitle: 'No clients yet?',
    emptyBody: 'Add a client or create an inquiry to get started.',
    noMatches: 'No matches',
    editClient: 'Edit client',
    more: 'More options',
    empty: 'No clients yet. Add the first inquiry.',
    emptyFilter: 'Nothing here yet.',
    stInquiry: 'Inquiry',
    stQuoted: 'Quoted',
    stClient: 'Client',
    stLost: 'Lost',
    srcWalkIn: 'Walk-in',
    srcCall: 'Phone call',
    srcWhatsapp: 'WhatsApp',
    srcReferral: 'Referral',
    srcOther: 'Other',
    namePh: 'Name',
    phonePh: 'Phone',
    needPh: 'What do they need?',
    cameFrom: 'Came from',
    followUp: 'Follow up',
    fuToday: 'Today',
    fuTomorrow: 'Tomorrow',
    fuThreeDays: 'In 3 days',
    fuPick: 'Pick',
    fuNone: 'None',
    whoFollows: 'Who follows up',
    expectedValue: 'Expected value',
    addressPh: 'Address',
    newInquirySub: 'Capture a new customer inquiry',
    customerDetails: 'Customer details',
    inquiryDetails: 'Inquiry details',
    needLabel: 'What do they need?',
    saveAnother: 'Save & Add Another',
    existingCustomer: 'Existing customer',
    viewHistory: 'View history',
    useCustomer: 'Use this customer',
    notThisCustomer: 'Not this customer',
    lastActivity: 'Last: {item}',
    historyCounts: '{inq} inquiries · {est} estimates · {bill} bills · {comp} complaints',
    emailPh: 'Email (optional)',
    companyPh: 'Company (optional)',
    category: 'Category',
    selectCategory: 'Select category',
    catPlumbing: 'Plumbing',
    catElectrical: 'Electrical',
    catCivil: 'Civil',
    catInteriors: 'Interiors',
    catMaintenance: 'Maintenance',
    catOther: 'Other',
    priority: 'Priority',
    prNormal: 'Normal',
    prUrgent: 'Urgent',
    prHigh: 'High',
    notesOpt: 'Notes (optional)',
    notesPh: 'Any additional information, notes or context...',
    saveInquiry: 'Save inquiry',
    save: 'Save',
    followTitle: 'Follow up with {name}',
    saveFailed: 'Could not save. Try again.',
    markLost: 'Mark lost',
    reopen: 'Reopen',
    lostWhy: 'Why was it lost?',
    lostConfirmTitle: 'Mark {name} as lost?',
    savedToast: 'Client saved',
    lostConfirmBody:
      'The follow-up is closed and the client moves to Lost. You can reopen them later.',
    lostPrice: 'Too costly',
    lostOther: 'Chose someone else',
    lostSilent: 'No response',
    lostSkip: 'Other reason',
    tabActivity: 'Activity',
    tabBills: 'Estimates & bills',
    tabDocs: 'Documents',
    btnMoney: 'Money received',
    btnInquiry: 'Add inquiry',
    scheduleFollowUp: 'Schedule follow-up',
    noFollowUpHint: 'Keep the client engaged with a follow-up.',
    call: 'Call',
    whatsapp: 'WhatsApp',
    overdueSince: 'Follow-up overdue · {when}',
    dueAt: 'Follow-up · {when}',
    done: 'Done',
    noFollowUp: 'No follow-up planned',
    notePh: 'Write a note',
    noteSave: 'Save note',
    evCreated: 'Inquiry added',
    evNote: 'Note',
    fuOverdueDays: '{n}d overdue',
    fuSubToday: 'Follow up today',
    fuSubOverdue: 'Overdue {n}d',
    fuSubOn: 'Follow up {when}',
    howWent: 'How did it go?',
    outSpoke: 'Spoke',
    outNoAnswer: 'No answer',
    outNotInterested: 'Not interested',
    noteSpoke: 'Follow-up: Spoke',
    noteNoAnswer: 'Follow-up: No answer',
    noteNotInterested: 'Follow-up: Not interested',
    fuNotifTitle: 'Follow-up due today',
    inqTitle: 'Inquiries',
    inqNew: 'New Inquiry',
    statInquiries: 'Inquiries',
    statWon: 'Won',
    statRejected: 'Rejected',
    statPayments: 'Payments',
    assignedN: 'Assigned ({n})',
    assignTitle: 'Who handles this client?',
    assignHint: 'The first person stays the main follow-up.',
    assignSave: 'Save',
    inqStOpen: 'Open',
    inqStQuoted: 'Quoted',
    inqStRejected: 'Rejected',
    inqStWon: 'Won',
    inqFormNew: 'New inquiry',
    inqFormEdit: 'Edit inquiry',
    inqFieldTitle: 'What do they need?',
    inqFieldDetails: 'Details (optional)',
    inqFieldValue: 'Expected value',
    inqFieldDate: 'Date',
    inqSave: 'Save',
    inqNone: 'No inquiries yet. Add the first one.',
    inqDetails: 'Details',
    inqAmount: 'Amount',
    inqDocs: 'Estimates and bills',
    inqNoDocs: 'Nothing quoted yet.',
    inqCreateEstimate: 'Create estimate',
    inqReject: 'Mark rejected',
    inqRejectWhy: 'Why was it rejected?',
    inqReopen: 'Reopen',
    inqEdit: 'Edit',
    inqRemove: 'Remove inquiry',
    inqRemoveConfirm: 'Remove this inquiry?',
    inqRejectedFor: 'Rejected: {reason}',
    inqNotFound: 'This inquiry is not available.',
    evFollowUp: 'Follow-up',
    evFollowUpDone: 'Follow-up done',
    evReceipt: 'Money received',
    billsEmpty: 'No estimates or bills yet.',
    docsEmpty: 'Bill PDFs will appear here.',
    remove: 'Remove client',
    removeConfirm: 'Remove this client?',
    whenNext: 'When next?',
    nextTomorrow: 'Tomorrow',
    nextWeek: 'Next week',
    nextNone: 'No more follow-up',
    fuTitle: 'Follow-ups',
    gOverdue: 'Overdue',
    gToday: 'Today',
    gWeek: 'This week',
    gLater: 'Later',
    mine: 'Mine',
    everyone: 'All',
    fuSubtitle: 'Keep track of client follow-ups',
    fuUpcoming: 'Upcoming',
    fuEmptyTitle: 'No follow-ups due',
    fuEmptyBody: 'Add a follow-up from a client inquiry, meeting or conversation to stay on track.',
    fuAdd: 'Add Follow-up',
    fuFromClient: 'Add from client',
    fuFromClientSub: 'Create a follow-up for an existing client',
    fuFromInquiry: 'Add from inquiry',
    fuFromInquirySub: 'Convert an inquiry into a follow-up',
    hubMoneyIn: 'Money in',
    hubMoneyOut: 'Money out',
    hubTeam: 'Team',
    hubBooks: 'Books & business',
    hubToReceive: '{amount} to receive',
    hubOpen: '{n} open',
    hubToPay: '{amount} to pay',
    hubToApprove: '{n} to approve',
    hubNothing: 'Nothing due',
    hubFiles: 'PDF & Excel',
    hubDue: '{n} due',
    hubInSub: 'Track what you receive',
    hubOutSub: 'Manage expenses and payments',
    hubTeamSub: 'People, work and attendance',
    hubBooksSub: 'Records, reports and setup',
  },
  companyImport: {
    title: 'Import',
    menuRow: 'Import',
    menuRowSub: 'Employees, clients and vendors from a file, contacts or Google Sheets',
    whatTitle: 'What do you want to import?',
    employees: 'Employees',
    employeesSub: 'Name, phone, ID, joining date',
    clients: 'Clients & enquiries',
    clientsSub: 'Name, phone, requirement, status',
    vendors: 'Vendors',
    vendorsSub: 'Name, phone, category, opening balance',
    sourceTitle: 'Where is it?',
    srcFile: 'Excel or CSV file',
    srcFileSub: '.xlsx, .xls or .csv',
    srcContacts: 'Phone contacts',
    srcContactsSub: 'Pick people from your address book',
    srcSheet: 'Google Sheet link',
    srcSheetSub: 'Shared as Anyone with the link can view',
    template: 'Download template',
    templateFailed: 'Could not share the template.',
    sheetPlaceholder: 'Paste the share link',
    sheetGo: 'Read sheet',
    sheetBad: 'That is not a Google Sheets link.',
    sheetPrivate:
      'Waves Business cannot open this sheet. Share it as Anyone with the link can view, then try again.',
    sheetTooBig: 'That sheet is too large (5 MB at most).',
    sheetNetwork: 'Could not reach Google Sheets. Check your connection.',
    fileTooLarge: 'That file is too large (5 MB at most).',
    fileTooMany: 'Too many rows (2,000 at most).',
    fileEmpty: 'That file has nothing in it.',
    fileEncoding: 'Save the file as CSV UTF-8 and try again.',
    fileUnreadable: 'Could not read that file. Try saving it as CSV.',
    noRows: 'No rows found below the header.',
    columnsTitle: 'Match the columns',
    columnsHint: 'The first row is read as headers. Change a match if it is wrong.',
    none: 'Not in my file',
    fName: 'Name',
    fPhone: 'Phone',
    fEmployeeId: 'Employee ID',
    fDepartment: 'Department',
    fManager: 'Manager',
    fJoinedOn: 'Joining date',
    fDailyRate: 'Daily rate',
    fNeed: 'Requirement',
    fSource: 'Source',
    fAddress: 'Address',
    fExpectedValue: 'Expected value',
    fStage: 'Status',
    fCategory: 'Category',
    fOpeningBalance: 'Opening balance (to pay)',
    previewTitle: 'Check before importing',
    cNew: '{n} new',
    cDup: { one: '{n} duplicate, skipped', other: '{n} duplicates, skipped' },
    cErr: { one: '{n} with errors, skipped', other: '{n} with errors, skipped' },
    importN: 'Import {n}',
    next: 'Continue',
    progress: 'Adding {done} of {total}',
    resultTitle: 'Import finished',
    resultLine: '{added} added, {dups} skipped as duplicates, {errors} errors',
    downloadErrors: 'Download error rows',
    done: 'Done',
    pName: 'Name is missing',
    pPhone: 'Phone number is not valid',
    pDate: 'Date is not valid',
    pAmount: 'Amount is not valid',
    pNegative: 'Amount cannot be negative',
    pDupFile: 'Repeated in this file',
    pDupExisting: 'Already in your list',
    pFailed: 'Could not add this one. Try again.',
    warnLine: {
      one: '{n} row was added without some details.',
      other: '{n} rows were added without some details.',
    },
    noAccess: 'Only owners and managers can import.',
    errCsvRow: 'Row',
    errCsvProblem: 'Problem',
  },
  companyVendors: {
    subtitle: 'Bills · Payments · Receipts',
    receipts: 'Receipts',
    pendingN: '{n} Pending',
    periodMonth: 'This month',
    periodLast: 'Last month',
    periodYear: 'This year',
    periodAll: 'All time',
    allVendors: 'All vendors',
    pageSubtitle: 'Manage your vendors and payments',
    totalOutstanding: 'Total outstanding',
    toPayCount: { one: '{n} vendor to pay', other: '{n} vendors to pay' },
    viewPayments: 'View payments',
    allCategories: 'All categories',
    categoryFilter: 'Filter by category',
    pendingReview: 'Pending review',
    photoPrivacy: 'Only people who can see this ledger line can see these photos.',
    historyEmpty: 'No entries yet',
    title: 'Vendors',
    addVendor: '+ Add vendor',
    name: 'Name',
    phone: 'Phone (optional)',
    category: 'Category (optional)',
    empty: 'No vendors yet',
    youOwe: 'You owe {amount}',
    hasAdvance: 'Has {amount} advance',
    settled: 'Settled',
    oweName: 'You owe {name} {amount}',
    advanceName: '{name} has {amount} advance',
    settledName: 'All settled with {name}',
    companyOwes: 'The business owes you {amount}',
    yourAdvance: 'You have {amount} advance with the business',
    allSettled: 'All settled',
    addBill: 'Add bill',
    recordPayment: 'Record payment',
    bill: 'Bill',
    advance: 'Advance',
    payment: 'Payment',
    amount: 'Amount',
    date: 'Date',
    note: 'Note (optional)',
    noteShown: 'Note',
    dateHint: 'YYYY-MM-DD',
    invalidDate: 'Enter a valid date',
    billHint: 'This bill counts once the business confirms it.',
    pending: 'Pending',
    confirmed: 'Confirmed',
    rejected: 'Rejected',
    received: 'Received',
    markReceived: 'Mark received',
    invoiceNo: 'Invoice number',
    site: 'Site',
    duplicateHint: 'A bill for {amount} on {date} is already recorded.',
    editBill: 'Edit bill',
    notReceived: 'Not received',
    notReceivedWhy: 'What happened to this payment?',
    notReceivedHint: 'Tell the business, for example "cash never came".',
    vendorSays: 'Vendor says',
    reply: 'Reply',
    replyWhy: 'Reply to the business',
    replyHint: 'One short reply. The business sees it with your declined bill.',
    yourReply: 'Your reply',
    remind: 'Remind',
    reminded: 'Reminded',
    remindLimit: 'Reminder limit reached for today. Try again tomorrow.',
    booksSettled: 'Nothing due in the books',
    disputedNote:
      'A payment you marked Not received still counts here until the business fixes it. They have been told.',
    remindDisputed:
      'A payment covering this bill is marked Not received. The business has been told, so there is no reminder to send.',
    send: 'Send',
    history: 'History',
    pendingBills: 'Bills awaiting confirmation',
    confirm: 'Confirm',
    reject: 'Reject',
    rejectWhy: 'Why reject this bill?',
    rejectWrongAmount: 'Wrong amount',
    rejectNotOurs: 'Not our order',
    rejectNote: 'Tell the vendor what is wrong',
    rejectNeedsReason: 'Pick a reason or type one. The vendor sees it.',
    removeLogin: 'Remove login',
    removeLoginBody:
      '{name} will lose access to this business. Their bills and payments stay in the business history. A new invite can bring them back.',
    rejectSkip: 'Skip',
    more: 'More options',
    invite: 'Invite vendor',
    rename: 'Rename',
    delete: 'Delete',
    deleteConfirm: 'Delete this vendor and their ledger?',
    removeEntry: 'Remove entry',
    removeConfirm: 'Remove this entry from the ledger?',
    withdraw: 'Withdraw',
    withdrawConfirm: 'Withdraw this pending bill?',
    notFound: 'Vendor unavailable',
    inviteFailed: 'Could not create an invite. Connect to the internet and try again.',
    save: 'Save',
    close: 'Close',
    addTitle: 'Add vendor',
    addSubtitle: 'Save a vendor to manage payments and bills',
    selectCategory: 'Select category',
    chooseCategory: 'Choose category (Optional)',
    scanQr: 'Scan QR',
    fromLink: 'From Link',
    wavesId: 'Waves ID',
    useLink: 'Use link',
    findId: 'Find',
    helpScan: 'Scan a payment QR or a QR shared by the vendor',
    helpLink: 'Paste a payment link or a phone number',
    helpId: 'Enter their email or phone to find them on Waves',
    linkPlaceholder: 'Paste link or phone number',
    idPlaceholder: 'Email or phone number',
    idHint: 'Enter a valid email or phone number',
    lookupFailed: "Couldn't read that. Fill in the details below.",
    allowCamera: 'Allow camera',
    or: 'OR',
    enterManually: 'Enter Manually',
    phoneOptional: 'Phone number (optional)',
    nameTaken:
      'A vendor with this name already exists. Check it is not the same one before adding.',
    categoryOptional: 'Category (optional)',
    editVendor: 'Edit vendor',
    vendorNameRequired: 'Vendor name *',
    categories: 'Categories',
    addOrSelectCategory: 'Add or select category',
    selectOrAddCategories: 'Select or add categories',
    addCategory: 'Add category',
    showMore: 'Show more',
    showLess: 'Show less',
    removeCategory: 'Remove {name}',
    cancel: 'Cancel',
    catMaterials: 'Materials',
    catCement: 'Cement',
    catElectrical: 'Electrical',
    catPlumbing: 'Plumbing',
    catPainting: 'Painting',
    catHardware: 'Hardware',
    catLabour: 'Labour',
    saveVendor: 'Save Vendor',
    catSupplier: 'Supplier',
    catContractor: 'Contractor',
    catLandlord: 'Landlord',
    catUtilities: 'Utilities',
    catTransport: 'Transport',
    catOther: 'Other',
    totalToPay: 'Total to pay',
    overdueCount: '{n} overdue',
    paidThisMonth: 'Paid this month',
    billsToReview: 'Bills to review',
    filterAll: 'All',
    filterToPay: 'To pay',
    filterToReview: 'To review',
    search: 'Search vendors',
    emptyList: 'No vendors yet.',
    noMatch: 'No vendors match.',
    statusOverdue: 'Overdue',
    statusToReview: 'To review',
    statusToPay: 'To pay',
    call: 'Call',
    whatsapp: 'WhatsApp',
    statement: 'Statement',
    vendorTitle: 'Vendor',
    activityTab: 'Activity',
    billsTab: 'Bills',
    lastPaymentLabel: 'Last payment',
    waitingSync: 'Waiting to sync',
    entryDetails: 'Entry details',
    documents: 'Documents',
    transactions: 'Transactions',
    outstanding: 'Outstanding',
    overdueLine: '{amount} overdue',
    lastPayment: 'Last payment {amount} · {date}',
    noPayments: 'No payments recorded yet.',
    noDocs: 'No documents yet.',
    dueOn: 'Due {date}',
    dueDate: 'Due date (optional)',
    dueBeforeDate: 'The due date cannot be before the bill date.',
    method: 'Method',
    mUpi: 'UPI',
    mBank: 'Bank transfer',
    mCash: 'Cash',
    mOther: 'Other',
    reference: 'Reference (optional)',
    proofPhoto: 'Proof photo (optional)',
    currentOutstanding: 'Current outstanding',
    advanceWithVendor: 'Advance with vendor',
    remainingAfter: 'Remaining after this: {amount}',
    keptAsAdvance: '{amount} will be kept as advance.',
    recorded: 'Recorded',
    paymentRecorded: 'Payment recorded',
    billConfirmedToast: 'Bill confirmed',
    billRejectedToast: 'Bill sent back with your reason',
    receipt: 'Receipt',
    receiptTitle: 'Payment receipt',
    receiptFooter: 'Payment recorded in Waves Business — not a bank confirmation or a tax invoice.',
    companyLabel: 'Business',
    vendorLabel: 'Vendor',
    balanceAfter: 'Balance after',
    statusLabel: 'Status',
    sharePdf: 'Share PDF',
    viewTransaction: 'View transaction',
    pdfFailed: 'Could not make the PDF.',
    statementTitle: 'Vendor statement',
    balance: 'Balance',
    receiptsHeading: 'Payment receipts',
    billPhotos: 'Bill photos',
    shareWhatsapp: 'Share on WhatsApp',
    amountLabel: 'Amount',
    dateLabel: 'Date',
    quickFull: 'Full {amount}',
    quickOverdue: 'Overdue {amount}',
    stillToPay: 'Still to pay after this: {amount}',
    paidBy: 'Paid by',
    partSaved:
      '{saved} is saved as a payment. {left} is not saved yet: it will be kept as an advance.',
    saveRest: 'Save the remaining {left}',
    recordsNote: "This records the payment in Waves Business. It doesn't send money.",
    waitingVendor: 'Recorded · waiting for vendor',
    openVendorLedger: "Open this vendor's transactions",
    downloadPdf: 'Download PDF',
    advanceKind: 'Advance',
    paidTo: 'paid to {name}',
    newOrder: 'New order',
    ordersTab: 'Orders',
    orderTitle: 'New material order',
    editOrder: 'Edit order',
    itemName: 'Item',
    itemQty: 'Qty',
    itemUnit: 'Unit',
    itemPrice: 'Price / unit',
    addItem: 'Add item',
    removeItem: 'Remove item',
    expectedDelivery: 'Expected delivery (optional)',
    orderTotalItems: { one: 'Total · {n} item', other: 'Total · {n} items' },
    orderNotBill: "An order doesn't add to what you owe. The vendor's bill does.",
    sendOrder: 'Send order',
    orderSent: 'Order sent',
    noOrders: 'No orders yet.',
    createOrder: 'Create order',
    ordSent: 'Sent',
    ordAccepted: 'Accepted',
    ordRejected: 'Rejected',
    ordDelivered: 'Delivered',
    ordCancelled: 'Cancelled',
    accept: 'Accept',
    markDelivered: 'Mark delivered',
    goodsReceived: 'Mark received',
    cancelOrder: 'Cancel order',
    cancelOrderConfirm: 'Cancel this order?',
    orderTimeline: 'Timeline',
    unitBags: 'Bags',
    unitPieces: 'Pieces',
    unitKg: 'kg',
    unitLitres: 'Litres',
    unitMetres: 'Metres',
    unitOther: 'Other',
    orderPdf: 'Purchase order PDF',
    purchaseOrder: 'Purchase order',
    expectedOn: 'Expected {date}',
    orderItems: 'Items',
    orderTotal: 'Total',
    itemsCount: { one: '{n} item', other: '{n} items' },
  },
  companySlot: {
    addRow: 'Add business',
    addRowHint: 'Your first business is free',
    title: 'Add another business',
    body: 'Your first business is free. Each extra business is {price}/month.',
    subscribe: 'Subscribe',
    restore: 'Restore',
    restored: 'Subscription restored.',
    noneFound: 'No active business subscription found.',
    unavailable:
      'Extra businesses cannot be bought in this version of the app. Update from the store and try again.',
    pending: 'Your purchase is waiting for approval. Add the business once it goes through.',
    buyFailed: 'Could not complete the purchase. You have not been charged.',
    setupSlow: 'Your subscription is still being confirmed. Try again in a minute.',
    lapsedBanner:
      "This business's subscription ended, so it is read-only. Nothing is deleted. Renew to edit again.",
    lapsedReadOnly:
      "This business's subscription ended. You can view and export, but not add or edit.",
    renew: 'Renew subscription',
  },
  companyStorage: {
    addMore: 'Add more storage',
    packLine: '{size} · {price}/month',
    packNote:
      'One pack per business; switch any time. If it ends, your photos stay and only new uploads stop.',
    packElsewhere:
      'This store account already pays for storage for another business. Cancel it there first, or buy from a different account.',
    bought: 'Thanks. Your space will update in a moment.',
    pending: 'Purchase pending. Storage updates once it completes.',
    buyFailed: 'Could not complete the purchase. Try again.',
    title: 'Storage',
    usedOfQuota: '{used} of {quota}',
    percentUsed: '{percent}% used',
    banner: 'Storage {percent}% full — add more',
    note: 'Photos on entries, bills and tasks count here. Nothing is ever deleted.',
    full: 'Business storage is full. The owner can add more in Settings.',
    loading: 'Could not load storage. Pull to retry.',
  },
  companyFiles: {
    title: 'Files',
    search: 'Search files…',
    all: 'All',
    documents: 'Documents',
    images: 'Images',
    sheets: 'Sheets',
    others: 'Others',
    links: 'Links',
    upload: 'Upload',
    addLink: 'Add link',
    newFolder: 'New folder',
    folderItems: { one: '{n} item', other: '{n} items' },
    empty: 'No files yet',
    emptyBody:
      'Upload documents, photos and sheets, or add a link, and choose who can see each one.',
    emptyFolder: 'This folder is empty',
    noMatches: 'Nothing matches',
    open: 'Open',
    rename: 'Rename',
    editLink: 'Edit link',
    whoSees: 'Who can see',
    openFailed: 'Could not open this file. Try again.',
    uploadFailed: 'Could not upload this file. Try again.',
    tooBig: 'This file is over 25 MB.',
    badType:
      'This kind of file cannot be uploaded. Use PDF, Word, Excel, PowerPoint, a photo, text or zip.',
    storageFull: 'Business storage is full. The owner can add more in Settings.',
    saveFailed: 'Could not save. Try again.',
    linkName: 'Name',
    linkUrl: 'Link (https://…)',
    linkUrlBad: 'Enter a web address starting with http or https.',
    folderName: 'Folder name',
    fileName: 'Name',
    visEveryone: 'Everyone',
    visManagers: 'Managers and owners',
    visOwners: 'Only owners',
    visEveryoneHint: 'All members of the business',
    visManagersHint: 'Hidden from employees',
    visOwnersHint: 'Hidden from managers and employees',
    deleteFolderTitle: 'Delete folder “{name}”?',
    deleteFolderBody: 'Everything inside it is deleted too.',
    deleteFileTitle: 'Delete “{name}”?',
    deleteFileBody: 'It is removed for everyone.',
    uploading: 'Uploading…',
    listView: 'List view',
    gridView: 'Grid view',
    more: 'More',
  },
  companyDetails: {
    title: 'Business details',
    vendorDetails: 'Vendor details',
    myDetails: 'My details',
    accountName: 'Account name',
    accountNumber: 'Account number',
    ifsc: 'IFSC',
    upi: 'UPI ID',
    address: 'Address',
    phone: 'Phone',
    email: 'Email',
    gstin: 'GSTIN',
    pan: 'PAN',
    note: 'Note',
    copied: 'Copied',
    shareAsText: 'Share as text',
    edit: 'Edit',
    addDetails: 'Add details',
    empty: 'No details added yet',
    reveal: 'Show full value',
    hide: 'Hide value',
    updatedAgo: 'Updated {when}{name}',
    bankChanged: 'Bank details changed on {date} — confirm by phone before paying',
    noted: 'Noted',
    save: 'Save',
    invalidField: 'Enter a valid {field}',
    saveFailed: 'Could not save details',
    bank: 'Bank',
    contact: 'Contact',
    subtitle: 'Manage your business information and settings.',
    active: 'Active',
    companyInfo: 'Business information',
    legalName: 'Legal name',
    peopleAccess: 'People & access',
    teamMembers: 'Team members',
    businessSetup: 'Business setup',
    billing: 'Billing & payments',
    billingSub: 'Payments, bills and statements',
    preferences: 'Preferences',
    preferencesSub: 'Notifications, currency and more',
  },
  household: {
    adminOnly: 'Only an admin can change this.',
  },
  groupRecurring: {
    title: 'Repeating',
  },
  voiceScreen: {
    headline: 'Just say it naturally',
    subline: 'I’ll understand and organize it for you.',
    statusReady: 'Tap and speak',
    statusStarting: 'Getting the mic ready…',
    statusListening: "Stop talking and it's added",
    statusProcessing: 'Understanding your expense…',
    statusNoSpeech: 'Couldn’t hear that',
    statusNoAmount: 'Heard you, but no amount',
    statusPermission: 'Microphone access needed',
    statusError: 'Something went wrong',
    statusExpenseReady: 'Expense ready',
    statusCheck: 'Check one detail',
    statusSaving: 'Adding…',
    statusSaved: 'Added',
    micStart: 'Start listening',
    micStop: 'Stop listening',
    micRetry: 'Try again',
    micBusy: 'Working on it',
    hearing: 'Hearing',
    youSaid: 'You said',
    editHeard: 'Edit text',
    retry: 'Try again',
    openSettings: 'Open settings',
    permissionBody: 'Allow microphone access to speak an expense, or type it instead.',
    addAnother: 'Add another',
    done: 'Done',
  },
  voice: {
    slideToCancel: 'Slide to cancel',
    title: 'Tell Waves Business',
    noAmount: 'Didn’t catch an amount',
    anExpense: 'an expense',
    unavailable: 'Speech isn’t available on this phone.',
    searchPeopleShort: 'Search people…',
  },
  notifications: {
    title: 'Notifications',
    importantTitle: 'Only the important stuff',
    pushSub: 'Get notified on this device for the things that matter.',
    emailSub: 'Receive important updates in your inbox.',
    neverSpam:
      'Waves Business never emails you about routine expense activity. Only the six things you would actually want in your inbox, each unsubscribable on its own.',
    onThisPhone: 'Notifications on this phone',
    offOnPhone: 'Notifications are off on this phone',
    permissionOn:
      'This device is registered. Everything below still lands in your inbox whether or not a push gets through.',
    permissionOff:
      'Your phone is blocking them. Turn them back on in system settings for Waves Business — the inbox still has everything either way.',
    permissionUnset:
      'Waves Business will only ask once, and only for the things you switch on below.',
    granted: 'On',
    denied: 'Off',
    undetermined: 'Not set',
    asking: 'Asking…',
    turnOn: 'Turn on notifications',
    pushSection: 'Push',
    involvesMe: 'Only what involves me',
    involvesMeBody: 'Push when you owe, are owed, or are mentioned — not for every entry.',
    companyUpdates: 'Business updates',
    companyUpdatesBody:
      'Leave, expenses, payments, tasks, calendar and complaints in your business.',
    emailSection: 'By email',
    emailAll: 'Email me at all',
    emailAllBody:
      'Settlements, reminders and the weekly summary. Security alerts about a new sign-in arrive whatever this says.',
    rowOn: 'On',
    rowOff: 'Off',
    rowOffInPhone: 'Off in phone settings',
    failDenied: 'Not enabled — you can turn it on in your phone settings later.',
    failUnsupported:
      'This device cannot receive push notifications. Everything still lands in Activity.',
    failNotSignedIn: 'Sign in first, so we know which phone is yours.',
    failNotConfigured:
      'Push is not set up in this build of Waves Business. Nothing you did — everything still lands in Activity.',
    failSaveFailed: 'Could not save this phone. Check your connection and try again.',
    footnote:
      'Everything here is also in your inbox, which is the record of what the app has told you whether or not a notification arrived.',
  },
  phonePrompt: {
    title: 'Add your phone number',
    body: 'Your team and clients can find you by your number. It is only used to find you and to sign in, and it is never shown to anyone.',
    discoveryHint: 'So your team can find you',
    add: 'Add phone number',
    later: 'Later',
    sendCode: 'Send code',
    codeSent: 'Enter the six-digit code we texted to {phone}',
    didntReceive: 'Didn’t receive the code?',
    retry: 'Retry',
    retryIn: 'Retry ({time})',
    confirm: 'Confirm',
    changeNumber: 'Change number',
    done: 'You are all set. Your team can now find you by your number.',
    doneAction: 'Done',
  },
  storeUpdate: {
    available: 'A new version is available',
    downloading: 'Downloading…',
    ready: 'Downloaded. Restart to finish.',
    downloadingAction: 'Downloading',
    restart: 'Restart',
    notNow: 'Not now',
  },
  contact: {
    unlink: 'Unlink',
    unlinkPhoneTitle: 'Unlink this number?',
    unlinkPhoneBody:
      "You won't be able to sign in with it, and people won't find you by it. You can add a new number 7 days after unlinking.",
    unlinkEmailTitle: 'Unlink this email?',
    unlinkEmailBody:
      "You won't be able to sign in with it. You can add a new email 7 days after unlinking.",
    unlinkFrom: 'You can unlink this from {date}',
    relinkFrom: 'You can add a new one from {date}',
    onlyWayIn: 'Your only way to sign in, so it stays linked',
    addAnother: 'Add a way to sign in',
    title: 'Your account',
    securityTitle: 'Sign in & security',
    securitySub: 'Manage how you sign in to your account.',
    linkedAccounts: 'Linked accounts',
    guestBody:
      'Everything you have entered is already saved and yours. Adding an email or phone number is only so you can get back to it from another phone.',
    email: 'Email',
    phone: 'Phone',
    emailAddress: 'Email address',
    phoneNumber: 'Phone number',
    emailPlaceholder: 'you@example.com',
    codeEmailed: 'Enter the six-digit code we emailed you',
    codeTexted: 'Enter the six-digit code we texted you',
    verificationCode: 'Verification code',
    confirm: 'Confirm',
    sendCodeEmail: 'Send me a code',
    sendCodePhone: 'Text me a code',
    phoneErrors: {
      invalidNumber: 'That phone number does not look right. Check the country code and digits.',
      tooMany: 'Too many attempts. Please wait a while before asking for another code.',
      unavailable: "Text codes aren't available right now. Please try again later or use email.",
      network: 'No connection. Check your internet and try again.',
      invalidCode: 'That code is not right. Check it and try again.',
      expired: 'That code has expired. Ask for a new one.',
    },
    useDifferent: 'Use a different one',
    added: 'Added. You can sign in with it on another phone now.',
    signInMethodsBody: 'Link an account and you can sign in with it next time, on any phone.',
    link: 'Link',
    linkProvider: 'Link {provider}',
    linked: 'Linked',
    footnote:
      'We never ask for this to let you in, and never share it with anyone in your businesses unless you choose to. People see the name you choose.',
    gateTitle: 'Keep your account to carry on',
    gateGroupBody:
      "You're in a group as a guest. Add an email, phone or provider to start or join more — everything you've entered stays with you.",
    gateExpiredBody:
      'Your guest trial has ended, so the app is read-only for now. Add a way to sign in to keep adding — your groups and expenses are all still here.',
    gateJoinBody:
      'Add an email or phone to create your account. Then we take you back to the invite and add you to the group. Everything you have so far stays with you.',
  },
  entry: {
    phonePlaceholder: 'Phone number',
    phoneNote: 'We’ll only use your number for verification and account security.',
    verifyPhoneTitle: 'Verify your phone',
    verifyPhoneBody:
      'We send a one-time code to this number to sign you in. No password to remember.',
    resendCode: 'Resend code',
    checkInboxBodyNoEmail:
      'We sent you a confirmation link. Open it to finish setting up your account, then come back.',
    emailCodeTitle: 'Enter the code',
    emailCodeBody: 'Enter the 6-digit code we sent to {email}.',
    resendIn: 'Resend available in {seconds}s',
    resendLimit: 'That is the most codes we can send. Check your spam, or try again later.',
    changeEmail: 'Wrong email? Change it',
    agreeTerms: 'By continuing you agree to our {terms} and {privacy}.',
    termsWord: 'Terms',
    privacyWord: 'Privacy Policy',
    notifyTitle: 'Turn on notifications',
    notifyBody: "We'll tell you when a bill is paid, a claim needs you or a task is late. No spam.",
    notifyJoinBody:
      'Get told when something in {group} needs you: a claim to approve, a payment or a task.',
    notifyNotNow: 'Not now',
    clear: 'Clear',
  },
  tour: {
    introTitle: 'Welcome to Waves Business',
    introBody: 'A quick look at where things live — your balances, and the two ways to add.',
    balanceTitle: 'Your balances, up top',
    balanceBody: 'Swipe the deck to see what you owe and what you are owed, per currency.',
    groupTitle: 'Start a group',
    groupBody: 'Make a group for a trip, a flat, or a night out — then split from there.',
    expenseTitle: 'Add an expense',
    expenseBody: 'Type a spend by hand, or use the mic in the bar to just say it.',
    doneTitle: 'You are all set',
    doneBody: 'That is the tour. You can replay it any time from the menu.',
  },
  firstSteps: {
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
    hide: 'Hide this list',
    addPersonBody: 'They do not need the app. Send them a link later if they want to use it.',
    dailyWage: 'Daily wage (optional)',
    rateNotSaved: '{name} was added, but the daily wage was not saved. Set it on their page.',
  },
  signIn: {
    doorAttendance: 'Mark attendance and pay daily wages',
    doorWages: 'Know what you owe each vendor',
    doorBills: 'Send estimates and bills, and see who has paid',
    doorBody: 'Attendance, wages, vendors and bills in one place.',
    orContinueWithCap: 'Or continue with',
    doorTitle: 'Run your team\nand your business',
    haveAccountPrompt: 'Have an account?',
    welcomeBack: 'Welcome back',
    guestAddWay: 'Add a way to sign in, so this account is still yours on your next phone.',
    phoneNumber: 'Phone number',
    sendCode: 'Send code',
    codeSentTo: 'Code sent to {value}',
    enterCodeTitle: 'Enter the code',
    verify: 'Verify',
    differentNumber: 'Use a different number',
    identifier: 'Email or phone number',
    password: 'Password',
    addToAccount: 'Add this to my account',
    createAccount: 'Create account',
    signInAction: 'Sign in',
    continueGoogle: 'Continue with Google',
    continueApple: 'Continue with Apple',
    continueEmail: 'Continue with email',
    continuePhone: 'Continue with phone',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    continueGuest: 'Continue as guest',
    guestFootnote:
      'Everything you have already added stays exactly where it is. This only adds a way to sign back in.',
    passwordShort: 'At least 8 characters',
    emailAddress: 'Email address',
    emailMeACode: 'Email me a code',
    textMeACode: 'Text me a code',
    orContinueWith: 'or continue with',
    loginSubline: 'Pick up where you left off.',
    signupSubline: 'Set up your business in a few minutes.',
    providerGoogle: 'Google',
    providerApple: 'Apple',
    providerPhone: 'Phone',
    providerEmail: 'Email',
    emailCodeSentTo: 'We emailed a code to {value}',
    resendCode: 'Resend code',
    resendIn: 'Resend in {s}s',
    usePasswordInstead: 'Use a password instead',
    enterEmailFirst: 'Enter your email first',
    enterEmailOrPhoneFirst: 'Enter your email or phone number first',
    couldNotSignIn: 'Could not sign in. Please try again.',
    phoneServerErrors: {
      tooMany: 'That is too many sign-in attempts today. Try again tomorrow.',
      alreadyUsed: 'That code has already been used. Ask for a new one.',
      notVerified: 'We could not verify that sign-in. Ask for a new code.',
      unavailable: 'Could not sign you in just now. Try again in a moment.',
      misconfigured: 'Phone sign-in is not switched on right now. Try email instead.',
      phoneTaken: 'That number is already on another Waves account.',
    },
    accountTakenTitle: 'This {provider} account already has a Waves account',
    accountTakenBody:
      'Switch to it and the businesses you joined as a guest are joined again, as you.',
    accountTakenNote: 'Anything you added as a guest stays with the guest account.',
    switchAccount: 'Switch account',
    stayGuest: 'Stay as guest',
    restartToMirror: 'Close and open Waves Business once to mirror the layout.',
    restartToUnmirror: 'Close and open Waves Business once to turn the layout back.',
  },
  spaces: {
    switchTitle: 'Switch business',
    switchedTo: 'Switched to {name}',
    createTitle: 'Create a new business',
    owner: 'Owner',
    manager: 'Manager',
    vendor: 'Vendor',
    pillLabel: 'Switch business',
    makeDefault: 'Make default for voice',
    removeDefault: 'Remove default',
    moveTo: 'Move to…',
    moveTitle: 'Move to another space',
    moveBody: 'Pick where this belongs. Amount, date, note and bill come along.',
    moveEmpty: 'There is no other space to move to.',
    movedTo: 'Moved to {name}',
    moveRetry: 'Could not move it yet. Nothing changed. Try again.',
    addedByVoice: {
      one: '{n} added by voice — tap to check or change it',
      other: '{n} added by voice — tap any one to check or change it',
    },
  },
  dashHero: {
    hideBalance: 'Hide balance',
    showBalance: 'Show balance',
  },
  deleteForm: {
    heroTitle: 'This cannot be undone',
    staysPill: 'Remains in your businesses',
    subscriptionTitle: 'Your subscription keeps renewing',
    subscriptionBody:
      'Deleting your account does not cancel it. Cancel it in your app store first, or the store keeps charging you.',
    goesPill: 'Permanently deleted',
    cannotRecover: 'Your data will be permanently deleted and cannot be recovered.',
    statGroups: 'Businesses you are in',
    balancesLoading: 'Checking your businesses...',
    balancesError: 'Could not check your businesses. You can still delete your account.',
  },
  exportForm: {
    freeBadge: 'Exports are free.',
    jsonSub: '(most detail)',
    csvSub: '(spreadsheet)',
    pdfSub: '(print friendly)',
    everythingSub: 'Every business you are in',
    oneGroup: 'One business',
    oneGroupSub: 'Only the one you select',
    includedTitle: 'What’s included?',
    includedBody:
      'JSON has your profile and, for each business, the entries, people, vendor accounts, leave and calendar you can see. CSV and PDF have the entries and vendor accounts only. Not in any of them yet: attendance, clients, estimates and client bills, orders, tasks, photos and files.',
    exportAction: 'Export data',
    pickGroup: 'Which business?',
  },
  receiving: {
    title: 'Receiving payments',
    subtitle: 'Choose how people can pay you',
    howSub: 'Add your payment details so clients can pay you easily.',
    change: 'Change',
    settlesWith: 'Settles with {rails}',
    other: 'Other',
  },
  activityScreen: {
    group: {
      memberAdded: 'Added {name}',
    },
  },
  captureForm: {
    searchCurrency: 'Search currency or country',
    recentlyUsed: 'Recently used',
    allCurrencies: 'All currencies',
    noCurrencyMatch: 'No currency matches',
  },
  homeDash: {
    totalOwed: 'Total you are owed',
    totalOwe: 'Total you owe',
    totalSettled: 'You are all settled up',
    downloadingGroups: 'Downloading your groups · {loaded} of {total}',
    youLent: 'You lent',
    youOwe: 'You owe',
    acrossGroups: { one: 'Across {n} group', other: 'Across {n} groups' },
  },
  groupMarks: {
    beach: 'Beach',
    mountain: 'Mountains',
    tent: 'Camping',
    plane: 'Flight',
    car: 'Road trip',
    boat: 'Boat',
    home: 'Home',
    building: 'Apartment',
    bed: 'Stay',
    key: 'Rent',
    receipt: 'Bills',
    coins: 'Savings',
    plate: 'Meals',
    pizza: 'Pizza',
    bowl: 'Takeaway',
    coffee: 'Coffee',
    cake: 'Birthday',
    drinks: 'Drinks',
    party: 'Party',
    gift: 'Gift',
    heart: 'Heart',
    ball: 'Sport',
    star: 'Favourite',
    people: 'Friends',
    bag: 'Shopping',
    gamepad: 'Game',
    more: 'Other',
  },
  /** The icon-and-colour sheet behind a group's mark (`components/CoverEmojiPicker.tsx`). */
  groupIconPicker: {
    categories: {
      travel: 'Travel',
      home: 'Home',
      food: 'Food & drink',
      events: 'Events',
      friends: 'Friends & family',
      work: 'Work',
      sport: 'Sport & fun',
      money: 'Money',
      other: 'Other',
    },
    searchPlaceholder: 'Search icons',
    noMatches: 'No icon matches that',
    quick: {
      food: 'Food',
      travel: 'Travel',
      home: 'Home',
      friends: 'Friends',
      shopping: 'Shopping',
      event: 'Event',
      car: 'Car',
      wallet: 'Wallet',
      game: 'Game',
      other: 'Other',
    },
    colours: {
      lilac: 'Lilac',
      pink: 'Pink',
      peach: 'Peach',
      coral: 'Coral',
      butter: 'Butter',
      mint: 'Mint',
      sage: 'Sage',
      sky: 'Sky',
      indigo: 'Indigo',
      teal: 'Teal',
      berry: 'Berry',
      slate: 'Slate',
      iris: 'Indigo',
      blue: 'Blue',
      aqua: 'Aqua',
      green: 'Green',
      yellow: 'Yellow',
      orange: 'Orange',
    },
  },
  captures: {
    currencyPickerTitle: 'Choose currency',
  },
  location: {
    openSettings: 'Open Settings',
    pickerTitle: 'Choose location',
    pickerHint: 'Tap the map to move the pin',
    useCurrentLocation: 'Use my current location',
    usePlace: 'Use this place',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
  },
  storage: {
    usedLabel: 'Storage used',
    row: 'Storage usage',
    title: 'Storage usage',
    usedOfCap: '{used} of {cap}',
    percentUsed: '{percent}% used',
    freeBody: 'Free accounts can store up to {cap} of photos and receipts.',
    paidBody: 'Your plan stores up to {cap} of photos and receipts.',
    full: 'You’ve reached your storage limit.',
  },
  group: {
    notFound: 'Business not found',
    notFoundBody: 'It may have been archived, or you are no longer a member.',
    notFoundRetry: 'Try again',
    notFoundHome: 'Go to Home',
    notFoundHelpTitle: 'Need help?',
    notFoundHelp: 'Check the invite link or ask the owner to share a new link.',
    loading: 'Loading…',
    more: 'More',
    photoUpdated: 'Photo updated',
    groupName: 'Group name',
    descriptionOptional: 'Description (optional)',
    groupDescription: 'Group description',
    descriptionPlaceholder: 'What is this group for?',
    changeCover: 'Group cover',
    chooseIcon: 'Choose an icon',
    usePhotoHint: 'A picture from this phone',
    removePhoto: 'Remove photo',
    removePhotoHint: 'Go back to the icon',
    muteNotifications: 'Mute notifications',
    muteNotificationsBody:
      "Stop pushes about this business. You'll still see everything in the app, and no one else is told.",
    createdOn: 'Created {date}',
    editGroup: 'Edit group',
    editGroupHint: 'Changes save automatically',
    exitActions: 'Archive, leave or delete',
    exitActionsHint: 'Hide it, step out, or remove it',
    archiveHintShort: 'Hide from your list, can be unarchived',
    deleteHintShort: 'Permanently delete for everyone',
    coverSubtitle: 'Choose how your group looks',
    coverTabIcon: 'Icon & colour',
    coverTabPhoto: 'Photo',
    chooseIconStep: '1. Choose an icon',
    chooseColourStep: '2. Choose a colour',
    seeAll: 'See all',
    leftToast: 'You left {name}',
    leaveLastOwner:
      'You are the only owner. Make someone else an owner first, so your team is not left without one.',
    leaveUnsent:
      'This business has changes that have not synced yet. Connect to the internet, let them sync, then leave.',
    leaveLastBody:
      'You are the only member. If you leave, nobody is left in this business and its history can no longer be opened.',
    leave: 'Leave',
    unarchivedToast: '{name} restored',
    archivedToast: '{name} archived',
    archive: 'Archive',
    deleteBody: 'It goes for everyone in it, immediately, and this cannot be undone.',
    delete: 'Delete',
    deleteUnsettledIntro: 'This group is not settled. Right now:',
    deleteMoreDebts: { one: 'and {n} more', other: 'and {n} more' },
    deleteUnsettledWarning:
      'Deleting it wipes that record for everyone in the group, not just for you. Nobody will be able to look up who owed what.',
    deleteAdminOnly: 'Only an owner can delete this business.',
    archivedTitle: 'Archived businesses',
    archivedEmpty: 'No archived businesses yet',
    archivedEmptyBody:
      'When you archive a business, it will appear here. You can unarchive it anytime.',
    archivedSubtitle:
      "Businesses you've archived are hidden from your main list. Nothing is deleted.",
    unarchive: 'Unarchive',
    unarchiveHint: 'Put it back on your list',
    archivedOn: 'Archived {date}',
  },
  people: {
    phoneNeedsCountryCode: 'Add the country code to that number, like {code}.',
    yetToJoin: { one: '{n} yet to join', other: '{n} yet to join' },
    sendInviteLink: 'Send an invite link',
    memberNotFound: 'Member not found',
    memberNotFoundBody: 'They may have left the business.',
    memberNotSaved: 'Not saved yet',
    memberNotSavedBody:
      'Waves Business is still saving this person. Their options appear once they’re saved.',
    memberRefused: 'Couldn’t be added',
    memberRefusedRetry: 'Try again',
    memberRefusedRemove: 'Remove',
    memberRefusedRemoveTitle: 'Remove {name}?',
    memberRefusedRemoveBody: 'They were never added to the business, so nothing else changes.',
    currentRole: 'Current role: {role}',
    companyMakeOwner: 'Make owner',
    companyMakeOwnerTitle: 'Make {name} an owner?',
    companyMakeOwnerBody:
      'Owners can pay staff, change roles and settings, and delete the company.',
    companyMakeManager: 'Make manager',
    companyMakeManagerTitle: 'Make {name} a manager?',
    companyMakeManagerBody:
      'Managers can mark attendance, assign tasks and pay the people on their team.',
    companyMakeEmployee: 'Make employee',
    companyMakeEmployeeTitle: 'Make {name} an employee?',
    companyMakeEmployeeBody: 'They will see only their own work and pay.',
    roleRefusedLastOwner: 'A company needs at least one owner. Make someone else an owner first.',
    roleRefusedVendor:
      'A vendor cannot be given a role. Remove the vendor and invite them as staff instead.',
    roleRefusedGuest: 'This person has not joined yet, so they cannot be given a role.',
    removeFromGroup: 'Remove from business',
    removeFromGroupHint: 'They lose access. Their expenses stay in the history.',
    removedToast: '{name} removed',
    removeConfirmTitle: 'Remove {name}?',
    removeConfirmBodyCompany:
      '{name} will lose access to this business. Their entries and balance stay in the business history. A new invite can bring them back.',
    you: 'you',
    memberName: 'Member name',
    manageTitle: 'Manage',
    upiInvalid: 'That does not look like a UPI ID.',
    ghostNote: 'This person holds real balances. When they join, they can claim this history.',
    upiForGroup: 'UPI ID for this group',
    upiForGroupNote:
      'Overrides your account UPI ID here only — useful when one group settles to a different account.',
    payForGroup: 'Payment details for this group',
    payForGroupNote:
      'Overrides your account details here only — useful when one group settles to a different account.',
    inviteTitle: 'Invite people',
    inviteTrust: 'Anyone with this link can join {group}, so share it with people you trust.',
    inviteMembersHere: { one: '{n} person already here', other: '{n} people already here' },
    shareMore: 'More',
    cardScanTitle: 'Scan this QR code',
    cardOr: 'or',
    cardJoinLink: 'Join using this link',
    cardCopy: 'Copy',
    cardNoApp: 'No app needed',
    cardJoinFast: 'Join in seconds',
    companyInviteSubtitle: 'Invite your team to the business',
    companyScanToJoin: 'Scan this QR code to join the business',
    companyShareMessage:
      'Join {group} on Waves Business to track expenses, leave and work together. Tap to join: {link}',
    companyCardScanSubtitle: 'to join the business on Waves Business',
    companyCardStart: 'Run your team on Waves Business',
    inviteMembersPill: { one: '{n} member', other: '{n} members' },
    shareVia: 'Share via',
    whatsapp: 'WhatsApp',
    copyLink: 'Copy link',
    createLink: 'Create an invite link',
    newLink: 'Create a new link',
    newLinkConfirm:
      'Create a new link? The old link stops working. Use it to invite back someone you removed.',
    companyRemovedHint:
      'Someone left this business. The old link stops working for them: tap Create a new link to invite them back.',
    emailSubject: 'Join {group} on Waves Business',
  },
  person: {
    findTitle: 'Find someone',
    findRateLimited: 'That is enough searching for today. Try again tomorrow.',
    discoveryRow: 'How people find you',
    discoveryRowHint: 'Being searched for, and what your team can see',
    discoveryTitle: 'How people find you',
    discoveryIntro:
      'Somebody who already has your number or your address can look you up on Waves. Nobody can browse for you, and no search is ever by name.',
    discoveryPhone: 'Find me by my phone number',
    discoveryPhoneHint:
      'Only an exact match. Turning this off does not remove you from businesses you are already in.',
    discoveryEmail: 'Find me by my email address',
    discoveryEmailHint: 'Only an exact match, and only the address on this account.',
    visibilityTitle: 'On your profile',
    visibilityGroups: 'People in my businesses',
    visibilityGroupsHint: 'They can see your phone and email on your profile.',
    visibilityNobody: 'Nobody',
    visibilityNobodyHint: 'Your phone and email stay hidden, even from people you work with.',
    discoveryFootnote:
      'Somebody who found you by typing your number will see that number — they already had it. None of this ever changes who owes what.',
  },
  expense: {
    leftOutAfterSync: 'Someone who left the group was left out of the split on a bill you saved.',
    moreDetails: 'More details',
  },
  misc: {
    joinedToast: 'You joined {name}',
    couldNotAddGeneric: 'Could not add everyone. Please try again.',
    tryAgainMoment: 'Please try again in a moment.',
    couldNotJoin: 'Could not open this invite. Please try again.',
    rateFetchFailed: 'Could not fetch the rate',
    scanToJoin: 'Scan to join',
    scanHint: "Point at the business's invite QR code",
    scanDenied: 'Camera access is off. Turn it on in Settings to scan.',
    scanInvalid: 'That is not a Waves Business invite code.',
    scanRebuild: 'Update the app to scan invite codes.',
    scanAskTitle: 'Scan invite [QR code]',
    scanAskSubtitle: 'Join a business by scanning the QR code from your manager.',
    scanAskAllow: 'Allow camera',
    scanAskOr: 'or',
    scanAskFeatureSecureTitle: 'Secure',
    scanAskFeatureSecureBody: 'Invite codes only',
    scanAskFeatureFastTitle: 'Fast',
    scanAskFeatureFastBody: 'Join instantly',
    scanAskFeatureNoDataTitle: 'No data shared',
    scanAskFeatureNoDataBody: 'Stays on this phone',
    scanDeniedTitle: 'The camera is switched off',
    scanCameraFailedTitle: 'The camera would not start',
    scanCameraFailed:
      'Another app may be using it. Close this and try again, or paste the invite link instead.',
    scanModelTitle: 'Getting the scanner ready',
    scanModelBody: 'This takes a moment the first time. You can paste the invite link instead.',
    scanModelFailed:
      'The scanner could not get ready. Check your connection and try again, or paste the invite link.',
    scanModelRetry: 'Try again',
    scanFound: 'Invite code found',
    scanViewfinder: 'Camera viewfinder. Point it at an invite QR code — it reads by itself.',
    scanTorchOn: 'Turn the light on',
    scanTorchOff: 'Turn the light off',
    scanPasteLink: 'Paste a link instead',
    scanFromPhotos: 'Upload QR from photos',
    scanPhotoNoQr: 'Could not find a QR code in that photo.',
    joinWithCode: 'Join with a code or QR',
    scanPasteTitle: 'Paste an invite link',
    scanPasteBody: 'If the link came through a chat on this phone, paste it here.',
    scanPastePlaceholder: 'Paste the invite link',
    scanPasteAction: 'Open invite',
    scanPasteInvalid:
      'That is not a Waves Business invite link. Paste the whole link, including the code at the end.',
    scanAnother: 'Scan another code',
    linkMissingCode: 'This link is missing its invite code',
    claimDeclinedTitle: 'This place was not confirmed',
    claimDeclinedBody:
      'The business did not confirm that place. Ask them to send the invite link again, then open it to join as yourself.',
    linkNoLongerWorks: 'This link no longer works',
    linkNoLongerWorksBody:
      'It may have expired, been switched off, already been used, or be for the personal Waves app. Ask whoever sent it for a new one.',
    linkNetworkTitle: 'Could not open this link',
    linkNetworkBody: 'Check your connection and try again.',
    goToWaves: 'Go to Waves Business',
    joinFreeBadge: 'Free to join',
    isOneOfTheseYou: 'Are you one of these?',
    couldNotAddSome: 'Could not add everyone. {reason}',
    unnamed: 'Unnamed',
    joinCompanyLine: 'Your team on Waves Business',
    joinCompany: 'Join this business',
    joinOpenCompany: 'Open business',
    joinCompanyAddTitle: 'Add entries',
    joinCompanyAddBody: 'Expenses, leave and work',
    joinCompanyPrivateTitle: 'Private',
    joinCompanyPrivateBody: 'Only the owner and your manager see yours',
    joinCompanyTeamTitle: 'One team',
    joinCompanyTeamBody: 'Everyone on the same page',
    joinSignUp: 'Sign up to join',
    joinLogIn: 'Log in',
    joinAccountWhy:
      'Create a free account to join {group} so your expenses stay yours on every device.',
    joinGuestUpgrade: 'Create an account to join',
    joinGuestWhy:
      'You are using Waves Business as a guest. Create a free account to join {group}. Everything you have so far comes with you.',
    joinAccountRequired:
      'You need an account to join this business. Sign up or log in, then open the link again.',
    joinNotEmployed:
      'You are not marked as working here. Ask the owner to mark you as working again.',
    joinRemovedCompany: 'You were removed from this business. Ask an admin for a new invite.',
    joinLeftCompany: 'You left this business. Ask an admin for a new invite link.',
    joinVendorForMember:
      "You're already in this business with this account, so it can't also be the vendor's login. Ask the owner to send the vendor link to the vendor's own account.",
    joinVendorAddTitle: 'Send bills',
    joinVendorAddBody: 'Bills and payments with the business',
    joinVendorTeamTitle: 'One ledger',
    joinVendorTeamBody: 'You and the business see the same balance',
    removedFromGroup: 'You are no longer in {group}.',
    fromYourContacts: 'From your contacts',
    someone: 'Someone',
    offlineWithCount: {
      one: 'Offline — {n} change saved on this phone',
      other: 'Offline — {n} changes saved on this phone',
    },
    cantReachServer: {
      one: "Can't reach the server — {n} change saved here, waiting to send",
      other: "Can't reach the server — {n} changes saved here, waiting to send",
    },
    cantReachServerIdle: "Can't reach the server — everything here is saved",
    connectionProblem: 'Check your connection and try again.',
    tooManyTries: 'Too many attempts. Wait a minute and try again.',
    tooManyTriesWait: 'Too many attempts. Try again in {s} seconds.',
    syncingCount: { one: 'Sending {n} change…', other: 'Sending {n} changes…' },
    offlineSaved: 'Offline — everything here is saved on this phone',
    notARate: 'That does not look like a rate',
    askingRate: 'Asking…',
    micPermission: 'Waves Business needs permission to use the microphone.',
    micBlocked: 'Microphone access is off for Waves Business. You can turn it on in Settings.',
    permission: {
      continue: 'Continue',
      notNow: 'Not now',
      openSettings: 'Open settings',
      blocked: 'Turn it on in Settings.',
      kinds: {
        mic: {
          title: 'Use your microphone',
          body: 'Waves Business listens only while you speak, to turn what you say into an entry or a task.',
        },
        contacts: {
          title: 'Pick from your contacts',
          body: 'Waves Business shows your contacts so you can pick a staff member or client. Only the person you pick is sent.',
        },
        notifications: {
          title: 'Stay in the loop',
          body: 'Get reminders and updates about your business.',
        },
        location: {
          title: 'Add a place to your claim',
          body: 'Your location helps you find the place on the map for an expense claim. It is used only when you ask for it.',
        },
        camera: {
          title: 'Use your camera',
          body: 'Take a photo of a receipt, a bill, your work or yourself, or scan an invite code.',
        },
        photos: {
          title: 'Use your photos',
          body: 'Pick a picture from your library for a receipt, a bill, your work or your profile.',
        },
      },
    },
    dictationFailed: 'Dictation could not start. Type the note instead.',
    dictationErrors: {
      notAllowed:
        'Waves Business needs permission to use the microphone. You can turn it on in Settings.',
      noSpeech: 'Did not catch anything. Tap the mic and speak again.',
      audioBusy: 'The microphone is busy. Close anything else that is recording and try again.',
      network: 'Speech recognition needs a connection on this phone. Type the note instead.',
      languageNotSupported: 'This phone cannot recognise that language yet. Type the note instead.',
      stopped: 'Dictation stopped. Type the note instead.',
    },
    stopDictating: 'Stop dictating',
    dictateNote: 'Dictate the note',
    updateWaves: 'Update Waves Business',
    alreadyUpdated: 'I have already updated',
    update: 'Update',
    updateNow: 'Update now',
    newVersion: 'New version',
    notNow: 'Not now',
    changeGroupPhoto: 'Change group photo',
    addGroupPhoto: 'Add a group photo',
    changeYourPhoto: 'Change your photo',
    addYourPhoto: 'Add a photo',
    followMyPhone: 'Follow my phone',
    currentlyLanguage: 'Currently {language}',
    rightToLeft: 'right to left',
    listening: 'Listening…',
    whereSettle: 'Where does this group settle?',
    youHaveVersion: 'You have {installed}',
    versionAvailable: ' · {latest} is available',
    copied: 'Copied',
    noUpiYet: 'no UPI ID yet',
    noPaymentYet: 'no payment details yet',
    rateFetchFailedSuffix: ' — you can type the rate instead',
    versionStoppedBody:
      'This version can no longer talk to Waves Business, so it has been stopped rather than left to show you numbers that might be wrong.',
    wavesVersionOut: 'Waves Business {latest} is available',
  },
  allActions: {
    search: 'Search actions',
    noMatch: 'No action matches that.',
  },
  pickers: {
    contactsDeniedTitle: 'Contacts are switched off',
    contactsDenied:
      'Waves Business cannot see your contacts. You can still add people by typing a name, an email or a number — nothing here needs your address book.',
    openSettings: 'Open settings',
    contactsUnavailableTitle: 'Couldn’t open your contacts',
    contactsUnavailable:
      'Waves Business could not read the address book on this phone. Nothing is wrong with your permissions — add people by typing a name, an email or a number instead.',
    tryAgain: 'Try again',
    searchContacts: 'Search contacts',
    contactCount: { one: '{n} contact', other: '{n} contacts' },
    clearSearch: 'Clear search',
    nobodyHere: 'Nobody here',
    noContactMatches: 'No contact matches that. Try a name, a phone number or an email.',
    noneHasEmailOrNumber: 'None of your contacts has an email or number.',
    onlyPickedAreSent:
      'Only the people you pick are sent to Waves Business. Your contacts stay on this phone.',
    jumpToLetter: 'Jump to a letter',
    country: 'Country',
    dialCodeTitle: 'Country code',
    searchCountry: 'Search countries',
    notSet: 'Not set',
    notSetRails: 'Bank transfer, cash, Wise and Revolut',
    countryNote:
      'This decides how you can pay each other, and what currency a new expense starts in. Nothing already recorded changes.',
    nobodyPickedYet: 'Nobody picked yet',
    alreadyAddedName: '{name}, already added',
    alreadyInGroup: 'Already in this business',
    splitWithBefore: 'People you work with',
    knownInGroup: 'Already in {group}',
    knownInGroups: { one: 'In {n} of your businesses', other: 'In {n} of your businesses' },
    contactsLimited:
      'You gave Waves Business only some of your contacts. Open settings to let it see more.',
    removeName: 'Remove {name}',
    fromYourContactsSubtitle: 'Select people to add to Waves Business',
    filterAll: 'All',
    filterSelected: 'Selected',
    peopleSelectedCount: { one: '{n} person selected', other: '{n} people selected' },
    clearAllSelected: 'Clear all',
    addPeopleToWaves: {
      one: 'Add {n} person to Waves Business',
      other: 'Add {n} people to Waves Business',
    },
  },
  upgradeScreen: {
    manageSubscription: 'Manage subscription',
  },
  purchases: {
    title: 'Purchases',
    row: 'Purchases',
    rowHint: 'Plan, history, receipts',
    proMonthly: 'Waves Pro · Monthly',
    proYearly: 'Waves Pro · Yearly',
    status: {
      active: 'Active',
      trial: 'Trial',
      renewsOff: 'Renews off',
      billingIssue: 'Payment issue',
      expired: 'Expired',
      refunded: 'Refunded',
      promo: 'Promo',
    },
    test: 'TEST',
    renews: 'Renews {date}',
    ends: 'Ends {date}',
    ended: 'Ended {date}',
    promoUntil: 'Promo until {date}',
    billingIssueLine: 'Payment failed. Update your payment method by {date} to keep Pro.',
    manageOnAndroid: 'Manage on Android',
    manageOnIphone: 'Manage on your iPhone',
    receiptsNotePlay: 'Receipts and tax invoices are emailed by Google Play.',
    receiptsNoteApple: 'Receipts and tax invoices are emailed by the App Store.',
    help: 'Help',
    getReceipt: 'Get receipt',
    orderId: 'Order ID',
    contactSupport: 'Contact support',
    copied: 'Order ID copied',
    emptyTitle: 'No purchases yet',
    emptyBody: 'Your plan and receipts show up here after you buy something.',
    googlePlay: 'Google Play',
    appStore: 'App Store',
  },
  paywall: {
    restore: 'Restore purchases',
    restoring: 'Restoring…',
    restoredSuccess: 'Your purchase was restored.',
    restoredNothing: 'No previous purchase was found on this account.',
    genericError: 'That did not go through. Try again in a moment.',
  },
  claims: {
    askToJoinAs: 'Ask to join as {name}',
    needsConfirming: 'An owner confirms this before anything moves.',
    waitingTitle: 'Asked',
    waitingBody:
      'Somebody who runs {group} has to confirm you are {name}. You will hear either way — nothing has changed in the business yet.',
    joinAsNewInstead: 'Join as someone new instead',
    imNew: "I'm new",
    requestsTitle: 'Waiting to join',
    saysTheyAre: '{who} says they are {name}',
    approve: 'Confirm',
    decline: 'Not them',
    decideFailed: 'That could not be answered just now. Try again in a moment.',
    alreadyDecided: 'Somebody has already answered this one.',
    placeTaken: 'That place belongs to somebody now.',
    theyAreAlreadyIn: 'They are already in this business.',
    thisIsMe: 'This is me',
    thisIsMeHint: 'Everything filed under {name} becomes yours.',
    thisIsMeConfirmTitle: 'Are you {name}?',
    thisIsMeConfirmBody:
      'Everything filed under {name} moves to you, and you appear once in this business. An owner confirms it first.',
    thisIsMeConfirmBodyAdmin:
      'Everything filed under {name} moves to you, and you appear once in this business.',
    thisIsMeAsked: 'Asked. An owner confirms it before anything moves.',
    thisIsMeDone: 'Done. Everything filed under {name} is yours now.',
    thisIsMeFailed: 'That could not be sent just now. Try again in a moment.',
    youHaveHistory:
      'You already have expenses in this business as yourself, so the two cannot be combined.',
    theyHaveHistory:
      'They already have expenses in this business as themselves, so the two cannot be combined.',
  },
  link: {
    placeholderTap: 'Not joined yet · tap to link their account',
    row: 'Link to their account',
    rowHint: 'Say which person {name} really is.',
    waiting: 'Waiting for {who} to accept',
    waitingHint: 'Nothing changes until they say yes.',
    cancelAsk: 'Cancel the ask',
    sheetTitle: 'Who is {name}?',
    sheetHint: 'Pick the person, or find them by phone number or email.',
    inThisGroup: 'Already in this business',
    peopleYouKnow: 'People you know',
    searchPlaceholder: 'Name, phone number or email',
    noMatches: 'Nobody by that name. Try their phone number or email.',
    notFound: 'No account with that number or email, or they do not want to be found.',
    lookUp: 'Look up',
    askConfirmTitle: 'Ask {who}?',
    askConfirmBody:
      'They get a message: “{me} says you are {name} in {group}”. Nothing changes until they accept.',
    askAction: 'Ask them',
    askSent: 'Asked. You will hear when {who} answers.',
    failed: 'That could not be done just now. Try again in a moment.',
    guest: 'They are using Waves Business as a guest. Ask them to sign up first.',
    thatIsYou: 'That is you. Use “This is me” instead.',
    rateLimited: 'You have asked a lot of people today. Try again tomorrow.',
    notAllowed: 'Only an owner can do this.',
    notSavedYet: 'This person isn’t saved on the server yet. Try again once they are.',
    cardTitle: 'Is this you?',
    cardBody: '{who} says you are {name} in {group}.',
    cardHint: 'Accept, and everything filed under that name becomes yours.',
    accept: 'Yes, that is me',
    notMe: 'Not me',
    accepted: 'Done. You are in {group} now.',
    declined: 'Told them.',
    needsAccount: 'Sign up first — a guest cannot take a place in a business.',
    placeTaken: 'That place belongs to somebody now.',
    empty: 'Nothing is waiting on you.',
    screenTitle: 'Requests',
    invitedWaiting: 'Invited · waiting',
    invitedDeclined: 'Declined',
  },
  blocked: {
    row: 'Blocked people',
    rowHint: 'Names and faces you have hidden',
    title: 'Blocked people',
    emptyTitle: 'Nobody is blocked',
    emptyBody: 'Block someone and they show up here as a ghost — you can unblock them any time.',
    note: 'Blocking only hides how a person looks to you. It never changes what you owe or are owed.',
    action: 'Block',
    unblock: 'Unblock',
    confirmTitle: 'Block {name}?',
    confirmBody:
      'They will appear as an anonymous ghost everywhere in the app. Your balances with them do not change, and they are not told.',
    badge: 'Blocked',
  },
  netlog: {
    row: 'Network activity',
    rowHint: 'Every connection this phone made, kept only on it',
    title: 'Network activity',
    explainer:
      'What Waves Business called from this phone in the last 7 days. Background sync is shown as a count. This list never leaves your phone.',
    empty: 'No connections recorded yet.',
    emptyFiltered: 'Nothing under this filter.',
    today: 'Today',
    yesterday: 'Yesterday',
    filterAll: 'All',
    clear: 'Clear',
    clearTitle: 'Clear this list?',
    clearBody:
      'This empties the list on this phone. It does not change anything Waves Business does.',
    clearConfirm: 'Clear',
    statusFailed: 'failed',
    statusOffline: 'offline',
    rowLabel: '{time}, {call}, {status}',
    statusOk: 'OK',
    syncSummary: { one: 'Sync · {n} time in 7 days', other: 'Sync · {n} times in 7 days' },
    syncLast: 'Last sync {time}',
    calls: {
      exchangeRate: 'Exchange rate',
      statement: 'Read a statement',
      screenshot: 'Read a screenshot',
      receipt: 'Read a receipt',
      voice: 'Voice',
      upload: 'Upload a file',
      signIn: 'Sign in',
      analytics: 'Usage event',
      purchases: 'Purchases',
      crashReport: 'Crash report',
      mapTiles: 'Map tiles',
      google: 'Google',
      appStore: 'Check for update',
      accountDelete: 'Delete account',
      exportData: 'Export my data',
      invite: 'Invite',
      connectedApps: 'Connected apps',
      serverRequest: 'Waves Business server',
    },
    purposes: {
      sync: 'Sync',
      signIn: 'Sign-in',
      analytics: 'Analytics',
      files: 'Files',
      exchangeRates: 'Exchange rates',
      serverTask: 'Server task',
      purchases: 'Purchases',
      crashReports: 'Crash reports',
      google: 'Google services',
      maps: 'Maps',
      other: 'Other',
    },
    servicesTitle: 'Services Waves Business can contact',
    usedFor: 'Used for',
    dataLabel: 'Data',
    svc: {
      supabase: {
        purpose:
          'Your account, your businesses and their records, and exchange rates fetched for you.',
        data: 'Your account, the businesses you are in, what is recorded in them, and the app events you send.',
      },
      files: {
        purpose: 'Receipts and photos you add, stored in a private bucket.',
        data: 'The image file you add, uploaded through a short-lived signed link.',
      },
      purchases: {
        purpose: 'Your purchases and subscriptions.',
        data: 'Store receipts and your account id.',
      },
      sentry: {
        purpose:
          'Crash reports, scrubbed before they leave the phone. Only in builds with crash reporting set up.',
        data: 'What went wrong in the app, with names, amounts and contacts removed.',
      },
      firebase: {
        purpose: 'Phone sign-in, and proof that a request comes from the real app (App Check).',
        data: 'Your phone number while you verify it, and a device check from the app store.',
      },
      maps: {
        purpose: 'The map behind a place on an expense.',
        data: 'The map area being shown, which is roughly where the place is.',
      },
      appStore: {
        purpose: 'Checking whether a newer version of Waves Business is out (iPhone).',
        data: "Waves Business's app id and your country.",
      },
    },
    builtinNote:
      "Some services (purchases, crash reports, Google sign-in) also connect from their own built-in code, which Waves Business can't list call by call. They are included in the list above.",
    unseenNote: 'Images and map tiles drawn by the phone itself, and live voice, are not listed.',
  },
  privacy: {
    exportMine: 'Export my data',
    row: 'Privacy',
    title: 'Privacy',
    storeTitle: 'What is stored',
    storeBody:
      'Your display name, and whichever of a phone number, email or sign-in identity you used. If you add them: a payment handle, so you can be paid, a country, and a postal address. The businesses you are in, and what you and your team record there: staff details, attendance, leave, wages and payments, clients, vendors, bills and estimates, tasks, expenses, files and notes. If you add them: photos of receipts and work, and the people you pick from your contacts — only the ones you tap, never your whole address book. A place you add to an expense claim goes into the claim document you make on your phone; it is not saved in the business.',
    protectTitle: 'How it is kept',
    protectBody:
      'Every table is behind row-level security in the database, so a request can only ever read rows your own account is entitled to — not a filter applied by the app, but a rule the database enforces. Receipt images sit in a private bucket reached through short-lived signed links. Crash reports are scrubbed of addresses, phone numbers, payment handles and keys before they leave the phone. In a business, what a member can see depends on the role they are given. You can require your fingerprint or face to open the app.',
    choicesTitle: 'What you can do',
    choicesBody:
      'Export your profile and the entries, people, leave, calendar and vendor accounts you can see, at any time and for free. Attendance, clients, bills, tasks and files are not in that export yet. Turn off any notification. Delete your account and the personal data in it. Export and deletion both live in Settings, and the export is offered again on the way out. Write to us with anything you want changed.',
    couldNotSave: 'That did not save. Please try again in a moment.',
    analyticsTitle: 'How the app is used',
    analyticsBody:
      'If you agree, Waves Business counts how the app is used, so we can see what works and what does not. Nothing is counted before you agree. The switch on this page changes your answer at any time, and it takes effect at once.\n\nWhat is counted: the install, and on Android the campaign tag of the link it came from; the start of a sign-up; the name of each screen you open and the one before it, never which business or person it showed; that a business was created, an entry was saved by voice, or you moved to another business; and for each voice entry the speech service, its language, any error code, the time to the first word, and the maker and system version of the phone. Never what you typed, said or recorded.\n\nEach count carries a random install ID, your account, the kind of phone (Android or iPhone) and the app version. To stop abuse, the server also keeps a scrambled form of your internet address for about two days. The counts stay in our own database. They are not sold or sent to advertisers. Switching off stops new counts; earlier ones lose their link to you when you delete your account. The app shows no ads and does not read the advertising ID.\n\nCrash reports are separate from this switch. When the app crashes or a step fails, a report goes to Sentry with the error and where in the code it happened, the last screens and requests, the phone model and system version, the app version and your account ID. A sample of speed measurements is sent too. Emails, phone numbers, payment addresses and keys are removed on the phone first, and no picture of your screen is taken.',
    servicesTitle: 'Who else touches your data',
    servicesBody:
      "Waves Business runs on Supabase, which holds the database and sign-in. It shares its account system with the Waves app, so one sign-in works in both. Receipts, photos and files sit in Cloudflare R2. Crash reports go to Sentry, scrubbed of your details before they leave the phone. Phone sign-in codes are sent through Google Firebase or Twilio, email through Resend, push notifications through Expo, and subscriptions through RevenueCat. The app shows no ads. Your data is never sold. Voice: your phone's own speech service, from Google or Apple, turns what you say into text. Waves Business gets the text and never the recording. A photo of a receipt or a bill is stored and attached; it is not sent to an AI service.",
    retentionTitle: 'How long we keep it',
    retentionBody:
      "Your data stays while your account is open. You can export records or delete your account yourself, any time, from Settings. Some of what you leave behind survives deleting your account, and you should know it before you do. What you added to a business stays with that business — entries, bills, payments, attendance, notes and comments, and the images and files you added — because it is also that business's own record. Your profile name, photo, contact details and payment handles are removed, and you become an unnamed former member. A staff record the business typed about you stays with the business, and notifications and activity already written to other people can still carry the name you had at the time. And if you write an answer into the box asking why you are leaving, that answer is kept exactly as you typed it, with the link back to you removed. We also keep scrambled codes made from your email, phone number and device, so that free trials and limits cannot be restarted with a new account, and the app store's record of your subscriptions. Encrypted backups can hold deleted data for up to about 12 months. Nothing is kept for advertising.",
    controlsSection: 'Your controls',
    blockedNone: 'None',
    policySection: 'How Waves Business protects you',
    dataSection: 'Your data',
    supportRow: 'Privacy questions',
    lastUpdated: 'Last updated {date}.',
    storeSummary:
      'Your profile, your businesses and what is recorded in them, receipts, files and settings.',
    protectSummary: 'Database rules on every read, private receipt links, scrubbed crash reports.',
    servicesSummary:
      'Supabase for the database, Cloudflare for photos and files, Sentry for crashes.',
    analyticsSummary:
      'No ads. App use is counted only if you agree, and you can stop at any time. Nothing records your screen.',
    retentionSummary:
      'Kept while your account is open. Business records stay on without your profile.',
    choicesSummary: 'Export your records, mute anything, or delete your account.',
    deviceTitle: 'On this phone',
    deviceSummary:
      'The ledger is sealed with a device key; settings and pending uploads are not. All cleared on sign-out.',
    deviceBody:
      "Waves Business keeps a copy of your ledger on the phone so it still works with no signal. The ledger rows and the queue of changes waiting to be sent are sealed with a key kept in the phone's secure store, so a copy of that file taken off the phone is unreadable without it. Some things sit outside the seal: your app settings, and receipt images still waiting to upload. Signing out clears the ledger, the queue, the cached images and the key together.",
    licensesRow: 'Open source licenses',
    licensesTitle: 'Open source',
    licensesIntro:
      'Waves Business is built on open-source software. Thank you to the people who made and maintain these.',
    artworkTitle: 'Artwork',
    licenseNote: 'Each is used under its own license, kept unchanged.',
    feedbackRow: 'Send feedback',
    feedbackTitle: 'Send feedback',
    feedbackHint:
      'Read by a person, not a queue. Say as much or as little as you like — it helps most when it is specific.',
    feedbackPlaceholder: 'What happened, or what you wish it did',
    feedbackSend: 'Send',
    feedbackThanks: 'Thank you — that has been received.',
    feedbackThanksBody:
      'A person reads every one of these. We cannot always reply, but nothing is lost.',
    feedbackAnother: 'Send another',
    feedbackRating: 'How is Waves Business so far?',
    feedbackRatingHint: 'Optional',
    feedbackStarLabel: { one: '{n} star', other: '{n} stars' },
    feedbackStarClearHint: 'Tap again to clear the rating',
    feedbackAttachNote:
      'Your app version and device type come along, so we can reproduce what you saw. Nothing else.',
    feedbackTopicsTitle: 'What is this about?',
    feedbackTopics: {
      splitting: 'Wages and attendance',
      receipts: 'Bills and receipts',
      voice: 'Adding by voice',
      groups: 'Team and clients',
      speed: 'Speed',
      design: 'How it looks',
      bug: 'Something broke',
      idea: 'An idea',
    },
    feedbackArtCredit: 'Illustrations by Storyset',
    deleteRow: 'Delete account',
    deleteRowHint: 'Remove your account and personal details',
    deleteTitle: 'Delete account',
    deleteIntro:
      'This cannot be undone. Please read what it does and does not remove — the second part is the one that surprises people.',
    deleteGoesTitle: 'What is removed',
    deleteGoesBody:
      'Your name, photo, payment handle, country, language and notification settings. Your sign-in, so this account can no longer be opened, here or in the Waves app. Your devices, notification history and purchases.',
    deleteShared:
      'This sign-in is shared with the personal Waves app. Deleting it here deletes your account and your data there too.',
    deleteStaysTitle: 'What stays, and why',
    deleteStaysBody:
      "What you added to a business stays with it — entries, bills, payments, attendance, notes, comments, images and files — because it is also that business's own record, and removing it would silently change its books. A staff record the business typed about you stays too. If you share groups in the Waves app, the expenses there also stay, because they say who owes whom. You become an unnamed former member; your profile name is gone.\n\nWe also keep scrambled codes made from your email, phone number and device, so that free trials and limits cannot be restarted with a new account, and the app store's record of your subscriptions. Encrypted backups can hold deleted data for up to about 12 months.",
    deleteExportFirst: 'Export your data first',
    deleteWhyLabel: 'Why are you leaving? (optional)',
    deleteWhyPlaceholder: 'It helps to know, and it is kept after your account is gone',
    deleteConfirmLabel: 'Type DELETE to confirm',
    deleteConfirmWord: 'DELETE',
    deleteLastOwnerCompany:
      'You are the only owner of {name}, and other people are still in it. Make someone else an owner, or delete the company, then delete your account.',
    deleteOpenCompany: 'Open {name}',
    deleteButton: 'Delete account',
    deleteWorking: 'Deleting…',
    deleteDone: 'Your account has been deleted.',
    deleteSummary: {
      one: 'You are now a former member of {n} business.',
      other: 'You are now a former member of {n} businesses.',
    },
    usageToggle: 'Count how I use the app',
    usageToggleHint: 'Off means nothing is counted',
    usageAskTitle: 'May we count how you use the app?',
    usageAskBody:
      'It helps us improve Waves Business. We would count the screens you open and steps such as creating a business, together with your account. Never what you type, your records or your photos. You can change this at any time in Settings, under Privacy.',
    usageAskYes: 'Allow',
    usageAskNo: "Don't allow",
    policyWebRow: 'Full privacy policy',
  },
  clone: {
    star: 'Favourite {name}',
    unstar: 'Remove {name} from favourites',
    favoriteTitle: 'Favourite',
    favoriteHintBusiness:
      'Keep it at the top when you add people from your other groups and businesses',
  },
  extras: {
    typeCompany: 'Business',
    claimHistoryNote: 'Pick your name and everything already recorded for you comes with you.',
    theirPastBecomesYours: 'Their past expenses and balances become yours.',
    lockedTitle: 'Waves Business is locked',
    lockedBody: 'Unlock with the same face or fingerprint that opens this phone.',
    unlock: 'Unlock',
    oneChangeFailed: 'One change could not be saved',
    tryAgain: 'Try again',
    discardIt: 'Discard it',
    needsUpdating: 'Waves Business needs updating',
    nothingIsLost:
      'Nothing is lost. Every group, expense and settlement is on the server and will be exactly where you left it.',
    worthAMinute: 'Update to get the latest improvements and bug fixes.',
    sms: 'SMS',
    email: 'Email',
  },
  errorBoundary: {
    title: 'Something went wrong',
    body: 'That screen hit an error. Nothing you saved is lost — go back and try again.',
    action: 'Back to home',
  },
  status: {
    maintenancePlanned: 'Planned maintenance',
    maintenanceNow: 'Maintenance under way',
    incident: 'Syncing is having trouble',
    announcement: 'From Waves Business',
    maintenanceFrom: 'Waves Business servers pause from {from} to {to}.',
    maintenanceUntil: 'Waves Business servers are paused until {to}.',
    maintenanceSoon: 'Waves Business servers pause shortly, until {to}.',
    incidentBody: 'Syncing may be slow or failing. We are on it.',
    keepGoing:
      'Keep adding expenses as usual — they are saved on this phone and sync on their own once it is back.',
    writtenIn: 'Written in {language}.',
    dismiss: 'Got it',
    blockedAnnouncement: 'Waves Business needs updating before it can be used.',
  },
  fx: {
    settlesIn: 'Settles in',
    settlesInHint: 'Every balance is counted in this currency.',
    settlesInLocked: 'Locked — this group already has entries.',
    otherCurrencies: 'Other currencies',
    groupCurrencies: "This group's currencies",
    balancesIn: 'Balances in {currency}',
    groupCurrencyLine: '{name} · group currency',
    currencyOnly: '{currency} only',
    tripRates: 'Trip rates',
    tripRatesBody:
      'Pin a rate for each currency you will pay in, and every bill converts the same way — no typing it again per bill.',
    addRate: 'Add a currency',
    otherCurrenciesSubtitleTrip: 'Add currencies used in this trip',
    otherCurrenciesSubtitleGroup: 'Add currencies used in this group',
    ratesInfoFetched: 'Rates are fetched when you add a currency.',
    ratesInfoKept: 'Bills already saved keep the rate they were added with.',
    editRate: 'Edit rate',
    newRate: 'New rate',
    removeRate: 'Remove this rate',
    noRates: 'No rates pinned yet.',
    adminOnly: 'Only an admin can pin the trip rate.',
    swap: 'Turn it around',
    useTodaysRate: 'Use today’s rate',
    retryRate: 'Retry',
    missingRatesStale:
      '{n} bills could only get a rate from another day ({date}). Use it, or try again later.',
    missingRatesUseStale: 'Use rates from other days',
    missingRatesLead: 'Bills in other currencies without a rate.',
    missingRatesRest: 'Their amounts stay hidden until a rate is added.',
    missingRatesAddShort: 'Add rates',
    missingRatesAction: 'Add missing rates',
    missingRatesProgress: 'Adding rates… {done} of {total}',
    missingRatesDone: 'Added a rate to {n} bills.',
    missingRatesPartial:
      'Added a rate to {n} bills; {failed} could not get one. Check your connection and try again.',
    missingRatesOthers: 'Some bills belong to someone else; only they can add a rate to those.',
    todaysRate: 'Today’s rate',
    removeConfirm: 'Bills already saved keep the rate they were saved with.',
    appliesNote: 'Changing a rate never moves a bill already saved.',
  },
  dashboard: {
    myDates: 'My dates',
    leave: 'Leave',
    vendorBalance: 'Your balance',
  },
  personal: {
    clearFilters: 'Clear filters',
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
  },
  demo: {
    groupName: 'Demo group',
    removeAction: 'Remove demo',
    removeHint: "Takes the demo trip off your dashboard. This can't be undone.",
    removeConfirmTitle: 'Remove the demo group?',
    removeConfirmBody:
      'This removes the demo trip and its three demo friends from your dashboard for good. Nothing of yours is affected — it was never saved anywhere.',
    removeConfirmCta: 'Remove',
    gateTitle: 'This is a demo',
    gateBody: "Changes here aren't saved. Create your own group to start splitting real expenses.",
    gateCreateGroup: 'Create a group',
    gateKeepExploring: 'Keep exploring',
  },
};

// English is the fallback and stays eager. The other tables are separate modules that are
// `require`d on first use, so a phone reading English (or any one language) never evaluates
// the others' objects. Metro keeps them in the bundle; Hermes only runs a module's factory
// when it is required. The vitest config rewrites these requires to static imports.

// English is the fallback and stays eager. The other tables are separate modules that are
// `require`d on first use, so a phone reading English (or any one language) never evaluates
// the others' objects. Metro keeps them in the bundle; Hermes only runs a module's factory
// when it is required. The vitest config rewrites these requires to static imports.
const LOADERS: Record<Exclude<Language, Language.En>, () => UiStrings> = {
  /* eslint-disable @typescript-eslint/no-require-imports */
  [Language.Ta]: () => (require('./ta') as { ta: UiStrings }).ta,
  [Language.Hi]: () => (require('./hi') as { hi: UiStrings }).hi,
  [Language.Ar]: () => (require('./ar') as { ar: UiStrings }).ar,
  /* eslint-enable @typescript-eslint/no-require-imports */
};
const loaded: Partial<Record<Language, UiStrings>> = { [Language.En]: en };

/** The strings for one language, loading its table on first use. */
export function stringsFor(language: Language): UiStrings {
  return (loaded[language] ??= LOADERS[language as Exclude<Language, Language.En>]());
}

/**
 * The tables themselves, so a test can check that every language says
 * everything. A missing key is not a crash — it is `undefined` rendered as a
 * blank on one screen in one language, which is exactly the kind of thing that
 * ships.
 */
export const STRINGS_BY_LANGUAGE: Readonly<Record<Language, UiStrings>> = Object.defineProperties(
  {} as Record<Language, UiStrings>,
  Object.fromEntries(
    LANGUAGES.map((language) => [language, { enumerable: true, get: () => stringsFor(language) }]),
  ),
);

export function deviceLanguage(): Language {
  const tag = getLocales()[0]?.languageCode ?? 'en';
  return tag === 'ta'
    ? Language.Ta
    : tag === 'hi'
      ? Language.Hi
      : tag === 'ar'
        ? Language.Ar
        : Language.En;
}

/**
 * The chosen language, readable from outside React.
 *
 * `useStrings` is the way to read strings and stays the way — every screen goes
 * through it. This exists for the handful of places that have to say something
 * to a person from outside the tree: `readFunctionError` in `data/api` turns an
 * edge function's English refusal into a sentence, and it is a plain async
 * function called from a mutation, not a component.
 *
 * Written by `LanguageProvider` and by nobody else, so it cannot drift from
 * what is on screen. Before the provider mounts it is null and the phone's own
 * language answers — the same default the provider itself starts from.
 */
let chosenLanguage: Language | null = null;

export function setActiveLanguage(language: Language): void {
  chosenLanguage = language;
  setDemoGroupName(stringsFor(language).demo.groupName);
}

export function activeStrings(): UiStrings {
  return stringsFor(chosenLanguage ?? deviceLanguage());
}

/**
 * Whether this phone reads right to left.
 *
 * Taken from the language rather than from `I18nManager.isRTL`, so it is the
 * same answer on web — where there is no `I18nManager` worth asking and the
 * root view is given a `dir` instead.
 */
export function isRtl(): boolean {
  return RTL_LANGUAGES.includes(deviceLanguage());
}

/** The phone's own locale tag, for speech and anything not tied to Waves' strings. */
export function phoneLocale(): string {
  return getLocales()[0]?.languageTag ?? 'en-US';
}

export function deviceLocale(): string {
  const l = getLocales()[0];
  // A phone language Waves does not speak shows English strings, so plurals must follow
  // English rules too (ru-RU would call 21 "one"): keep the region, swap the language.
  if (l?.languageCode && !['en', 'ta', 'hi', 'ar'].includes(l.languageCode)) {
    return l.regionCode ? `en-${l.regionCode}` : 'en';
  }
  return l?.languageTag ?? 'en-US';
}

/**
 * Which country this phone thinks it is in, as ISO-3166 alpha-2, or null.
 *
 * Used to start a new group on the right payment rails and currency. It is the
 * *region* of the locale, not the language: somebody in Dubai reading the app
 * in Hindi is in AE, and guessing IN from `hi` would put them on UPI.
 *
 * Null rather than a fallback. A group with no country still works, and a
 * confident wrong answer is worse than no answer — it gets missed.
 */
export function deviceCountry(): string | null {
  const alpha2 = (value: string | null | undefined): string | null =>
    value && /^[A-Za-z]{2}$/.test(value) ? value.toUpperCase() : null;

  // Walk the phone's locale list, not just the first entry. `regionCode` is the
  // device Region setting (Language & Region), so a phone whose Region is India
  // reads IN even with an English (US) display language — but on a device where
  // the top locale carries no region, a later one or the tag itself still can.
  for (const locale of getLocales()) {
    const fromRegion = alpha2(locale.regionCode) ?? alpha2(locale.languageRegionCode);
    if (fromRegion) return fromRegion;
    // `en-IN` with a null regionCode still names the region in its tag. Only a
    // tag that actually carries a region subtag counts — a bare `en` has no
    // country in it and must not be read as the country "EN".
    const tag = locale.languageTag ?? '';
    const fromTag = tag.includes('-') ? alpha2(tag.split('-').pop()) : null;
    if (fromTag) return fromTag;
  }
  return null;
}

/**
 * The currency a brand-new group starts in on this phone — and therefore the
 * one to show a zero in before any group exists.
 *
 * The new-group form derives its currency the same way (`currencyForCountry`
 * of the device country, rupees only when the phone names no region), so the home
 * screen's empty state and a group made a moment later agree instead of the
 * home showing 0 in one currency and the group then counting in another. An unrecognised
 * country gets a neutral default, never India.
 */
export function deviceDefaultCurrency(): CurrencyCode {
  const country = deviceCountry();
  return resolveCurrency(null, country, country ? 'USD' : 'INR');
}

// Inject the device defaults into core once, at startup.
setDefaultLocale(deviceLocale);
setFallbackCurrency(deviceDefaultCurrency);

/**
 * Whether the phone's region can pay over UPI — India today.
 *
 * Read off the very same `railsFor` table the settle screen uses, so "supported"
 * here means exactly what it means there rather than a second country list to
 * keep in step: UPI is offered as a payment tag only where the rail actually
 * exists. An unknown region falls through to the universal rails, which do not
 * include UPI, so the tag stays hidden rather than guessing India.
 */
export function deviceSupportsUpi(): boolean {
  // An unknown region gets the universal rails, which do not include UPI.
  return railsFor(deviceCountry() ?? '').some((rail) => rail.id === RailId.Upi);
}

/**
 * The dialing prefix to start a phone field with on this phone, as `+<digits>`,
 * or a bare `+` when the region is unknown or unlisted.
 *
 * Follows the phone rather than assuming +91: a handset set to the UAE opens on
 * +971, one set to the UK on +44, and one whose region Waves does not stock
 * gets a lone `+` to type over — never a confident wrong country code.
 */
export function deviceDialingCode(): string {
  return dialingCodeForCountry(deviceCountry()) ?? '+';
}

/** A mobile number as locals write it (no dial code), so a sample never looks like another country's. */
const LOCAL_PHONE_EXAMPLE: Readonly<Record<string, string>> = {
  IN: '98765 43210',
  US: '(201) 555 0123',
  CA: '(204) 555 0123',
  GB: '7400 123456',
  AE: '50 123 4567',
  AU: '412 345 678',
};

export function phoneLocalExample(): string {
  return LOCAL_PHONE_EXAMPLE[deviceCountry() ?? ''] ?? '123 456 7890';
}

/** Fills a string's `{code}` and `{local}` examples from this phone's own region (never +91 for everyone). */
export function withDialCode(text: string): string {
  const code = deviceDialingCode();
  return text.replace('{code}', code === '+' ? '+1' : code).replace('{local}', phoneLocalExample());
}

/**
 * The locale to format money and dates in, once somebody has chosen a language
 * their phone is not set to.
 *
 * The language changes; the region does not. Somebody in Dubai reading the app
 * in Hindi is still in the UAE — dates and currency belong to where they are,
 * not to what they read. So this swaps the language subtag and keeps the rest,
 * which is exactly what `hi-AE` means.
 *
 * Not called at all when the language is following the phone: there the phone's
 * own locale tag is richer than anything reassembled here, and reassembling it
 * would throw away a calendar or numbering system somebody had chosen.
 */
export function localeFor(language: Language): string {
  const region = deviceCountry();
  return region ? `${language}-${region}` : language;
}

/**
 * The chosen language, or null while nothing has provided one.
 *
 * Null is not a bug: `useStrings` is called from screens that render before the
 * provider is mounted and from tests that never mount it, and both should get
 * the phone's language rather than an exception.
 */
export const LanguageContext = createContext<{ language: Language; locale: string } | null>(null);

export function useStrings(): { t: UiStrings; locale: string; language: Language } {
  const chosen = useContext(LanguageContext);
  const language = chosen?.language ?? deviceLanguage();
  return { t: stringsFor(language), locale: chosen?.locale ?? deviceLocale(), language };
}

export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match));
}
