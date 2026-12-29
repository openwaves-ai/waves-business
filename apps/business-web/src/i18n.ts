/**
 * The words on the four pages a guest sees, in the four languages the app
 * speaks.
 *
 * Separate from `apps/business/src/i18n` on purpose and not shared through a
 * package: that module imports `react-native` and `expo-localization` at the
 * top, and this is a Next app. What is shared is the *shape* — a closed
 * `WebStrings` interface with no spread of English underneath it, so adding a
 * key is a compile error in all four languages until somebody writes the words.
 *
 * The language is decided on the server from `Accept-Language`, which is what
 * lets `<html lang>` and `dir` be right in the first paint rather than
 * corrected a frame later. A guest arriving on an Arabic phone should not watch
 * the page turn around.
 */

export enum Language {
  En = 'en',
  Ta = 'ta',
  Hi = 'hi',
  Ar = 'ar',
}

export const LANGUAGES: readonly Language[] = [Language.En, Language.Ta, Language.Hi, Language.Ar];

export function isRtlLanguage(language: Language): boolean {
  return language === Language.Ar;
}

/**
 * The best of the languages the browser asked for.
 *
 * `Accept-Language` is already in preference order and carries quality values
 * we do not need to weigh: the first tag whose language subtag is one of ours
 * is the answer, and English is the answer when none of them is.
 */
export function pickLanguage(acceptLanguage: string | null | undefined): Language {
  if (!acceptLanguage) return Language.En;
  for (const part of acceptLanguage.split(',')) {
    const tag = part.split(';')[0]?.trim().toLowerCase();
    const subtag = tag?.split('-')[0];
    if (subtag && (LANGUAGES as readonly string[]).includes(subtag)) {
      return subtag as Language;
    }
  }
  return Language.En;
}

/**
 * The locale money and dates are formatted in.
 *
 * The region is kept from whatever the browser asked for, so somebody reading
 * in Hindi from Dubai still sees `hi-AE` money. Choosing a language is not
 * choosing a country.
 */
export function localeFor(language: Language, acceptLanguage: string | null | undefined): string {
  if (!acceptLanguage) return language;
  for (const part of acceptLanguage.split(',')) {
    const tag = part.split(';')[0]?.trim();
    if (!tag?.toLowerCase().startsWith(language + '-')) continue;
    try {
      // Rejects structurally invalid tags; a header is client-supplied.
      return Intl.getCanonicalLocales(tag)[0] ?? language;
    } catch {
      return language;
    }
  }
  return language;
}

export interface PluralForms {
  zero?: string;
  one?: string;
  two?: string;
  few?: string;
  many?: string;
  other: string;
}

/** The right form for `count`, with the number formatted for the locale. */
export function plural(locale: string, count: number, forms: PluralForms): string {
  let rule: Intl.LDMLPluralRule = 'other';
  let shown = String(count);
  try {
    rule = new Intl.PluralRules(locale).select(count);
    shown = new Intl.NumberFormat(locale).format(count);
  } catch {
    // A locale Intl will not take is not a reason to render nothing.
  }
  return (forms[rule] ?? forms.other).replaceAll('{n}', shown);
}

/**
 * What each API scope actually lets an application do, in the reader's own
 * language.
 *
 * The catalogue itself belongs to the server (`apps/api/src/server/scopes.ts`,
 * duplicated in SQL so the database can refuse an unknown one). These are only
 * the *words*, and they exist because the consent screen is the one place in
 * Waves where somebody is asked to make a security decision — asking it in
 * English of a person reading the rest of the app in Tamil is asking them to
 * guess. A scope the server knows and this table does not falls back to the
 * server's own sentence rather than being hidden.
 *
 * A type alias rather than an interface member written inline: an alias gets an
 * implicit index signature, so the page can look a scope up by name.
 */
export type ScopeWords = {
  'identity.read': string;
  'identity.write': string;
  'groups.read': string;
  'groups.write': string;
  'expenses.read': string;
  'expenses.write': string;
  'settlements.read': string;
  'settlements.write': string;
  'friends.read': string;
  'categories.read': string;
  'categories.write': string;
  offline_access: string;
};

import { companyEn, type CompanyStrings } from './i18n-company';
import { companyTa } from './i18n-company-ta';
import { companyHi } from './i18n-company-hi';
import { companyAr } from './i18n-company-ar';
import {
  groupsIoEn,
  groupsIoTa,
  groupsIoHi,
  groupsIoAr,
  type GroupsIoStrings,
} from './i18n-groups-io';
import {
  groupsToolsEn,
  groupsToolsTa,
  groupsToolsHi,
  groupsToolsAr,
  type GroupsToolsStrings,
} from './i18n-groups-tools';
import {
  groupsFamilyEn,
  groupsFamilyTa,
  groupsFamilyHi,
  groupsFamilyAr,
  type GroupsFamilyStrings,
} from './i18n-groups-family';

export interface WebStrings {
  /** Export, invite and join depth (web parity batch 4). */
  groupsIo: GroupsIoStrings;
  /** Recurring create/edit, import, trip budgets, plan share (web parity batch 4). */
  groupsTools: GroupsToolsStrings;
  /** Family: invited by a verified phone number, never by name. */
  groupsFamily: GroupsFamilyStrings;
  company: CompanyStrings;
  /** The invite link, which is the whole growth loop (ADR-006). */
  join: {
    linkBroken: string;
    linkBrokenBody: string;
    opening: string;
    aGroup: string;
    invitedTo: string;
    splittingHere: PluralForms;
    companyLine: string;
    companyWhy: string;
    whichOneAreYou: string;
    claimNote: string;
    someone: string;
    noneOfThese: string;
    joining: string;
    joinGroup: string;
    askToJoinAs: string;
    waitingTitle: string;
    waitingBody: string;
    joinAsNewInstead: string;
    /** Signed out: the two ways in. There is no guest way in (ADR-006 amendment). */
    signUpToJoin: string;
    logIn: string;
    /** Why joining needs an account; `{group}` is the group's name. */
    accountWhy: string;
    /** A guest on the link: upgrade the account they have, then join. */
    guestUpgrade: string;
    guestWhy: string;
    /** The server refused the join for want of an account. */
    accountRequired: string;
    removedFromGroup: string;
    notEmployed: string;
    leftGroup: string;
    /** A vendor link opened by an account already in that business. */
    vendorForMember: string;
    backToLink: string;
    /** A guest's Google/Apple login already belongs to another Waves account. */
    takenTitle: string;
    takenBody: string;
    takenLeftBehind: PluralForms;
    takenLeftBehindUnknown: string;
    takenSwitch: string;
    takenStay: string;
  };
  /** Where to get the app, on the join page. */
  stores: {
    googlePlay: string;
    appStore: string;
  };
  /**
   * Leaving (ADR-012), and the consequence in view before the button.
   *
   * Worded exactly as the phone words it, because this is the one screen where
   * a difference between the two clients would read as one of them hiding
   * something.
   */
  privacy: {
    /** The settings row that leads here, and its one-line warning. */
    deleteRow: string;
    deleteRowHint: string;
    deleteTitle: string;
    deleteIntro: string;
    /** The half people expect. */
    deleteGoesTitle: string;
    deleteGoesBody: string;
    deleteShared: string;
    /** The half that surprises them, which is why it is said first on screen. */
    deleteStaysTitle: string;
    deleteStaysBody: string;
    /** Offered above the confirmation: data on the way out, not afterwards. */
    deleteExportFirst: string;
    deleteWhyLabel: string;
    deleteWhyPlaceholder: string;
    /** Typing the word is the confirmation; a button alone is too easy to hit. */
    deleteConfirmLabel: string;
    deleteConfirmWord: string;
    deleteButton: string;
    deleteWorking: string;
    deleteDone: string;
    /** How many groups they are now a former member of. `{n}` is the count. */
    deleteSummary: PluralForms;
    /** Refused: the only owner of a business that still has people. `{name}` is the business. */
    deleteLastOwner: string;
    /** What erasure would leave behind, counted. */
    previewGroups: PluralForms;
    /** `{list}` is the currencies still unsettled. */
    /**
     * The page itself, which the browser did not have: what is held about you,
     * who else touches it, and how long it stays. Each section is a summary and
     * a body, in that order — six true sentences for somebody skimming, and the
     * paragraph behind whichever one they want.
     *
     * `protectBody`, `servicesSummary` and `servicesBody` are written for a
     * browser rather than lifted from the phone: this site carries no analytics
     * tag and keeps no sealed on-device ledger, and describing the phone's
     * protections here would be describing protections that are not present.
     * `{date}` in `lastUpdated` is the policy date.
     */
    row: string;
    rowHint: string;
    title: string;
    intro: string;
    controlsSection: string;
    expandLabel: string;
    collapseLabel: string;
    supportRow: string;
    supportRowHint: string;
    lastUpdated: string;
    storeTitle: string;
    storeSummary: string;
    storeBody: string;
    protectTitle: string;
    protectSummary: string;
    protectBody: string;
    servicesTitle: string;
    servicesSummary: string;
    servicesBody: string;
    retentionTitle: string;
    retentionSummary: string;
    retentionBody: string;
    choicesTitle: string;
    choicesSummary: string;
    choicesBody: string;
  };
  /**
   * Where this account is signed in.
   *
   * A browser is not a registered device — only the phone app registers — so
   * this list is the phones, and the browser is the useful place to read it
   * from: it is where somebody goes when the phone is the thing they have lost.
   */
  /** The connected-apps screen: AI assistants authorised over OAuth, and revoking them. */
  connectedApps: {
    title: string;
    row: string;
    rowHint: string;
    intro: string;
    connectedOn: string;
    disconnect: string;
    viewOnly: string;
    makeViewOnly: string;
    allowChanges: string;
    confirmTitle: string;
    confirmBody: string;
    disconnected: string;
    couldNotDisconnect: string;
    emptyTitle: string;
    emptyBody: string;
    emptyLink: string;
    unnamed: string;
  };
  devices: {
    title: string;
    row: string;
    rowHint: string;
    intro: string;
    /** A device already revoked, still listed for the three-month window. */
    signedOut: string;
    /** `{when}` is a formatted date. */
    lastActive: string;
    signOutAll: string;
    signOutAllHint: string;
    /** `{n}` devices were revoked. */
    signedOutAll: PluralForms;
    none: string;
    historyNote: string;
    couldNotSignOut: string;
  };
  /**
   * How findable somebody is, and how much of them their groups can see.
   *
   * Real profile columns, so a choice made here is the same choice the phone
   * reads — unlike the phone's blocked list, which is per-device and has no
   * browser half to speak of.
   */
  discovery: {
    /** The settings row that leads here. */
    discoveryRow: string;
    discoveryRowHint: string;
    discoveryTitle: string;
    discoveryIntro: string;
    /** Heading over the two find-me switches. */
    findTitle: string;
    discoveryPhone: string;
    discoveryPhoneHint: string;
    discoveryEmail: string;
    discoveryEmailHint: string;
    /** What none of these settings can undo. */
    discoveryFootnote: string;
    /** The visibility choice, worded for the web. */
    visibilityTitle: string;
    visibilityGroups: string;
    visibilityNobody: string;
    saved: string;
  };
  /**
   * Saying something back to the people who made this.
   *
   * The server takes the message; the rating is a gift rather than a required
   * field, so it has its own label saying so. Each kind is a different queue to
   * a reader, which is why the chips are not decoration.
   */
  feedback: {
    /** The settings row that leads here. */
    row: string;
    rowHint: string;
    title: string;
    hint: string;
    placeholder: string;
    send: string;
    thanks: string;
    thanksBody: string;
    another: string;
    rating: string;
    /** Said out loud, because a rating nobody gives is not a missing answer. */
    ratingHint: string;
    /** `{n}`: the star a control stands for, announced rather than drawn. */
    starLabel: PluralForms;
    starClearHint: string;
    /** What rides along with the message, said before it is sent. */
    attachNote: string;
    kindGeneral: string;
    kindBug: string;
    kindIdea: string;
    couldNotSend: string;
  };
  /**
   * The open-source software this client stands on.
   *
   * A flat, honest list of the web app's own direct runtime dependencies —
   * which is not the phone's list, and saying so is the point: a screen that
   * copied the mobile one would be attributing software this build does not
   * ship.
   */
  licenses: {
    row: string;
    title: string;
    intro: string;
    /** Said under the list, because a list of names is not a license. */
    note: string;
  };
  /**
   * Said only to the people who need it said.
   *
   * The skip link is invisible until it has focus, so the only person who ever
   * reads it is somebody moving by keyboard — which is exactly who it is for.
   */
  a11y: {
    skipToContent: string;
  };
  /** The signed-in web client: shell, sign-in and the overview dashboard. */
  dash: {
    signInTitle: string;
    signInBody: string;
    continueWithGoogle: string;
    continueWithApple: string;
    /**
     * The form's own heading, on the right-hand half of the door.
     *
     * The wordmark and the claim live on the illustrated half; this greets the
     * person at the field they are about to type into, so the two halves are
     * not the same sentence twice.
     */
    doorWelcome: string;
    doorSub: string;
    /** Real labels above the fields, not placeholders pretending to be labels. */
    emailLabel: string;
    passwordLabel: string;
    /** The eye on the password field. Both said, because it is a toggle. */
    showPassword: string;
    hidePassword: string;
    orDivider: string;
    emailPlaceholder: string;
    passwordPlaceholder: string;
    passwordSignIn: string;
    passwordSignUp: string;
    toggleToSignUp: string;
    toggleToSignIn: string;
    sendMagicLink: string;
    sendingLink: string;
    linkSentTitle: string;
    linkSentBody: string;
    codeLabel: string;
    codeSubmit: string;
    codeIncomplete: string;
    codeWrong: string;
    codeOtherEmail: string;
    notAnEmail: string;
    signingIn: string;
    guestInstead: string;
    signOut: string;
    guestLabel: string;
    guestTitle: string;
    guestBody: string;
    guestCta: string;
    loading: string;
  };
  invite: {
    title: string;
    scanToJoin: string;
    copyLink: string;
    copied: string;
    share: string;
    reset: string;
    resetConfirm: string;
    alreadyHere: PluralForms;
    trust: string;
    making: string;
  };
  /** Light, dark, or whatever the machine is set to (the phone's Appearance). */
  theme: {
    label: string;
    system: string;
    light: string;
    dark: string;
    /** The Appearance page's rows. `{scheme}` in `currently` is Light or Dark. */
    lightHint: string;
    darkHint: string;
    currently: string;
    systemHint: string;
    footnote: string;
  };
  receipt: {
    /** Open the full-resolution file in a new tab. */
    openOriginal: string;
    close: string;
  };
  settings: {
    title: string;
    displayName: string;
    currency: string;
    country: string;
    paymentHandle: string;
    paymentRail: string;
    save: string;
    saved: string;
    language: string;
    languageBody: string;
    guestTitle: string;
    guestBody: string;
    signOut: string;
    onlyInApp: string;
    onlyInAppBody: string;
    /** The five group headings on the index, in the phone's words and order. */
    sectionAccount: string;
    sectionPreferences: string;
    sectionData: string;
    sectionSecurity: string;
    sectionHelp: string;
    languageFootnote: string;
  };
  /** Taking the ledger away (ADR-012). */
  /** The page behind the "stop emails" link of a mail; read signed out. */
  unsubscribe: {
    title: string;
    body: string;
    action: string;
    working: string;
    doneTitle: string;
    doneBody: string;
    invalidTitle: string;
    invalidBody: string;
    failed: string;
    retry: string;
  };
  exportData: {
    json: string;
    /**
     * The account-wide export, which is a different offer from the group one
     * above it: every group you are in, in whichever of the three shapes you
     * pick. `row`/`rowHint` are the settings row that leads there.
     */
    row: string;
    rowHint: string;
    accountTitle: string;
    everythingFree: string;
    explain: string;
    format: string;
    formatJson: string;
    formatCsv: string;
    formatPdf: string;
    whatToExport: string;
    allMyGroups: string;
    preparing: string;
    action: string;
    ready: string;
    failed: string;
  };
  /** The developer console: tokens, applications, and the consent screen. */
  developers: {
    title: string;
    intro: string;
    notConfigured: string;
    notConfiguredBody: string;
    copy: string;
    copied: string;
    copyFailed: string;
    permissions: string;
    signInAgain: string;
    tokens: {
      title: string;
      body: string;
      empty: string;
      name: string;
      namePlaceholder: string;
      expiryDays: string;
      expiryBody: string;
      create: string;
      creating: string;
      revoke: string;
      revoking: string;
      revokedTag: string;
      expiredTag: string;
      expires: string;
      neverExpires: string;
      lastUsed: string;
      neverUsed: string;
      createdTitle: string;
      onlyOnce: string;
    };
    apps: {
      title: string;
      body: string;
      empty: string;
      name: string;
      namePlaceholder: string;
      description: string;
      website: string;
      redirects: string;
      redirectsBody: string;
      kind: string;
      confidential: string;
      publicClient: string;
      register: string;
      registering: string;
      clientId: string;
      rotate: string;
      rotating: string;
      enable: string;
      disable: string;
      disabledTag: string;
      delete: string;
      deleteConfirm: string;
      deleting: string;
      secretTitle: string;
      secretOnce: string;
      publicNote: string;
    };
    connections: {
      title: string;
      body: string;
      empty: string;
      connected: string;
      lastUsed: string;
      neverUsed: string;
      disconnect: string;
      disconnecting: string;
    };
    consent: {
      title: string;
      wants: string;
      by: string;
      website: string;
      ableTo: string;
      approve: string;
      approving: string;
      cancel: string;
      refused: string;
      refusedBody: string;
      badRequest: string;
      back: string;
    };
    scope: ScopeWords;
  };
  /**
   * The consent screen for somebody else's agent.
   *
   * Supabase's OAuth 2.1 server sends a person here with an `authorization_id`,
   * and what they approve is not a scope list — it is a Supabase session. The
   * three scopes the server speaks (`openid`, `email`, `profile`) describe the
   * identity token and say nothing about the ledger, so a screen that recited
   * them would be true and useless. These words describe what the token can
   * actually reach through `/api/mcp`, which is everything RLS lets that person
   * reach themselves.
   */
  agents: {
    /** `{email}`: whose account is about to be handed over. */
    signedInAs: string;
    /** The heading over the real capability list. */
    willBeAbleTo: string;
    reads: string;
    writes: string;
    /** Said plainly, because the scope names hide it. */
    asYou: string;
    /** The one thing it can never do, worth saying on this screen. */
    neverMoves: string;
    /** Where what it reads goes: to the assistant's provider, under its own policy. */
    sharing: string;
    deny: string;
    denying: string;
    /** Shown instead of a client-supplied logo — see the page for why. */
    unverified: string;
    /** Label over the company picker on the consent screen. */
    companyLabel: string;
    /** The explicit choice that keeps the assistant to personal groups. */
    noCompany: string;
    /** Why the choice is asked. */
    companyHelp: string;
  };
  errors: {
    couldNotLoad: string;
    couldNotSignIn: string;
    passwordTooShort: string;
    passwordTooCommon: string;
    couldNotSave: string;
    offline: string;
    tooMany: string;
    tryAgain: string;
  };
  /**
   * The two screens the browser had no words for: who you are, and how somebody
   * hands you money back.
   *
   * One namespace rather than two because the phone keeps them under one — they
   * are two pages of the same row on the profile, and splitting the words would
   * be the first step towards the two clients describing the same column
   * differently.
   */
  account: {
    title: string;
    you: string;
    nameTitle: string;
    nameHint: string;
    namePlaceholder: string;
    nameSave: string;
    nameSkip: string;
    yourAccount: string;
    yourAccountHint: string;
    guestTitle: string;
    guestBody: string;
    detailsTitle: string;
    displayNameHint: string;
    countryNotSet: string;
    currencyFromCountry: string;
    addressTitle: string;
    addressHint: string;
    addressPlaceholder: string;
    signInMethodsTitle: string;
    signInMethodsBody: string;
    signInFootnote: string;
    emailAddress: string;
    alreadyAdded: string;
    notAddedYet: string;
    link: string;
    linkProvider: string;
    linked: string;
    payingTitle: string;
    howPeoplePayYou: string;
    settlesWith: string;
    handleWrong: string;
    railLinkNote: string;
    railManualNote: string;
    nothingToAdd: string;
  };
  /**
   * The six things Waves is allowed to interrupt you about, each with the
   * sentence that says what it will and will not do.
   *
   * `pushOnWeb` is the one line here with no counterpart on the phone, and it
   * is the important one: these switches decide what the *app* sends, and a
   * browser can receive none of it.
   */
  notifications: {
    title: string;
    rowHint: string;
    neverSpam: string;
    pushSection: string;
    pushOnWeb: string;
    involvesMe: string;
    involvesMeBody: string;
    companyUpdates: string;
    companyUpdatesBody: string;
    emailSection: string;
    emailAll: string;
    emailAllBody: string;
    footnote: string;
  };
}

const en: WebStrings = {
  groupsIo: groupsIoEn,
  groupsTools: groupsToolsEn,
  groupsFamily: groupsFamilyEn,
  company: companyEn,
  join: {
    linkBroken: 'This invite is not valid for a business',
    linkBrokenBody:
      'It may have expired, been turned off, or be for the personal Waves app. Ask whoever sent it for a new invite to the business.',
    opening: 'Opening the link…',
    aGroup: 'a business',
    invitedTo: "You're invited to {group}",
    splittingHere: {
      one: '{n} person is splitting costs here.',
      other: '{n} people are splitting costs here.',
    },
    companyLine: 'Your team on Waves Business',
    companyWhy:
      'Create a free account to join {group} and keep your entries between you, your manager and the owners.',
    whichOneAreYou: 'Which one are you?',
    claimNote:
      'Somebody already added these names. Picking yours keeps the expenses already filed against it.',
    someone: 'Someone',
    noneOfThese: 'None of these',
    joining: 'Joining…',
    joinGroup: 'Join {group}',
    askToJoinAs: 'Ask to join as {name}',
    waitingTitle: 'Asked',
    waitingBody:
      'Somebody who runs {group} has to confirm you are {name}. Nothing has changed in the business yet.',
    joinAsNewInstead: 'Join as someone new instead',
    signUpToJoin: 'Sign up to join',
    logIn: 'Log in',
    accountWhy:
      'Create a free account to join {group} so your expenses stay yours on every device.',
    guestUpgrade: 'Create an account to join',
    guestWhy:
      'You are using Waves Business as a guest. Create a free account to join {group}. Everything you have so far comes with you.',
    accountRequired:
      'You need an account to join this business. Sign up or log in, then open the link again.',
    removedFromGroup: 'You were removed from this business. Ask an owner for a new invite.',
    notEmployed: 'You are not marked as working here. Ask the owner to mark you as working again.',
    leftGroup: 'You left this business. Ask an owner to send you a new invite link.',
    vendorForMember:
      "You're already in this business with this account, so it can't also be the vendor's login. Ask the owner to send the vendor link to the vendor's own account.",
    backToLink: 'Back',
    takenTitle: 'This {provider} account already has a Waves account',
    takenBody: 'Switch to it and the groups you joined as a guest are joined again, as you.',
    takenLeftBehind: {
      one: 'The {n} expense you added as a guest stays with the guest.',
      other: 'The {n} expenses you added as a guest stay with the guest.',
    },
    takenLeftBehindUnknown: 'Anything you added as a guest stays with the guest.',
    takenSwitch: 'Switch to my account',
    takenStay: 'Stay as a guest',
  },
  stores: {
    googlePlay: 'Get it on Google Play',
    appStore: 'Download on the App Store',
  },
  privacy: {
    deleteRow: 'Delete account',
    deleteRowHint: 'Remove your account and personal details',
    deleteTitle: 'Delete account',
    deleteIntro:
      'This cannot be undone. Please read what it does and does not remove — the second part is the one that surprises people.',
    deleteGoesTitle: 'What is removed',
    deleteGoesBody:
      'Your name, photo, payment handle, country, language and notification settings. Your sign-in, so this account can no longer be opened. Your devices, notification history and purchases.',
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
    deleteButton: 'Delete account',
    deleteWorking: 'Deleting…',
    deleteDone: 'Your account has been deleted.',
    deleteLastOwner:
      'You are the only owner of {name}, and other people are still in it. Make someone else an owner, or delete the business, then delete your account.',
    deleteSummary: {
      one: 'You are now a former member of {n} business.',
      other: 'You are now a former member of {n} businesses.',
    },
    previewGroups: { one: 'You are in {n} business.', other: 'You are in {n} businesses.' },
    row: 'Privacy',
    rowHint: 'What is stored, and how it is kept',
    title: 'Privacy',
    intro:
      'Waves Business holds as little about you as it can and still work. This describes what that is, in plain terms.',
    controlsSection: 'Your controls',
    expandLabel: 'Read more',
    collapseLabel: 'Show less',
    supportRow: 'Privacy questions',
    supportRowHint: 'Write to us — a person answers',
    lastUpdated: 'Last updated {date}.',
    storeTitle: 'What is stored',
    storeSummary:
      'Your profile, your businesses and what is recorded in them, receipts, files and settings.',
    storeBody:
      'Your display name, and whichever of a phone number, email or sign-in identity you used. If you add them: a payment handle, so you can be paid, a country, and a postal address. The businesses you are in, and what you and your team record there: staff details, attendance, leave, wages and payments, clients, vendors, bills and estimates, tasks, expenses, files and notes. If you add them: photos of receipts and work, and the people you pick from your contacts — only the ones you tap, never your whole address book. A place you add to an expense claim goes into the claim document you make on your phone; it is not saved in the business.',
    protectTitle: 'How it is kept',
    protectSummary: 'Database rules on every read, private receipt links, scrubbed crash reports.',
    protectBody:
      'Every table is behind row-level security in the database, so a request can only ever read rows your own account is entitled to — not a filter applied by the page, but a rule the database enforces. The key this page carries can do nothing your signed-in session could not already do. Receipt images and files sit in private storage reached through short-lived signed links. Crash reports are scrubbed of email addresses, phone numbers, payment handles and keys before they leave the browser, and nothing here records your screen. In a business, what a member can see depends on the role they are given. This browser keeps your sign-in and small choices such as theme and language, not a copy of your business records.',
    servicesTitle: 'Who else touches your data',
    servicesSummary:
      'Supabase for the database, Cloudflare for photos and files, Sentry for crashes. No analytics tag, nothing sold.',
    servicesBody:
      'Waves Business runs on Supabase, which holds the database and sign-in. It shares its account system with the Waves app, so one sign-in works in both. Receipts, photos and files sit in Cloudflare R2. Crash reports and a sample of page timings go to Sentry; crash reports are scrubbed of your details before they leave the page. Sign-in codes by email go through Resend. The sign-in page can load a button from Google, and you can choose to sign in with Google or Apple. If you connect an AI assistant, it gets the business data you allow it to read, until you disconnect it. This site carries no analytics tag: there is no screen recording, no advertising identifier and no ad networks. The mobile app shows no ads either. Your data is never sold.',
    retentionTitle: 'How long we keep it',
    retentionSummary:
      'Kept while your account is open. Business records stay on without your profile.',
    retentionBody:
      "Your data stays while your account is open. You can export records or delete your account yourself, any time, from Settings. Some of what you leave behind survives deleting your account, and you should know it before you do. What you added to a business stays with that business — entries, bills, payments, attendance, notes and comments, and the images and files you added — because it is also that business's own record. Your profile name, photo, contact details and payment handles are removed, and you become an unnamed former member. A staff record the business typed about you stays with the business, and notifications and activity already written to other people can still carry the name you had at the time. And if you write an answer into the box asking why you are leaving, that answer is kept exactly as you typed it, with the link back to you removed. We also keep scrambled codes made from your email, phone number and device, so that free trials and limits cannot be restarted with a new account, and the app store's record of your subscriptions. Encrypted backups can hold deleted data for up to about 12 months. Nothing is kept for advertising.",
    choicesTitle: 'What you can do',
    choicesSummary: 'Export your records, mute anything, or delete your account.',
    choicesBody:
      'Export your records at any time and for free. The JSON file has your profile and, for each business, the entries, people, vendor accounts, leave and calendar you can see. CSV and PDF have the entries and vendor accounts only. Attendance, clients, estimates and client bills, orders, tasks, photos and files are not in any of them yet. Turn off any notification. Delete your account and the personal data in it. Export and deletion both live in Settings, and the export is offered again on the way out. Write to us with anything you want changed.',
  },
  connectedApps: {
    title: 'Connected apps',
    row: 'Connected apps',
    rowHint: 'AI assistants that can reach your account',
    intro:
      'AI assistants you have allowed to use your Waves account. Disconnect one and it loses access straight away.',
    connectedOn: 'Connected {when}',
    disconnect: 'Disconnect',
    viewOnly: 'View only',
    makeViewOnly: 'Make view only',
    allowChanges: 'Allow changes',
    confirmTitle: 'Disconnect {name}?',
    confirmBody:
      'It loses access to your Waves account straight away. You can connect it again later.',
    disconnected: '{name} disconnected.',
    couldNotDisconnect: 'Could not disconnect. Please try again.',
    emptyTitle: 'No connected apps',
    emptyBody: 'AI assistants you connect to your Waves account will show up here.',
    emptyLink: 'How to connect an assistant',
    unnamed: 'Unnamed app',
  },
  devices: {
    title: 'Devices',
    row: 'Devices',
    rowHint: 'See where you are signed in',
    intro:
      'The phones signed in to this account. A browser is not registered as a device, so this one is not listed.',
    signedOut: 'Signed out',
    lastActive: 'Last active {when}',
    signOutAll: 'Sign out everywhere else',
    signOutAllHint: 'Signs out every phone, and every other browser. This tab stays signed in.',
    signedOutAll: {
      one: 'Signed out {n} device.',
      other: 'Signed out {n} devices.',
    },
    none: 'No phones are signed in to this account.',
    historyNote: 'Showing the last three months.',
    couldNotSignOut: 'Could not sign the other devices out. Please try again.',
  },
  discovery: {
    discoveryRow: 'How people find you',
    discoveryRowHint: 'Being searched for, and what your team can see',
    discoveryTitle: 'How people find you',
    discoveryIntro:
      'Somebody who already has your number or your address can look you up on Waves. Nobody can browse for you, and no search is ever by name.',
    findTitle: 'Find someone',
    discoveryPhone: 'Find me by my phone number',
    discoveryPhoneHint:
      'Only an exact match. Turning this off does not remove you from businesses you are already in.',
    discoveryEmail: 'Find me by my email address',
    discoveryEmailHint: 'Only an exact match, and only the address on this account.',
    discoveryFootnote:
      'Somebody who found you by typing your number will see that number — they already had it.',
    visibilityTitle: 'What people you work with can see',
    visibilityGroups: 'People in my businesses can see my phone and email',
    visibilityNobody: 'Nobody can see them',
    saved: 'Saved',
  },
  feedback: {
    row: 'Send feedback',
    rowHint: 'Tell us what is wrong, or what is missing',
    title: 'Send feedback',
    hint: 'Read by a person, not a queue. Say as much or as little as you like — it helps most when it is specific.',
    placeholder: 'What happened, or what you wish it did',
    send: 'Send',
    thanks: 'Thank you — that has been received.',
    thanksBody: 'A person reads every one of these. We cannot always reply, but nothing is lost.',
    another: 'Send another',
    rating: 'How is Waves Business so far?',
    ratingHint: 'Optional',
    starLabel: { one: '{n} star', other: '{n} stars' },
    starClearHint: 'Choose it again to clear the rating',
    attachNote:
      'Which build of the web app you are on comes along, so we can reproduce what you saw. Nothing else.',
    kindGeneral: 'General',
    kindBug: 'Something is broken',
    kindIdea: 'An idea',
    couldNotSend: 'That could not be sent just now. Try again in a moment.',
  },
  licenses: {
    row: 'Open source licenses',
    title: 'Open source',
    intro:
      'Waves Business is built on open-source software. Thank you to the people who made and maintain these.',
    note: 'Each is used under its own license, kept unchanged.',
  },
  a11y: {
    skipToContent: 'Skip to content',
  },
  dash: {
    signInTitle: 'Waves Business',
    signInBody: 'Your team, wages and bills in one place.',
    continueWithGoogle: 'Continue with Google',
    continueWithApple: 'Continue with Apple',
    doorWelcome: 'Welcome to Waves Business',
    doorSub: 'Sign in with your Waves account to run your business.',
    emailLabel: 'Email',
    passwordLabel: 'Password',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    orDivider: 'or',
    emailPlaceholder: 'you@email.com',
    passwordPlaceholder: 'Password',
    passwordSignIn: 'Sign in',
    passwordSignUp: 'Create account',
    toggleToSignUp: 'New here? Create an account',
    toggleToSignIn: 'Already have an account? Sign in',
    sendMagicLink: 'Email me a sign-in code instead',
    sendingLink: 'Sending…',
    linkSentTitle: 'Check your inbox',
    linkSentBody: 'We sent a 6-digit code to {email}. Type it here.',
    codeLabel: 'Sign-in code',
    codeSubmit: 'Sign in',
    codeIncomplete: 'Type all 6 digits.',
    codeWrong: 'That code did not work. Check it, or ask for a new one.',
    codeOtherEmail: 'Use a different email',
    notAnEmail: 'That does not look like an email address.',
    signingIn: 'Signing in…',
    guestInstead: 'Or open an invite link someone shared with you.',
    signOut: 'Sign out',
    guestLabel: 'Guest',
    guestTitle: "You're browsing as a guest",
    guestBody: 'Sign in to keep your groups and add across more than one.',
    guestCta: 'Sign in',
    loading: 'Loading…',
  },
  invite: {
    title: 'Invite people',
    scanToJoin: 'Scan to join',
    copyLink: 'Copy link',
    copied: 'Copied',
    share: 'Share invite',
    reset: 'Reset link',
    resetConfirm: 'Reset the link? Every copy already shared stops working.',
    alreadyHere: { one: '{n} person already here', other: '{n} people already here' },
    trust: 'Anyone with this link can join {group}, so share it with people you trust.',
    making: 'Making the link…',
  },
  theme: {
    label: 'Appearance',
    system: 'Device',
    light: 'Light',
    dark: 'Dark',
    lightHint: 'The pale lavender canvas.',
    darkHint: 'Easier on the eyes at night.',
    currently: 'Currently {scheme}',
    systemHint: 'Follows whatever this device is set to.',
    footnote: 'With Device, Waves Business turns dark when your device does.',
  },
  receipt: {
    openOriginal: 'Open original',
    close: 'Close',
  },
  settings: {
    title: 'Settings',
    displayName: 'Name',
    currency: 'Default currency',
    country: 'Country',
    paymentHandle: 'Payment handle',
    paymentRail: 'Paid via',
    save: 'Save',
    saved: 'Saved',
    language: 'Language',
    languageBody: 'Changing this reloads the page.',
    guestTitle: 'You are a guest',
    guestBody: 'Add an email so this account can be opened on another device.',
    signOut: 'Sign out',
    onlyInApp: 'In the app',
    onlyInAppBody:
      'Scanning receipts, speaking an expense and working without a connection are in the phone app.',
    sectionAccount: 'Account',
    sectionPreferences: 'Preferences',
    sectionData: 'Data & privacy',
    sectionSecurity: 'Security',
    sectionHelp: 'Help',
    languageFootnote:
      "Your browser's language is the default, and choosing one here only changes Waves Business. Amounts and dates still follow where you are.",
  },
  unsubscribe: {
    title: 'Stop these emails?',
    body: 'This stops Waves and Waves Business emails to {address}, including sign-in alerts.',
    action: 'Stop these emails',
    working: 'Stopping…',
    doneTitle: 'Emails stopped',
    doneBody:
      'We will not send Waves or Waves Business emails to this address any more. Sign-in codes you ask for still arrive.',
    invalidTitle: 'This link does not work',
    invalidBody:
      'The link is incomplete or not valid. Open one of our emails and use the link in it again.',
    failed: 'That did not work. Check your connection and try again.',
    retry: 'Try again',
  },
  exportData: {
    json: 'Download JSON',
    row: 'Export data',
    rowHint: "Your businesses' records as a file, free",
    accountTitle: 'Export your data',
    everythingFree: 'Always free',
    explain:
      'JSON has your profile and, for each business, the entries, people, vendor accounts, leave and calendar you can see. CSV and PDF have the entries and vendor accounts only. Not in any of them yet: attendance, clients, estimates and client bills, orders, tasks, photos and files.',
    format: 'Format',
    formatJson: 'JSON (most detail)',
    formatCsv: 'CSV (spreadsheet)',
    formatPdf: 'PDF (printable)',
    whatToExport: 'What to export',
    allMyGroups: 'All my businesses',
    preparing: 'Preparing…',
    action: 'Export',
    ready: 'Export ready',
    failed: 'Could not export your data. Please try again.',
  },
  developers: {
    title: 'Developers',
    intro:
      'Build on your own Waves data: a token for a script of your own, or an application other people can connect to their accounts.',
    notConfigured: 'The developer API is not configured for this deployment.',
    notConfiguredBody:
      'Set NEXT_PUBLIC_WAVES_API_URL to the address of the Waves API, then reload this page.',
    copy: 'Copy',
    copied: 'Copied',
    copyFailed: 'Copy it by hand — the browser would not let the page do it for you.',
    permissions: 'Permissions',
    signInAgain:
      'Your Waves Business session has expired. Sign in again, then open this link once more.',
    tokens: {
      title: 'Personal access tokens',
      body: 'A token acts as you, limited to the permissions you tick. Treat one like a password and keep it out of anything you publish.',
      empty: 'You have not made a token yet.',
      name: 'What is it for?',
      namePlaceholder: 'My backup script',
      expiryDays: 'Expires after (days)',
      expiryBody: 'Leave this empty for a token that never expires.',
      create: 'Create token',
      creating: 'Creating…',
      revoke: 'Revoke',
      revoking: 'Revoking…',
      revokedTag: 'Revoked',
      expiredTag: 'Expired',
      expires: 'Expires {date}',
      neverExpires: 'No expiry',
      lastUsed: 'Last used {date}',
      neverUsed: 'Never used',
      createdTitle: 'Your new token',
      onlyOnce:
        'Copy it now. This is the only time it will ever be shown — Waves Business keeps a fingerprint of it and cannot show it to you again.',
    },
    apps: {
      title: 'Applications',
      body: 'An application asks other people for permission and then acts for them. Everyone who connects it sees the name and website you give here.',
      empty: 'You have not registered an application.',
      name: 'Name',
      namePlaceholder: 'Trip Splitter',
      description: 'What it does',
      website: 'Website',
      redirects: 'Redirect addresses',
      redirectsBody:
        'One per line. Waves Business will only ever send somebody back to an address listed here.',
      kind: 'Where does it run?',
      confidential: 'On a server, where it can keep a secret',
      publicClient: 'On a phone or in a browser, where it cannot',
      register: 'Register application',
      registering: 'Registering…',
      clientId: 'Client id',
      rotate: 'New secret',
      rotating: 'Making one…',
      enable: 'Enable',
      disable: 'Disable',
      disabledTag: 'Disabled',
      delete: 'Delete',
      deleteConfirm: 'Delete for good?',
      deleting: 'Deleting…',
      secretTitle: 'Your new client secret',
      secretOnce:
        'Copy it now. This is the only time it will ever be shown, and making another one signs nobody out — it only stops the old one working.',
      publicNote:
        'A public client has no secret. PKCE is what proves a request really came from it.',
    },
    connections: {
      title: 'Connected apps',
      body: 'Applications you have allowed to act for you. Disconnecting one revokes every token it holds.',
      empty: 'Nothing is connected to your account.',
      connected: 'Connected {date}',
      lastUsed: 'Last used {date}',
      neverUsed: 'Not used yet',
      disconnect: 'Disconnect',
      disconnecting: 'Disconnecting…',
    },
    consent: {
      title: 'Approve access',
      wants: '{app} would like to act for you',
      by: 'Registered by {owner}',
      website: 'Website',
      ableTo: 'It will be able to:',
      approve: 'Approve',
      approving: 'Approving…',
      cancel: 'Cancel',
      refused: 'Waves Business will not show this request.',
      refusedBody:
        'The application, the address it asked to be sent back to, or the permission it asked for is not what its developer registered. Nothing has been shared, and there is nothing here to approve.',
      badRequest:
        'This link is missing something Waves Business needs, so there is nothing to approve.',
      back: 'Back to developers',
    },
    scope: {
      'identity.read': 'See your name, avatar and default currency.',
      'identity.write': 'Change your profile details.',
      'groups.read': 'See your groups, who is in them and what each person is owed.',
      'groups.write': 'Create groups, rename them, and add or remove people.',
      'expenses.read': 'See the expenses in your groups.',
      'expenses.write': 'Add, edit and delete expenses in your groups.',
      'settlements.read': 'See payments recorded between you and other people.',
      'settlements.write': 'Record and confirm payments on your behalf.',
      'friends.read': 'See who you owe and who owes you, across every group.',
      'categories.read': 'See your expense categories.',
      'categories.write': 'Add, change and hide your expense categories.',
      offline_access: 'Stay connected without asking you again.',
    },
  },
  agents: {
    signedInAs: 'Signed in as {email}',
    willBeAbleTo: 'If you approve, it will be able to:',
    reads: 'Read your groups, expenses, balances and the people you split with',
    writes: 'Add expenses, create groups and record settlements',
    asYou: 'It acts as you. It can reach exactly what you can reach, and nothing else.',
    neverMoves:
      'It cannot move money. Settlements are recorded; paying stays something you do yourself.',
    sharing:
      'What it reads is received by the assistant\u2019s provider and handled under that provider\u2019s own privacy policy. You can disconnect it, or make it view only, under Connected apps in Settings.',
    deny: 'Deny',
    denying: 'Denying…',
    unverified: 'Waves Business has not verified this application.',
    companyLabel: 'Business access',
    noCompany: 'No business (personal groups only)',
    companyHelp:
      'This assistant will work in one business only. The business owner can switch it off at any time.',
  },
  errors: {
    couldNotLoad: 'Couldn’t load this. Try again in a moment.',
    couldNotSignIn: 'Could not sign in. Please try again.',
    passwordTooShort: 'Use at least 8 characters — a phrase is easier to remember than a puzzle.',
    passwordTooCommon: 'That is one of the first passwords anyone tries.',
    couldNotSave: 'That didn’t save. Try again in a moment.',
    offline: 'You appear to be offline. Check your connection and try again.',
    tooMany: 'Too many tries in a row. Wait a moment, then try again.',
    tryAgain: 'Try again',
  },
  account: {
    title: 'Your account',
    you: 'You',
    nameTitle: 'What is your name?',
    nameHint: 'Your team sees this name.',
    namePlaceholder: 'Your name',
    nameSave: 'Save',
    nameSkip: 'Skip for now',
    yourAccount: 'Your account',
    yourAccountHint: 'Your name, where you are, and the ways in',
    guestTitle: 'Guest account',
    guestBody:
      'Everything you have entered is already saved and yours. Link a Google or Apple account whenever you want to reach it from another device — it keeps this account rather than starting a new one.',
    detailsTitle: 'Your details',
    displayNameHint: 'Everyone in your businesses sees this.',
    countryNotSet: 'Not set',
    currencyFromCountry: 'Set from your country',
    addressTitle: 'Address',
    addressHint: 'Never posted to. Kept for your own records.',
    addressPlaceholder: 'Street, city, postal code',
    signInMethodsTitle: 'Ways to sign in',
    signInMethodsBody: 'Link an account and you can sign in with it next time, on any device.',
    signInFootnote:
      'Who can see your phone and email is your choice: Settings, Privacy, How people find you.',
    emailAddress: 'Email address',
    alreadyAdded: 'Already added: {value}',
    notAddedYet: 'Not added yet',
    link: 'Link',
    linkProvider: 'Link {provider}',
    linked: 'Linked',
    payingTitle: 'Paying',
    howPeoplePayYou: 'How people pay you',
    settlesWith: 'Settles with {rails}',
    handleWrong: 'That does not look like {hint}.',
    railLinkNote:
      'People paying you get a one-tap payment. Waves Business never handles the money.',
    railManualNote:
      'People paying you see this and pay from their own bank app. Waves Business never handles the money.',
    nothingToAdd: 'Nothing to add — people will record what they paid you by hand.',
  },
  notifications: {
    title: 'Notifications',
    rowHint: 'What the phone app and email tell you about',
    neverSpam: 'Waves Business does not email you about everyday entries.',
    pushSection: 'Push',
    pushOnWeb: 'These decide what the phone app sends you. Nothing is sent to this browser.',
    involvesMe: 'Invites and joining',
    involvesMeBody:
      'When you are added to a business, or someone asks to join as a person already on its list.',
    companyUpdates: 'Business updates',
    companyUpdatesBody:
      'Leave, expenses, payments, tasks, calendar and complaints in your business.',
    emailSection: 'By email',
    emailAll: 'Email me at all',
    emailAllBody:
      'When you are added to a business. Security alerts about a new sign-in arrive whatever this says.',
    footnote:
      'The phone app keeps all of these in its inbox, whether or not a notification arrived. You have one account for Waves Business and the Waves app, so these switches apply in both.',
  },
};

const ta: WebStrings = {
  groupsIo: groupsIoTa,
  groupsTools: groupsToolsTa,
  groupsFamily: groupsFamilyTa,
  company: companyTa,
  join: {
    linkBroken: 'இந்த அழைப்பு ஒரு வணிகத்திற்குச் செல்லாது',
    linkBrokenBody:
      'இது காலாவதியாகியிருக்கலாம், நிறுத்தப்பட்டிருக்கலாம் அல்லது தனிப்பட்ட Waves ஆப்பிற்கானதாக இருக்கலாம். அனுப்பியவரிடம் வணிகத்திற்கான புதிய அழைப்பைக் கேளுங்கள்.',
    opening: 'சுட்டியைத் திறக்கிறது…',
    aGroup: 'ஒரு வணிகம்',
    invitedTo: '{group} க்கு உங்களுக்கு அழைப்பு வந்துள்ளது',
    splittingHere: {
      one: '{n} நபர் இங்கே செலவுகளைப் பிரிக்கிறார்.',
      other: '{n} பேர் இங்கே செலவுகளைப் பிரிக்கிறார்கள்.',
    },
    companyLine: 'Waves Business-ல் உங்கள் குழு',
    companyWhy:
      '{group} இல் சேர இலவச கணக்கை உருவாக்குங்கள்; உங்கள் பதிவுகள் உங்களுக்கும் உங்கள் மேலாளருக்கும் உரிமையாளர்களுக்கும் மட்டுமே தெரியும்.',
    whichOneAreYou: 'நீங்கள் யார்?',
    claimNote:
      'இந்தப் பெயர்களை ஏற்கெனவே யாரோ சேர்த்துவிட்டார்கள். உங்களுடையதைத் தேர்ந்தெடுத்தால், அதற்கு எதிராக ஏற்கெனவே பதிவான செலவுகள் உங்களுடன் இருக்கும்.',
    someone: 'யாரோ',
    noneOfThese: 'இவை எதுவும் இல்லை',
    joining: 'சேர்கிறது…',
    joinGroup: '{group} இல் சேர்',
    askToJoinAs: '{name} ஆக சேர அனுமதி கேளுங்கள்',
    waitingTitle: 'கேட்கப்பட்டது',
    waitingBody:
      'நீங்கள் {name} தானா என்பதை {group} நடத்துபவர் உறுதி செய்ய வேண்டும். வணிகத்தில் இன்னும் எதுவும் மாறவில்லை.',
    joinAsNewInstead: 'புதிய நபராகச் சேருங்கள்',
    signUpToJoin: 'பதிவு செய்து சேர்',
    logIn: 'உள்நுழை',
    accountWhy:
      '{group} குழுவில் சேர இலவசக் கணக்கை உருவாக்குங்கள்; உங்கள் செலவுகள் எல்லாச் சாதனங்களிலும் உங்களுடையதாகவே இருக்கும்.',
    guestUpgrade: 'கணக்கை உருவாக்கிச் சேர்',
    guestWhy:
      'நீங்கள் Waves Business-ஐ விருந்தினராகப் பயன்படுத்துகிறீர்கள். {group} குழுவில் சேர இலவசக் கணக்கை உருவாக்குங்கள். இதுவரை உள்ள அனைத்தும் உங்களுடன் வரும்.',
    accountRequired:
      'இந்த வணிகத்தில் சேர கணக்கு தேவை. பதிவு செய்யுங்கள் அல்லது உள்நுழையுங்கள், பிறகு இணைப்பை மீண்டும் திறக்கவும்.',
    removedFromGroup: 'நீங்கள் இந்த வணிகத்திலிருந்து நீக்கப்பட்டீர்கள். புதிய அழைப்பிற்கு உரிமையாளரிடம் கேளுங்கள்.',
    notEmployed:
      'நீங்கள் இங்கு பணிபுரிபவராகக் குறிக்கப்படவில்லை. மீண்டும் பணியில் உள்ளவராகக் குறிக்க உரிமையாளரிடம் கேளுங்கள்.',
    leftGroup:
      'நீங்கள் இந்த வணிகத்திலிருந்து வெளியேறிவிட்டீர்கள். புதிய அழைப்பு இணைப்பை அனுப்ப உரிமையாளரிடம் கேளுங்கள்.',
    vendorForMember:
      'நீங்கள் இந்தக் கணக்குடன் ஏற்கனவே இந்த வணிகத்தில் உள்ளீர்கள், எனவே இது விற்பனையாளரின் உள்நுழைவாகவும் இருக்க முடியாது. விற்பனையாளரின் சொந்தக் கணக்கிற்கு இணைப்பை அனுப்ப உரிமையாளரிடம் கேளுங்கள்.',
    backToLink: 'பின்செல்',
    takenTitle: 'இந்த {provider} கணக்கில் ஏற்கெனவே Waves கணக்கு உள்ளது',
    takenBody: 'அதற்கு மாறினால், விருந்தினராகச் சேர்ந்த குழுக்களில் நீங்களாகவே மீண்டும் சேர்வீர்கள்.',
    takenLeftBehind: {
      one: 'விருந்தினராகச் சேர்த்த {n} செலவு விருந்தினரிடமே இருக்கும்.',
      other: 'விருந்தினராகச் சேர்த்த {n} செலவுகள் விருந்தினரிடமே இருக்கும்.',
    },
    takenLeftBehindUnknown: 'விருந்தினராகச் சேர்த்தவை விருந்தினரிடமே இருக்கும்.',
    takenSwitch: 'என் கணக்கிற்கு மாறு',
    takenStay: 'விருந்தினராகவே தொடர்',
  },
  stores: {
    googlePlay: 'Google Play-இல் பெறுங்கள்',
    appStore: 'App Store-இல் பதிவிறக்குங்கள்',
  },
  privacy: {
    deleteRow: 'கணக்கை நீக்கு',
    deleteRowHint: 'உங்கள் கணக்கையும் தனிப்பட்ட விவரங்களையும் நீக்கு',
    deleteTitle: 'கணக்கை நீக்கு',
    deleteIntro:
      'இதை மீட்டெடுக்க முடியாது. என்ன நீக்கப்படும், என்ன நீக்கப்படாது என்பதைப் படியுங்கள் — இரண்டாவது பகுதிதான் பலரை ஆச்சரியப்படுத்துகிறது.',
    deleteGoesTitle: 'என்ன நீக்கப்படும்',
    deleteGoesBody:
      'உங்கள் பெயர், படம், பணமுகவரி, நாடு, மொழி, அறிவிப்பு அமைப்புகள். உங்கள் உள்நுழைவு — இந்தக் கணக்கை இனி திறக்க முடியாது. உங்கள் சாதனங்கள், அறிவிப்பு வரலாறு, கொள்முதல்கள்.',
    deleteShared:
      'இந்த உள்நுழைவு தனிப்பட்ட Waves செயலிக்கும் பொதுவானது. இங்கே நீக்கினால் அங்குள்ள உங்கள் கணக்கும் தரவும் நீக்கப்படும்.',
    deleteStaysTitle: 'என்ன இருக்கும், ஏன்',
    deleteStaysBody:
      'வணிகத்தில் நீங்கள் சேர்த்தவை — பதிவுகள், பில்கள், கொடுப்பனவுகள், வருகை, குறிப்புகள், கருத்துகள், படங்கள், கோப்புகள் — அந்த வணிகத்திடமே இருக்கும், ஏனெனில் அவை அதன் பதிவும் கூட; அவற்றை நீக்கினால் அதன் கணக்கு அமைதியாக மாறிவிடும். உங்களைப் பற்றி வணிகம் எழுதிய ஊழியர் பதிவும் இருக்கும். Waves செயலியில் உங்களுக்குப் பகிர்ந்த குழுக்கள் இருந்தால், அங்குள்ள செலவுகளும் இருக்கும், ஏனெனில் யார் யாருக்குக் கடன்பட்டவர் என்பதைச் சொல்வது அவைதான். நீங்கள் பெயரில்லாத முன்னாள் உறுப்பினராகிவிடுவீர்கள்; உங்கள் சுயவிவரப் பெயர் நீக்கப்படும்.\n\nபுதிய கணக்கு மூலம் இலவசச் சோதனைகளையும் வரம்புகளையும் மீண்டும் தொடங்காமல் இருக்க, உங்கள் மின்னஞ்சல், தொலைபேசி எண், சாதனம் ஆகியவற்றிலிருந்து உருவாக்கிய மாற்றப்பட்ட குறியீடுகளையும், உங்கள் சந்தாக்கள் பற்றிய ஆப் ஸ்டோரின் பதிவையும் வைத்திருக்கிறோம். மறையாக்கம் செய்த காப்புப் பிரதிகளில் நீக்கப்பட்ட தரவு சுமார் 12 மாதங்கள் வரை இருக்கலாம்.',
    deleteExportFirst: 'முதலில் உங்கள் தரவை ஏற்றுமதி செய்யுங்கள்',
    deleteWhyLabel: 'ஏன் விலகுகிறீர்கள்? (விருப்பம்)',
    deleteWhyPlaceholder: 'தெரிந்தால் உதவும்; கணக்கு போன பிறகும் இது வைக்கப்படும்',
    deleteConfirmLabel: 'உறுதிப்படுத்த DELETE என தட்டச்சு செய்யுங்கள்',
    deleteConfirmWord: 'DELETE',
    deleteButton: 'கணக்கை நீக்கு',
    deleteWorking: 'நீக்கப்படுகிறது…',
    deleteDone: 'உங்கள் கணக்கு நீக்கப்பட்டது.',
    deleteLastOwner:
      '{name} நிறுவனத்தின் ஒரே உரிமையாளர் நீங்கள், அதில் இன்னும் மற்றவர்கள் உள்ளனர். வேறு ஒருவரை உரிமையாளராக்குங்கள் அல்லது நிறுவனத்தை நீக்குங்கள், பிறகு உங்கள் கணக்கை நீக்குங்கள்.',
    deleteSummary: {
      one: 'நீங்கள் இப்போது {n} வணிகத்தின் முன்னாள் உறுப்பினர்.',
      other: 'நீங்கள் இப்போது {n} வணிகங்களின் முன்னாள் உறுப்பினர்.',
    },
    previewGroups: {
      one: 'நீங்கள் {n} வணிகத்தில் உள்ளீர்கள்.',
      other: 'நீங்கள் {n} வணிகங்களில் உள்ளீர்கள்.',
    },
    row: 'தனியுரிமை',
    rowHint: 'என்ன சேமிக்கப்படுகிறது, எப்படி பாதுகாக்கப்படுகிறது',
    title: 'தனியுரிமை',
    intro:
      'Waves Business வேலை செய்ய எவ்வளவு தேவையோ அவ்வளவு மட்டுமே உங்களைப் பற்றி வைத்திருக்கிறது. அது என்ன என்பது இங்கே.',
    controlsSection: 'உங்கள் கட்டுப்பாடுகள்',
    expandLabel: 'மேலும் படிக்க',
    collapseLabel: 'சுருக்கு',
    supportRow: 'தனியுரிமைக் கேள்விகள்',
    supportRowHint: 'எங்களுக்கு எழுதுங்கள் — ஒரு நபர் பதிலளிப்பார்',
    lastUpdated: 'கடைசியாகப் புதுப்பிக்கப்பட்டது {date}.',
    storeTitle: 'என்ன சேமிக்கப்படுகிறது',
    storeSummary:
      'உங்கள் சுயவிவரம், உங்கள் வணிகங்கள், அவற்றில் பதிவு செய்யப்படுபவை, ரசீதுகள், கோப்புகள், அமைப்புகள்.',
    storeBody:
      'உங்கள் பெயர், நீங்கள் பயன்படுத்திய தொலைபேசி எண், மின்னஞ்சல் அல்லது உள்நுழைவு அடையாளம். நீங்கள் சேர்த்தால்: உங்களுக்குப் பணம் வர ஒரு பணப் பரிமாற்ற முகவரி, ஒரு நாடு, ஒரு அஞ்சல் முகவரி. நீங்கள் இருக்கும் வணிகங்கள், அங்கே நீங்களும் உங்கள் குழுவும் பதிவு செய்பவை: ஊழியர் விவரங்கள், வருகை, விடுப்பு, ஊதியம் மற்றும் கொடுப்பனவுகள், வாடிக்கையாளர்கள், விற்பனையாளர்கள், பில்கள் மற்றும் மதிப்பீடுகள், வேலைகள், செலவுகள், கோப்புகள், குறிப்புகள். நீங்கள் சேர்த்தால்: ரசீது மற்றும் வேலைப் படங்கள், உங்கள் தொடர்புகளிலிருந்து நீங்கள் தேர்ந்தெடுக்கும் நபர்கள் — நீங்கள் தொடுபவர்கள் மட்டும், முழு முகவரிப் புத்தகம் ஒருபோதும் இல்லை. செலவுக் கோரிக்கையில் நீங்கள் சேர்க்கும் இடம், உங்கள் தொலைபேசியில் நீங்கள் உருவாக்கும் கோரிக்கை ஆவணத்தில் மட்டும் சேரும்; வணிகத்தில் சேமிக்கப்படாது.',
    protectTitle: 'எப்படி பாதுகாக்கப்படுகிறது',
    protectSummary:
      'ஒவ்வொரு வாசிப்பிலும் தரவுத்தள விதிகள், தனிப்பட்ட ரசீது இணைப்புகள், சுத்தம் செய்யப்பட்ட பிழை அறிக்கைகள்.',
    protectBody:
      'ஒவ்வொரு அட்டவணையும் தரவுத்தளத்தின் வரிசை-நிலைப் பாதுகாப்புக்குப் பின்னால் உள்ளது; எனவே ஒரு கோரிக்கை உங்கள் கணக்குக்கு உரிமையுள்ள வரிசைகளை மட்டுமே படிக்க முடியும் — இது பக்கம் செய்யும் வடிகட்டல் அல்ல, தரவுத்தளமே நடைமுறைப்படுத்தும் விதி. இந்தப் பக்கம் கொண்டு செல்லும் திறவுகோல், உள்நுழைந்த உங்கள் அமர்வால் ஏற்கெனவே செய்ய முடியாத எதையும் செய்ய முடியாது. ரசீது படங்களும் கோப்புகளும் குறுகிய கால கையொப்ப இணைப்புகள் வழியாக மட்டும் அடையக்கூடிய தனிப்பட்ட இடத்தில் இருக்கின்றன. செயலிழப்பு அறிக்கைகள் உலாவியை விட்டு வெளியேறும் முன் மின்னஞ்சல் முகவரிகள், தொலைபேசி எண்கள், கட்டண முகவரிகள், திறவுகோல்கள் நீக்கப்படுகின்றன; இங்கே உங்கள் திரை பதிவு செய்யப்படுவதில்லை. வணிகத்தில் ஓர் உறுப்பினர் எதைப் பார்க்கலாம் என்பது அவருக்குக் கொடுக்கப்பட்ட பொறுப்பைப் பொறுத்தது. இந்த உலாவி உங்கள் உள்நுழைவையும், தோற்றம், மொழி போன்ற சிறிய விருப்பங்களையும் மட்டுமே வைத்திருக்கிறது; உங்கள் வணிகப் பதிவுகளின் நகலை அல்ல.',
    servicesTitle: 'உங்கள் தரவை வேறு யார் தொடுகிறார்கள்',
    servicesSummary:
      'தரவுத்தளத்துக்கு Supabase, படங்கள் மற்றும் கோப்புகளுக்கு Cloudflare, செயலிழப்புகளுக்கு Sentry. பகுப்பாய்வு குறியீடு இல்லை, எதுவும் விற்கப்படுவதில்லை.',
    servicesBody:
      'Waves Business, Supabase மீது இயங்குகிறது; தரவுத்தளமும் உள்நுழைவும் அங்கே உள்ளன. இதன் கணக்கு அமைப்பு Waves செயலியுடன் பகிரப்படுகிறது; அதனால் ஒரே உள்நுழைவு இரண்டிலும் செயல்படும். ரசீதுகள், படங்கள், கோப்புகள் Cloudflare R2-இல் இருக்கும். செயலிழப்பு அறிக்கைகளும், பக்க வேக அளவீடுகளின் ஒரு மாதிரியும் Sentry-க்குச் செல்கின்றன; செயலிழப்பு அறிக்கைகளிலிருந்து உங்கள் விவரங்கள் பக்கத்தை விட்டு வெளியேறும் முன் நீக்கப்படுகின்றன. மின்னஞ்சல் உள்நுழைவுக் குறியீடுகள் Resend வழியாகச் செல்கின்றன. உள்நுழைவுப் பக்கம் Google-இடமிருந்து ஒரு பொத்தானை ஏற்றலாம்; Google அல்லது Apple மூலம் உள்நுழைய நீங்கள் தேர்ந்தெடுக்கலாம். நீங்கள் ஒரு AI உதவியாளரை இணைத்தால், அதைத் துண்டிக்கும் வரை, நீங்கள் படிக்க அனுமதிக்கும் வணிகத் தரவு அதற்குக் கிடைக்கும். இந்தத் தளத்தில் பகுப்பாய்வு குறியீடு எதுவும் இல்லை: திரைப் பதிவு இல்லை, விளம்பர அடையாளம் இல்லை, விளம்பர வலையமைப்புகள் இல்லை. மொபைல் செயலியிலும் விளம்பரங்கள் இல்லை. உங்கள் தரவு ஒருபோதும் விற்கப்படுவதில்லை.',
    retentionTitle: 'எவ்வளவு காலம் வைத்திருக்கிறோம்',
    retentionSummary: 'கணக்கு திறந்திருக்கும் வரை. வணிகப் பதிவுகள் உங்கள் சுயவிவரம் இல்லாமல் தொடரும்.',
    retentionBody:
      'உங்கள் கணக்கு திறந்திருக்கும் வரை தரவு இருக்கும். அமைப்புகளில் எப்போது வேண்டுமானாலும் பதிவுகளை ஏற்றுமதி செய்யலாம் அல்லது கணக்கை நீக்கலாம். கணக்கை நீக்கிய பிறகும் நீங்கள் விட்டுச் செல்வதில் சில தொடரும்; நீக்கும் முன் அதைத் தெரிந்து கொள்ளுங்கள். வணிகத்தில் நீங்கள் சேர்த்தவை — பதிவுகள், பில்கள், கொடுப்பனவுகள், வருகை, குறிப்புகள், கருத்துகள், நீங்கள் சேர்த்த படங்கள் மற்றும் கோப்புகள் — அந்த வணிகத்திடமே இருக்கும், ஏனெனில் அவை அந்த வணிகத்தின் பதிவும் கூட. உங்கள் சுயவிவரப் பெயர், புகைப்படம், தொடர்பு விவரங்கள், பணம் பெறும் முகவரி ஆகியவை நீக்கப்படும்; நீங்கள் பெயரில்லாத முன்னாள் உறுப்பினராகிவிடுவீர்கள். உங்களைப் பற்றி வணிகம் எழுதிய ஊழியர் பதிவு அந்த வணிகத்திடம் இருக்கும்; ஏற்கெனவே மற்றவர்களுக்குச் சென்ற அறிவிப்புகளிலும் செயல்பாட்டிலும் அப்போதைய உங்கள் பெயர் இருக்கலாம். ஏன் விலகுகிறீர்கள் என்ற பெட்டியில் நீங்கள் எழுதினால், அந்தப் பதில் நீங்கள் எழுதியபடியே, உங்களுடனான தொடர்பு நீக்கப்பட்டு வைக்கப்படும். புதிய கணக்கு மூலம் இலவசச் சோதனைகளையும் வரம்புகளையும் மீண்டும் தொடங்காமல் இருக்க, உங்கள் மின்னஞ்சல், தொலைபேசி எண், சாதனம் ஆகியவற்றிலிருந்து உருவாக்கிய மாற்றப்பட்ட குறியீடுகளையும், உங்கள் சந்தாக்கள் பற்றிய ஆப் ஸ்டோரின் பதிவையும் வைத்திருக்கிறோம். மறையாக்கம் செய்த காப்புப் பிரதிகளில் நீக்கப்பட்ட தரவு சுமார் 12 மாதங்கள் வரை இருக்கலாம். விளம்பரத்திற்காக எதுவும் வைக்கப்படுவதில்லை.',
    choicesTitle: 'நீங்கள் என்ன செய்யலாம்',
    choicesSummary: 'உங்கள் பதிவுகளை ஏற்றுமதி செய்யுங்கள், அறிவிப்புகளை நிறுத்துங்கள், கணக்கை நீக்குங்கள்.',
    choicesBody:
      'உங்கள் பதிவுகளை எப்போது வேண்டுமானாலும் இலவசமாக ஏற்றுமதி செய்யலாம். JSON கோப்பில் உங்கள் சுயவிவரமும், ஒவ்வொரு வணிகத்திலும் நீங்கள் பார்க்கக்கூடிய பதிவுகள், நபர்கள், விற்பனையாளர் கணக்குகள், விடுப்பு, நாட்காட்டி ஆகியவையும் இருக்கும். CSV, PDF-இல் பதிவுகளும் விற்பனையாளர் கணக்குகளும் மட்டுமே இருக்கும். வருகை, வாடிக்கையாளர்கள், மதிப்பீடுகள், வாடிக்கையாளர் பில்கள், ஆர்டர்கள், பணிகள், படங்கள், கோப்புகள் இவை எதிலும் இன்னும் இல்லை. எந்த அறிவிப்பையும் நிறுத்தலாம். உங்கள் கணக்கையும் அதிலுள்ள தனிப்பட்ட தரவையும் நீக்கலாம். ஏற்றுமதியும் நீக்கமும் அமைப்புகளில் உள்ளன; வெளியேறும் வழியிலும் ஏற்றுமதி மீண்டும் வழங்கப்படும்.',
  },
  connectedApps: {
    title: 'இணைக்கப்பட்ட செயலிகள்',
    row: 'இணைக்கப்பட்ட செயலிகள்',
    rowHint: 'உங்கள் கணக்கை அணுகக்கூடிய AI உதவியாளர்கள்',
    intro:
      'உங்கள் Waves கணக்கைப் பயன்படுத்த நீங்கள் அனுமதித்த AI உதவியாளர்கள். ஒன்றைத் துண்டித்தால் அதன் அணுகல் உடனே நின்றுவிடும்.',
    connectedOn: 'இணைத்த நாள்: {when}',
    disconnect: 'துண்டி',
    viewOnly: 'பார்க்க மட்டும்',
    makeViewOnly: 'பார்க்க மட்டும் ஆக்கு',
    allowChanges: 'மாற்றங்களை அனுமதி',
    confirmTitle: '{name}-ஐத் துண்டிக்கவா?',
    confirmBody: 'இது உங்கள் Waves கணக்கை அணுகுவது உடனே நின்றுவிடும். பிறகு மீண்டும் இணைக்கலாம்.',
    disconnected: '{name} துண்டிக்கப்பட்டது.',
    couldNotDisconnect: 'துண்டிக்க முடியவில்லை. மீண்டும் முயலவும்.',
    emptyTitle: 'இணைக்கப்பட்ட செயலிகள் இல்லை',
    emptyBody: 'உங்கள் Waves கணக்குடன் நீங்கள் இணைக்கும் AI உதவியாளர்கள் இங்கே தோன்றும்.',
    emptyLink: 'உதவியாளரை இணைப்பது எப்படி',
    unnamed: 'பெயரில்லாத செயலி',
  },
  devices: {
    title: 'சாதனங்கள்',
    row: 'சாதனங்கள்',
    rowHint: 'எங்கு உள்நுழைந்துள்ளீர்கள் என்பதைப் பார்க்கவும்',
    intro:
      'இந்தக் கணக்கில் உள்நுழைந்துள்ள தொலைபேசிகள். உலாவி ஒரு சாதனமாகப் பதிவு செய்யப்படுவதில்லை, எனவே இது பட்டியலில் இல்லை.',
    signedOut: 'வெளியேற்றப்பட்டது',
    lastActive: 'கடைசியாகச் செயலில் {when}',
    signOutAll: 'மற்ற எல்லா இடங்களிலும் வெளியேறு',
    signOutAllHint:
      'ஒவ்வொரு தொலைபேசியிலும், மற்ற ஒவ்வொரு உலாவியிலும் வெளியேற்றும். இந்தத் தாவல் உள்நுழைந்தே இருக்கும்.',
    signedOutAll: {
      one: '{n} சாதனத்தில் வெளியேற்றப்பட்டது.',
      other: '{n} சாதனங்களில் வெளியேற்றப்பட்டது.',
    },
    none: 'இந்தக் கணக்கில் எந்தத் தொலைபேசியும் உள்நுழையவில்லை.',
    historyNote: 'கடந்த மூன்று மாதங்கள் காட்டப்படுகின்றன.',
    couldNotSignOut: 'மற்ற சாதனங்களை வெளியேற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
  },
  discovery: {
    discoveryRow: 'மற்றவர்கள் உங்களை எப்படிக் கண்டறிவார்கள்',
    discoveryRowHint: 'உங்களைத் தேடுவது, உங்கள் குழுவினர் பார்ப்பது',
    discoveryTitle: 'மற்றவர்கள் உங்களை எப்படிக் கண்டறிவார்கள்',
    discoveryIntro:
      'உங்கள் எண்ணையோ முகவரியையோ ஏற்கனவே வைத்திருப்பவர் உங்களை Waves-இல் தேட முடியும். யாரும் உங்களைத் தேடி உலவ முடியாது; பெயரால் தேடுவது என்பது ஒருபோதும் இல்லை.',
    findTitle: 'ஒருவரைத் தேடுங்கள்',
    discoveryPhone: 'என் தொலைபேசி எண்ணால் என்னைக் கண்டறியலாம்',
    discoveryPhoneHint:
      'சரியான பொருத்தம் மட்டுமே. இதை அணைத்தால், நீங்கள் ஏற்கனவே இருக்கும் வணிகங்களிலிருந்து நீக்கப்பட மாட்டீர்கள்.',
    discoveryEmail: 'என் மின்னஞ்சல் முகவரியால் என்னைக் கண்டறியலாம்',
    discoveryEmailHint: 'சரியான பொருத்தம் மட்டுமே, இந்தக் கணக்கின் முகவரி மட்டுமே.',
    discoveryFootnote:
      'உங்கள் எண்ணைத் தட்டச்சு செய்து உங்களைக் கண்டறிந்தவர் அந்த எண்ணைப் பார்ப்பார் — அது ஏற்கனவே அவரிடம் இருந்தது.',
    visibilityTitle: 'உங்களுடன் வேலை செய்பவர்கள் பார்ப்பது',
    visibilityGroups: 'என் வணிகங்களில் உள்ளவர்கள் என் எண்ணையும் மின்னஞ்சலையும் பார்க்கலாம்',
    visibilityNobody: 'யாரும் பார்க்க முடியாது',
    saved: 'சேமிக்கப்பட்டது',
  },
  feedback: {
    row: 'கருத்து அனுப்பு',
    rowHint: 'என்ன தவறு, அல்லது என்ன இல்லை என்று ச்சோல்லுங்கள்',
    title: 'கருத்து அனுப்பு',
    hint: 'ஒரு நபரால் படிக்கப்படும். எவ்வளவு வேண்டுமானாலும் எழுதலாம் — குறிப்பிட்டதாக இருந்தால் அதிகம் உதவும்.',
    placeholder: 'என்ன நடந்தது, அல்லது என்ன இருக்க வேண்டும் என நினைக்கிறீர்கள்',
    send: 'அனுப்பு',
    thanks: 'நன்றி — கிடைத்துவிட்டது.',
    thanksBody:
      'ஒவ்வொன்றையும் ஒரு நபர் படிக்கிறார். எப்போதும் பதில் தர முடியாது, ஆனால் எதுவும் தொலைந்து போகாது.',
    another: 'இன்னொன்று அனுப்பு',
    rating: 'Waves Business இதுவரை எப்படி இருக்கிறது?',
    ratingHint: 'விருப்பம்',
    starLabel: { one: '{n} நட்சத்திரம்', other: '{n} நட்சத்திரங்கள்' },
    starClearHint: 'மதிப்பீட்டை அழிக்க மீண்டும் தேர்ந்தெடுக்கவும்',
    attachNote: 'நீங்கள் பார்ததை மீண்டும் உருவாக்க, இணைய ஆப்பின் பதிப்பு உடன் வரும். வேறு எதுவும் இல்லை.',
    kindGeneral: 'பொது',
    kindBug: 'ஏதோ வேலை செய்யவில்லை',
    kindIdea: 'ஒரு யோசனை',
    couldNotSend: 'அதை இப்போது அனுப்ப முடியவில்லை. கொஞ்சம் கழித்து மீண்டும் முயற்சிக்கவும்.',
  },
  licenses: {
    row: 'திறந்த மூல உரிமங்கள்',
    title: 'திறந்த மூலம்',
    intro: 'Waves Business திறந்த மூல மென்பொருளால் கட்டப்பட்டது. இவற்றை உருவாக்கிப் பராமரிப்பவர்களுக்கு நன்றி.',
    note: 'ஒவ்வொன்றும் அதன் சொந்த உரிமத்தின் கீழ், மாற்றமின்றிப் பயன்படுத்தப்படுகிறது.',
  },
  a11y: {
    skipToContent: 'உள்ளடக்கத்திற்குச் செல்',
  },
  dash: {
    signInTitle: 'Waves Business',
    signInBody: 'உங்கள் குழு, சம்பளம், பில்கள் எல்லாம் ஒரே இடத்தில்.',
    continueWithGoogle: 'Google மூலம் தொடரவும்',
    continueWithApple: 'Apple மூலம் தொடரவும்',
    doorWelcome: 'Waves Business-க்கு வருக',
    doorSub: 'உங்கள் வணிகத்தை நடத்த உங்கள் Waves கணக்கால் உள்நுழையவும்.',
    emailLabel: 'மின்னஞ்சல்',
    passwordLabel: 'கடவுச்சொல்',
    showPassword: 'கடவுச்சொல்லைக் காட்டு',
    hidePassword: 'கடவுச்சொல்லை மறை',
    orDivider: 'அல்லது',
    emailPlaceholder: 'you@email.com',
    passwordPlaceholder: 'கடவுச்சொல்',
    passwordSignIn: 'உள்நுழை',
    passwordSignUp: 'கணக்கை உருவாக்கு',
    toggleToSignUp: 'புதியவரா? கணக்கை உருவாக்குங்கள்',
    toggleToSignIn: 'ஏற்கனவே கணக்கு உள்ளதா? உள்நுழையுங்கள்',
    sendMagicLink: 'அதற்குப் பதிலாக உள்நுழைவுக் குறியீட்டை மின்னஞ்சலில் அனுப்பு',
    sendingLink: 'அனுப்புகிறது…',
    linkSentTitle: 'உங்கள் இன்பாக்ஸைப் பாருங்கள்',
    linkSentBody: '{email} க்கு 6 இலக்கக் குறியீட்டை அனுப்பியுள்ளோம். அதை இங்கே உள்ளிடவும்.',
    codeLabel: 'உள்நுழைவுக் குறியீடு',
    codeSubmit: 'உள்நுழை',
    codeIncomplete: '6 இலக்கங்களையும் உள்ளிடவும்.',
    codeWrong: 'அந்தக் குறியீடு வேலை செய்யவில்லை. சரிபாருங்கள், அல்லது புதியதைக் கேளுங்கள்.',
    codeOtherEmail: 'வேறு மின்னஞ்சலைப் பயன்படுத்து',
    notAnEmail: 'அது மின்னஞ்சல் முகவரி போலத் தெரியவில்லை.',
    signingIn: 'உள்நுழைகிறது…',
    guestInstead: 'அல்லது யாராவது பகிர்ந்த அழைப்புச் சுட்டியைத் திறக்கவும்.',
    signOut: 'வெளியேறு',
    guestLabel: 'விருந்தினர்',
    guestTitle: 'நீங்கள் விருந்தினராக உலாவுகிறீர்கள்',
    guestBody: 'உங்கள் குழுக்களை வைத்திருக்கவும், ஒன்றுக்கு மேற்பட்டவற்றில் சேர்க்கவும் உள்நுழையவும்.',
    guestCta: 'உள்நுழை',
    loading: 'ஏற்றுகிறது…',
  },
  invite: {
    title: 'ஆட்களை அழை',
    scanToJoin: 'ஸ்கேன் செய்து சேரவும்',
    copyLink: 'இணைப்பை நகலெடு',
    copied: 'நகலெடுக்கப்பட்டது',
    share: 'அழைப்பைப் பகிர்',
    reset: 'இணைப்பை மீட்டமை',
    resetConfirm: 'இணைப்பை மீட்டமைக்கவா? ஏற்கனவே பகிர்ந்த நகல்கள் வேலை செய்யாது.',
    alreadyHere: { one: '{n} பேர் ஏற்கனவே இங்கே', other: '{n} பேர் ஏற்கனவே இங்கே' },
    trust: 'இந்த இணைப்பு உள்ள யாரும் {group} இல் சேரலாம், நம்பிக்கையானவர்களுடன் மட்டும் பகிரவும்.',
    making: 'இணைப்பு உருவாக்கப்படுகிறது…',
  },
  theme: {
    label: 'தோற்றம்',
    system: 'சாதனம்',
    light: 'வெளிச்சம்',
    dark: 'இருள்',
    lightHint: 'வெளிர் லாவெண்டர் திரை.',
    darkHint: 'இரவில் கண்களுக்கு எளிது.',
    currently: 'தற்போது {scheme}',
    systemHint: 'இந்தச் சாதனம் எதற்கு அமைக்கப்பட்டுள்ளதோ அதையே பின்பற்றும்.',
    footnote: 'சாதனத்தைப் பின்பற்றினால், சாதனம் இருளும்போது Waves Business-உம் இருளும்.',
  },
  receipt: {
    openOriginal: 'மூலப் படத்தைத் திற',
    close: 'மூடு',
  },
  settings: {
    title: 'அமைப்புகள்',
    displayName: 'பெயர்',
    currency: 'இயல்பு நாணயம்',
    country: 'நாடு',
    paymentHandle: 'பணம் பெறும் முகவரி',
    paymentRail: 'எதன் மூலம் பணம்',
    save: 'சேமி',
    saved: 'சேமிக்கப்பட்டது',
    language: 'மொழி',
    languageBody: 'இதை மாற்றினால் பக்கம் மீண்டும் ஏற்றப்படும்.',
    guestTitle: 'நீங்கள் விருந்தினர்',
    guestBody: 'மற்றொரு சாதனத்தில் திறக்க மின்னஞ்சலைச் சேர்க்கவும்.',
    signOut: 'வெளியேறு',
    onlyInApp: 'செயலியில்',
    onlyInAppBody: 'ரசீது ஸ்கேன், குரலில் செலவு, இணையம் இல்லாமல் வேலை — இவை போன் செயலியில்.',
    sectionAccount: 'கணக்கு',
    sectionPreferences: 'விருப்பங்கள்',
    sectionData: 'தரவு & தனியுரிமை',
    sectionSecurity: 'பாதுகாப்பு',
    sectionHelp: 'உதவி',
    languageFootnote:
      'உங்கள் உலாவியின் மொழியே இயல்புநிலை; இங்கே தேர்ந்தெடுப்பது Waves Business-ஐ மட்டுமே மாற்றும். தொகைகளும் தேதிகளும் நீங்கள் இருக்கும் இடத்தையே பின்பற்றும்.',
  },
  unsubscribe: {
    title: 'இந்த மின்னஞ்சல்களை நிறுத்தவா?',
    body: '{address} முகவரிக்கு வரும் Waves, Waves Business மின்னஞ்சல்கள், உள்நுழைவு எச்சரிக்கைகள் உட்பட, நிறுத்தப்படும்.',
    action: 'மின்னஞ்சல்களை நிறுத்து',
    working: 'நிறுத்துகிறது…',
    doneTitle: 'மின்னஞ்சல்கள் நிறுத்தப்பட்டன',
    doneBody:
      'இந்த முகவரிக்கு இனி Waves அல்லது Waves Business மின்னஞ்சல்களை அனுப்ப மாட்டோம். நீங்கள் கேட்கும் உள்நுழைவுக் குறியீடுகள் தொடர்ந்து வரும்.',
    invalidTitle: 'இந்த இணைப்பு வேலை செய்யவில்லை',
    invalidBody:
      'இணைப்பு முழுமையாக இல்லை அல்லது செல்லுபடியாகாது. எங்கள் மின்னஞ்சல் ஒன்றைத் திறந்து அதிலுள்ள இணைப்பை மீண்டும் பயன்படுத்தவும்.',
    failed: 'அது நடக்கவில்லை. இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயலவும்.',
    retry: 'மீண்டும் முயல்',
  },
  exportData: {
    json: 'JSON பதிவிறக்கு',
    row: 'தரவை ஏற்றுமதி செய்',
    rowHint: 'உங்கள் வணிகங்களின் பதிவுகள் ஒரு கோப்பாக, இலவசம்',
    accountTitle: 'உங்கள் தரவை ஏற்றுமதி செய்',
    everythingFree: 'எப்போதும் இலவசம்',
    explain:
      'JSON-இல் உங்கள் சுயவிவரமும், ஒவ்வொரு வணிகத்திலும் நீங்கள் பார்க்கக்கூடிய பதிவுகள், நபர்கள், விற்பனையாளர் கணக்குகள், விடுப்பு, நாட்காட்டி ஆகியவையும் இருக்கும். CSV, PDF-இல் பதிவுகளும் விற்பனையாளர் கணக்குகளும் மட்டுமே இருக்கும். இவை எதிலும் இன்னும் இல்லாதவை: வருகை, வாடிக்கையாளர்கள், மதிப்பீடுகள், வாடிக்கையாளர் பில்கள், ஆர்டர்கள், பணிகள், படங்கள், கோப்புகள்.',
    format: 'வடிவம்',
    formatJson: 'JSON (அதிக விவரம்)',
    formatCsv: 'CSV (விரிதாள்)',
    formatPdf: 'PDF (அச்சிடக்கூடியது)',
    whatToExport: 'எதை ஏற்றுமதி செய்ய',
    allMyGroups: 'என் வணிகங்கள் அனைத்தும்',
    preparing: 'தயாராகிறது…',
    action: 'ஏற்றுமதி',
    ready: 'ஏற்றுமதி தயார்',
    failed: 'உங்கள் தரவை ஏற்றுமதி செய்ய முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
  },
  developers: {
    title: 'உருவாக்குநர்கள்',
    intro:
      'உங்கள் Waves தரவின் மீது கட்டமையுங்கள்: உங்கள் சொந்த ஸ்கிரிப்ட்டுக்கு ஒரு டோக்கன், அல்லது மற்றவர்கள் தங்கள் கணக்குகளுடன் இணைக்கக்கூடிய ஒரு செயலி.',
    notConfigured: 'இந்த நிறுவலில் டெவலப்பர் API அமைக்கப்படவில்லை.',
    notConfiguredBody:
      'NEXT_PUBLIC_WAVES_API_URL-ஐ Waves API முகவரிக்கு அமைத்து, இந்தப் பக்கத்தை மீண்டும் ஏற்றவும்.',
    copy: 'நகலெடு',
    copied: 'நகலெடுக்கப்பட்டது',
    copyFailed: 'கையால் நகலெடுக்கவும் — உலாவி இந்தப் பக்கத்தை அதைச் செய்ய அனுமதிக்கவில்லை.',
    permissions: 'அனுமதிகள்',
    signInAgain:
      'உங்கள் Waves Business அமர்வு காலாவதியாகிவிட்டது. மீண்டும் உள்நுழைந்து, இந்த இணைப்பை மறுபடியும் திறக்கவும்.',
    tokens: {
      title: 'தனிப்பட்ட அணுகல் டோக்கன்கள்',
      body: 'ஒரு டோக்கன் உங்களைப் போலவே செயல்படும், நீங்கள் தேர்ந்தெடுத்த அனுமதிகளுக்கு மட்டும். அதைக் கடவுச்சொல்லாகக் கருதி, வெளியிடும் எதிலும் சேர்க்க வேண்டாம்.',
      empty: 'நீங்கள் இன்னும் எந்த டோக்கனையும் உருவாக்கவில்லை.',
      name: 'இது எதற்காக?',
      namePlaceholder: 'என் காப்புப்பிரதி ஸ்கிரிப்ட்',
      expiryDays: 'எத்தனை நாட்களில் காலாவதி',
      expiryBody: 'காலாவதியாகாத டோக்கனுக்கு இதைக் காலியாக விடவும்.',
      create: 'டோக்கனை உருவாக்கு',
      creating: 'உருவாக்குகிறது…',
      revoke: 'ரத்து செய்',
      revoking: 'ரத்து செய்கிறது…',
      revokedTag: 'ரத்து செய்யப்பட்டது',
      expiredTag: 'காலாவதியானது',
      expires: '{date} அன்று காலாவதியாகும்',
      neverExpires: 'காலாவதி இல்லை',
      lastUsed: 'கடைசியாக {date} அன்று பயன்படுத்தப்பட்டது',
      neverUsed: 'பயன்படுத்தப்படவில்லை',
      createdTitle: 'உங்கள் புதிய டோக்கன்',
      onlyOnce:
        'இப்போதே நகலெடுக்கவும். இது காட்டப்படும் ஒரே தருணம் இதுதான் — Waves Business அதன் கைரேகையை மட்டுமே வைத்திருப்பதால் மீண்டும் காட்ட முடியாது.',
    },
    apps: {
      title: 'செயலிகள்',
      body: 'ஒரு செயலி மற்றவர்களிடம் அனுமதி கேட்டு அவர்களுக்காகச் செயல்படுகிறது. இணைக்கும் ஒவ்வொருவரும் நீங்கள் இங்கே தரும் பெயரையும் இணையதளத்தையும் பார்ப்பார்கள்.',
      empty: 'நீங்கள் எந்தச் செயலியையும் பதிவு செய்யவில்லை.',
      name: 'பெயர்',
      namePlaceholder: 'பயணப் பங்கீடு',
      description: 'இது என்ன செய்கிறது',
      website: 'இணையதளம்',
      redirects: 'திருப்பியனுப்பும் முகவரிகள்',
      redirectsBody:
        'ஒரு வரிக்கு ஒன்று. இங்கே பட்டியலிடப்பட்ட முகவரிக்கு மட்டுமே Waves Business ஒருவரைத் திருப்பி அனுப்பும்.',
      kind: 'இது எங்கே இயங்குகிறது?',
      confidential: 'ரகசியத்தைக் காக்கக்கூடிய ஒரு சேவையகத்தில்',
      publicClient: 'தொலைபேசியிலோ உலாவியிலோ, அங்கே காக்க முடியாது',
      register: 'செயலியைப் பதிவு செய்',
      registering: 'பதிவு செய்கிறது…',
      clientId: 'கிளையண்ட் ஐடி',
      rotate: 'புதிய ரகசியம்',
      rotating: 'உருவாக்குகிறது…',
      enable: 'இயக்கு',
      disable: 'முடக்கு',
      disabledTag: 'முடக்கப்பட்டது',
      delete: 'நீக்கு',
      deleteConfirm: 'நிரந்தரமாக நீக்கவா?',
      deleting: 'நீக்குகிறது…',
      secretTitle: 'உங்கள் புதிய கிளையண்ட் ரகசியம்',
      secretOnce:
        'இப்போதே நகலெடுக்கவும். இது காட்டப்படும் ஒரே தருணம் இதுதான்; புதியது ஒன்றை உருவாக்குவது யாரையும் வெளியேற்றாது — பழையது வேலை செய்வதை மட்டும் நிறுத்தும்.',
      publicNote:
        'பொதுக் கிளையண்டுக்கு ரகசியம் இல்லை. கோரிக்கை அதிலிருந்துதான் வந்தது என்பதை PKCE நிரூபிக்கிறது.',
    },
    connections: {
      title: 'இணைக்கப்பட்ட செயலிகள்',
      body: 'உங்களுக்காகச் செயல்பட நீங்கள் அனுமதித்த செயலிகள். ஒன்றைத் துண்டித்தால் அது வைத்திருக்கும் எல்லா டோக்கன்களும் ரத்தாகும்.',
      empty: 'உங்கள் கணக்குடன் எதுவும் இணைக்கப்படவில்லை.',
      connected: '{date} அன்று இணைக்கப்பட்டது',
      lastUsed: 'கடைசியாக {date} அன்று பயன்படுத்தப்பட்டது',
      neverUsed: 'இன்னும் பயன்படுத்தப்படவில்லை',
      disconnect: 'துண்டி',
      disconnecting: 'துண்டிக்கிறது…',
    },
    consent: {
      title: 'அணுகலை அனுமதி',
      wants: '{app} உங்களுக்காகச் செயல்பட விரும்புகிறது',
      by: '{owner} பதிவு செய்தது',
      website: 'இணையதளம்',
      ableTo: 'இது செய்யக்கூடியவை:',
      approve: 'அனுமதி',
      approving: 'அனுமதிக்கிறது…',
      cancel: 'ரத்து',
      refused: 'இந்தக் கோரிக்கையை Waves Business காட்டாது.',
      refusedBody:
        'செயலி, அது திரும்பக் கேட்ட முகவரி, அல்லது அது கேட்ட அனுமதி — இவற்றில் ஏதோ ஒன்று அதன் உருவாக்குநர் பதிவு செய்ததோடு ஒத்துப்போகவில்லை. எதுவும் பகிரப்படவில்லை; இங்கே அனுமதிக்க எதுவும் இல்லை.',
      badRequest: 'இந்த இணைப்பில் Waves Business-க்குத் தேவையான ஒன்று இல்லை, எனவே அனுமதிக்க எதுவும் இல்லை.',
      back: 'உருவாக்குநர்கள் பக்கத்திற்குத் திரும்பு',
    },
    scope: {
      'identity.read': 'உங்கள் பெயர், படம், இயல்பு நாணயத்தைப் பார்க்கும்.',
      'identity.write': 'உங்கள் சுயவிவரத்தை மாற்றும்.',
      'groups.read': 'உங்கள் குழுக்கள், அவற்றில் உள்ளவர்கள், யாருக்கு எவ்வளவு என்பதைப் பார்க்கும்.',
      'groups.write': 'குழுக்களை உருவாக்கும், பெயர் மாற்றும், ஆட்களைச் சேர்க்கும் அல்லது நீக்கும்.',
      'expenses.read': 'உங்கள் குழுக்களின் செலவுகளைப் பார்க்கும்.',
      'expenses.write': 'உங்கள் குழுக்களில் செலவுகளைச் சேர்க்கும், திருத்தும், நீக்கும்.',
      'settlements.read': 'உங்களுக்கும் மற்றவர்களுக்கும் இடையே பதிவான பணப் பரிமாற்றங்களைப் பார்க்கும்.',
      'settlements.write': 'உங்கள் சார்பாகப் பணப் பரிமாற்றங்களைப் பதிவு செய்யும், உறுதிப்படுத்தும்.',
      'friends.read':
        'எல்லாக் குழுக்களிலும் நீங்கள் யாருக்குத் தர வேண்டும், யார் உங்களுக்குத் தர வேண்டும் என்பதைப் பார்க்கும்.',
      'categories.read': 'உங்கள் செலவு வகைகளைப் பார்க்கும்.',
      'categories.write': 'உங்கள் செலவு வகைகளைச் சேர்க்கும், மாற்றும், மறைக்கும்.',
      offline_access: 'மீண்டும் கேட்காமல் இணைந்திருக்கும்.',
    },
  },
  agents: {
    signedInAs: '{email} என உள்நுழைந்துள்ளீர்கள்',
    willBeAbleTo: 'நீங்கள் ஒப்புதல் அளித்தால், இதனால் முடியும்:',
    reads: 'உங்கள் குழுக்கள், செலவுகள், இருப்புகள் மற்றும் நீங்கள் பங்கிடுபவர்களைப் படிக்க',
    writes: 'செலவுகளைச் சேர்க்க, குழுக்களை உருவாக்க, தீர்வுகளைப் பதிவு செய்ய',
    asYou: 'இது உங்களாகவே செயல்படுகிறது. நீங்கள் அணுகக்கூடியதை மட்டுமே அணுக முடியும், வேறு எதுவும் இல்லை.',
    neverMoves:
      'இது பணத்தை அனுப்ப முடியாது. தீர்வுகள் பதிவு செய்யப்படுகின்றன; பணம் செலுத்துவது நீங்கள் செய்வதாகவே இருக்கும்.',
    sharing:
      'இது படிப்பதை அந்த உதவியாளரின் வழங்குநர் பெறுகிறார்; அது அவர்களின் சொந்த தனியுரிமைக் கொள்கையின் கீழ் கையாளப்படும். அமைப்புகளில் இணைந்த செயலிகள் பகுதியில் இதைத் துண்டிக்கலாம் அல்லது பார்வை மட்டும் ஆக்கலாம்.',
    deny: 'மறு',
    denying: 'மறுக்கிறது…',
    unverified: 'இந்தப் பயன்பாட்டை Waves Business சரிபார்க்கவில்லை.',
    companyLabel: 'வணிக அணுகல்',
    noCompany: 'வணிகம் வேண்டாம் (தனிப்பட்ட குழுக்கள் மட்டும்)',
    companyHelp:
      'இந்த உதவியாளர் ஒரே ஒரு வணிகத்தில் மட்டுமே செயல்படும். வணிக உரிமையாளர் எப்போது வேண்டுமானாலும் இதை நிறுத்தலாம்.',
  },
  errors: {
    couldNotLoad: 'இதை ஏற்ற முடியவில்லை. சிறிது நேரத்தில் மீண்டும் முயலவும்.',
    couldNotSignIn: 'உள்நுழைய முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
    passwordTooShort: 'குறைந்தது 8 எழுத்துகள் இருக்கட்டும் — புதிரை விட ஒரு சொற்றொடர் நினைவில் நிற்கும்.',
    passwordTooCommon: 'இது யாரும் முதலில் முயற்சிக்கும் கடவுச்சொற்களில் ஒன்று.',
    couldNotSave: 'இது சேமிக்கப்படவில்லை. சிறிது நேரத்தில் மீண்டும் முயலவும்.',
    offline: 'நீங்கள் இணைப்பில் இல்லை போலும். இணைப்பைச் சரிபார்த்து மீண்டும் முயலவும்.',
    tooMany: 'தொடர்ச்சியாக அதிக முயற்சிகள். சிறிது காத்திருந்து மீண்டும் முயலவும்.',
    tryAgain: 'மீண்டும் முயலவும்',
  },
  account: {
    title: 'உங்கள் கணக்கு',
    you: 'நீங்கள்',
    nameTitle: 'உங்கள் பெயர் என்ன?',
    nameHint: 'உங்கள் குழுவினர் இந்தப் பெயரைப் பார்ப்பார்கள்.',
    namePlaceholder: 'உங்கள் பெயர்',
    nameSave: 'சேமி',
    nameSkip: 'இப்போது வேண்டாம்',
    yourAccount: 'உங்கள் கணக்கு',
    yourAccountHint: 'உங்கள் பெயர், நீங்கள் இருக்கும் இடம், உள்ளே வரும் வழிகள்',
    guestTitle: 'விருந்தினர் கணக்கு',
    guestBody:
      'நீங்கள் சேர்த்தவை அனைத்தும் ஏற்கனவே சேமிக்கப்பட்டு உங்களுடையவை. வேறு சாதனத்திலிருந்து அணுக விரும்பும்போது Google அல்லது Apple கணக்கை இணைக்கவும் — புதிய கணக்கு தொடங்காமல் இதே கணக்கு தொடரும்.',
    detailsTitle: 'உங்கள் விவரங்கள்',
    displayNameHint: 'உங்கள் வணிகங்களில் உள்ள அனைவரும் இதைப் பார்ப்பார்கள்.',
    countryNotSet: 'அமைக்கப்படவில்லை',
    currencyFromCountry: 'உங்கள் நாட்டிலிருந்து அமைக்கப்படுகிறது',
    addressTitle: 'முகவரி',
    addressHint: 'இதற்கு எதுவும் அனுப்பப்படாது. உங்கள் பதிவுக்காக மட்டும்.',
    addressPlaceholder: 'தெரு, நகரம், அஞ்சல் குறியீடு',
    signInMethodsTitle: 'உள்நுழையும் வழிகள்',
    signInMethodsBody: 'ஒரு கணக்கை இணைத்தால், அடுத்த முறை எந்தச் சாதனத்திலும் அதைக் கொண்டு உள்நுழையலாம்.',
    signInFootnote:
      'உங்கள் எண்ணையும் மின்னஞ்சலையும் யார் பார்க்கலாம் என்பது உங்கள் விருப்பம்: அமைப்புகள், தனியுரிமை, மக்கள் உங்களைக் கண்டறிவது.',
    emailAddress: 'மின்னஞ்சல் முகவரி',
    alreadyAdded: 'ஏற்கனவே சேர்க்கப்பட்டது: {value}',
    notAddedYet: 'இன்னும் சேர்க்கப்படவில்லை',
    link: 'இணை',
    linkProvider: '{provider} ஐ இணை',
    linked: 'இணைக்கப்பட்டது',
    payingTitle: 'பணம் பெற',
    howPeoplePayYou: 'உங்களுக்கு எப்படிப் பணம் தருவது',
    settlesWith: '{rails} மூலம் தீர்க்கப்படும்',
    handleWrong: 'இது {hint} போல் தெரியவில்லை.',
    railLinkNote:
      'உங்களுக்குப் பணம் தருபவர்கள் ஒரே தட்டில் அனுப்ப முடியும். Waves Business பணத்தைக் கையாள்வதே இல்லை.',
    railManualNote:
      'உங்களுக்குப் பணம் தருபவர்கள் இதைப் பார்த்து தங்கள் வங்கி ஆப்பிலிருந்து அனுப்புவார்கள். Waves Business பணத்தைக் கையாள்வதே இல்லை.',
    nothingToAdd: 'சேர்க்க ஒன்றுமில்லை — கொடுத்ததை மற்றவர்கள் கையால் பதிவு செய்வார்கள்.',
  },
  notifications: {
    title: 'அறிவிப்புகள்',
    rowHint: 'போன் செயலியும் மின்னஞ்சலும் எதைப் பற்றிச் சொல்லும்',
    neverSpam: 'அன்றாடப் பதிவுகள் குறித்து Waves Business உங்களுக்கு மின்னஞ்சல் அனுப்பாது.',
    pushSection: 'அறிவிப்பு',
    pushOnWeb:
      'போன் செயலி உங்களுக்கு என்ன அனுப்பும் என்பதை இவை தீர்மானிக்கும். இந்த உலாவிக்கு எதுவும் அனுப்பப்படாது.',
    involvesMe: 'அழைப்புகளும் சேர்வதும்',
    involvesMeBody:
      'நீங்கள் ஒரு வணிகத்தில் சேர்க்கப்படும்போது, அல்லது பட்டியலில் உள்ள ஒருவராகச் சேர யாராவது கேட்கும்போது.',
    companyUpdates: 'வணிக அறிவிப்புகள்',
    companyUpdatesBody: 'உங்கள் வணிகத்தின் விடுப்பு, செலவு, கட்டணம், பணிகள், நாட்காட்டி, புகார்கள்.',
    emailSection: 'மின்னஞ்சல் வழியாக',
    emailAll: 'மின்னஞ்சல் அனுப்பவும்',
    emailAllBody:
      'நீங்கள் ஒரு வணிகத்தில் சேர்க்கப்படும்போது. புதிய உள்நுழைவு பற்றிய பாதுகாப்பு எச்சரிக்கை இது எதுவாக இருந்தாலும் வரும்.',
    footnote:
      'அறிவிப்பு வந்தாலும் வராவிட்டாலும், போன் செயலியின் இன்பாக்ஸில் இவை அனைத்தும் இருக்கும். Waves Business, Waves செயலி இரண்டுக்கும் ஒரே கணக்கு, எனவே இந்த அமைப்புகள் இரண்டிலும் பொருந்தும்.',
  },
};

const hi: WebStrings = {
  groupsIo: groupsIoHi,
  groupsTools: groupsToolsHi,
  groupsFamily: groupsFamilyHi,
  company: companyHi,
  join: {
    linkBroken: 'यह निमंत्रण किसी बिज़नेस के लिए मान्य नहीं है',
    linkBrokenBody:
      'हो सकता है इसकी मियाद ख़त्म हो गई हो, इसे बंद कर दिया गया हो, या यह निजी Waves ऐप के लिए हो। जिसने भेजा, उनसे बिज़नेस का नया निमंत्रण माँगें।',
    opening: 'लिंक खुल रहा है…',
    aGroup: 'एक बिज़नेस',
    invitedTo: 'आपको {group} में आमंत्रित किया गया है',
    splittingHere: {
      one: '{n} व्यक्ति यहाँ खर्च बाँट रहा है।',
      other: '{n} लोग यहाँ खर्च बाँट रहे हैं।',
    },
    companyLine: 'Waves Business पर आपकी टीम',
    companyWhy:
      '{group} से जुड़ने के लिए मुफ़्त खाता बनाएँ; आपकी एंट्री सिर्फ़ आपको, आपके मैनेजर और मालिकों को दिखेंगी।',
    whichOneAreYou: 'इनमें आप कौन हैं?',
    claimNote: 'ये नाम पहले ही किसी ने जोड़ दिए हैं। अपना चुनने से उस नाम पर पहले से दर्ज खर्च आपके साथ रहते हैं।',
    someone: 'कोई',
    noneOfThese: 'इनमें से कोई नहीं',
    joining: 'जुड़ रहे हैं…',
    joinGroup: '{group} में जुड़ें',
    askToJoinAs: '{name} के रूप में शामिल होने की पूछें',
    waitingTitle: 'पूछ लिया',
    waitingBody: '{group} चलाने वाले किसी को पुष्टि करनी है कि आप {name} हैं। बिज़नेस में अभी कुछ नहीं बदला।',
    joinAsNewInstead: 'नए व्यक्ति के रूप में शामिल हों',
    signUpToJoin: 'जुड़ने के लिए साइन अप करें',
    logIn: 'लॉग इन करें',
    accountWhy: '{group} से जुड़ने के लिए मुफ़्त खाता बनाएँ, ताकि आपके खर्चे हर डिवाइस पर आपके ही रहें।',
    guestUpgrade: 'खाता बनाकर जुड़ें',
    guestWhy:
      'आप Waves Business को मेहमान के तौर पर इस्तेमाल कर रहे हैं। {group} से जुड़ने के लिए मुफ़्त खाता बनाएँ। अब तक का सब कुछ आपके साथ रहेगा।',
    accountRequired: 'इस बिज़नेस से जुड़ने के लिए खाता चाहिए। साइन अप या लॉग इन करें, फिर लिंक दोबारा खोलें।',
    removedFromGroup: 'आपको इस बिज़नेस से हटा दिया गया था। नए निमंत्रण के लिए मालिक से पूछें।',
    notEmployed: 'आप यहाँ काम करते हुए दर्ज नहीं हैं। मालिक से कहें कि आपको फिर से कार्यरत दर्ज करें।',
    leftGroup: 'आप यह बिज़नेस छोड़ चुके हैं। मालिक से नया निमंत्रण लिंक भेजने को कहें।',
    vendorForMember:
      'आप इस खाते से पहले से इस बिज़नेस में हैं, इसलिए यह वेंडर का लॉगिन नहीं बन सकता। मालिक से कहें कि वेंडर लिंक वेंडर के अपने खाते पर भेजें।',
    backToLink: 'वापस',
    takenTitle: 'इस {provider} खाते में पहले से Waves खाता है',
    takenBody: 'इस पर स्विच करें तो मेहमान के तौर पर जुड़े ग्रुप में आप अपने नाम से दोबारा जुड़ जाएँगे।',
    takenLeftBehind: {
      one: 'मेहमान के तौर पर जोड़ा गया {n} खर्च मेहमान के पास ही रहेगा।',
      other: 'मेहमान के तौर पर जोड़े गए {n} खर्च मेहमान के पास ही रहेंगे।',
    },
    takenLeftBehindUnknown: 'मेहमान के तौर पर जो जोड़ा, वह मेहमान के पास ही रहेगा।',
    takenSwitch: 'मेरे खाते पर स्विच करें',
    takenStay: 'मेहमान बने रहें',
  },
  stores: {
    googlePlay: 'Google Play पर पाएँ',
    appStore: 'App Store से डाउनलोड करें',
  },
  privacy: {
    deleteRow: 'खाता मिटाएँ',
    deleteRowHint: 'अपना खाता और निजी विवरण हटाएँ',
    deleteTitle: 'खाता मिटाएँ',
    deleteIntro:
      'यह वापस नहीं हो सकता। पढ़िए कि क्या हटता है और क्या नहीं — दूसरा हिस्सा ही लोगों को चौंकाता है।',
    deleteGoesTitle: 'क्या हटता है',
    deleteGoesBody:
      'आपका नाम, फ़ोटो, भुगतान पता, देश, भाषा और सूचना सेटिंग्स। आपका साइन-इन, ताकि यह खाता फिर न खुले। आपके उपकरण, सूचना इतिहास और ख़रीद।',
    deleteShared:
      'यह साइन-इन निजी Waves ऐप के साथ साझा है। यहाँ हटाने पर वहाँ का आपका खाता और डेटा भी हट जाएगा।',
    deleteStaysTitle: 'क्या रहता है, और क्यों',
    deleteStaysBody:
      'बिज़नेस में आपने जो जोड़ा — एंट्री, बिल, भुगतान, हाज़िरी, नोट, टिप्पणियाँ, तस्वीरें और फ़ाइलें — वह उसके पास रहता है, क्योंकि वह उसका अपना रिकॉर्ड भी है और उसे हटाने से उसका हिसाब चुपचाप बदल जाएगा। बिज़नेस ने आपके बारे में जो कर्मचारी रिकॉर्ड लिखा है, वह भी रहता है। अगर Waves ऐप में आपके साझा ग्रुप हैं, तो वहाँ के ख़र्च भी रहते हैं, क्योंकि वही बताते हैं कि कौन किसका देनदार है। आप एक अनाम पूर्व-सदस्य बन जाते हैं; आपकी प्रोफ़ाइल का नाम हट जाता है।\n\nहम आपके ईमेल, फ़ोन नंबर और उपकरण से बने बदले हुए कोड भी रखते हैं, ताकि नया खाता बनाकर मुफ़्त ट्रायल और सीमाएँ फिर से शुरू न की जा सकें, और ऐप स्टोर से मिला आपके सब्सक्रिप्शन का रिकॉर्ड भी। एन्क्रिप्टेड बैकअप में हटाया गया डेटा लगभग 12 महीने तक रह सकता है।',
    deleteExportFirst: 'पहले अपना डेटा निर्यात करें',
    deleteWhyLabel: 'आप क्यों जा रहे हैं? (वैकल्पिक)',
    deleteWhyPlaceholder: 'जानना मददगार है; खाता जाने के बाद भी यह रखा जाता है',
    deleteConfirmLabel: 'पुष्टि के लिए DELETE लिखें',
    deleteConfirmWord: 'DELETE',
    deleteButton: 'खाता मिटाएँ',
    deleteWorking: 'मिटाया जा रहा है…',
    deleteDone: 'आपका खाता मिटा दिया गया।',
    deleteLastOwner:
      'आप {name} के अकेले मालिक हैं, और उसमें अभी दूसरे लोग हैं। पहले किसी और को मालिक बनाएँ या कंपनी हटाएँ, फिर अपना खाता हटाएँ।',
    deleteSummary: {
      one: 'अब आप {n} बिज़नेस के पूर्व-सदस्य हैं।',
      other: 'अब आप {n} बिज़नेस के पूर्व-सदस्य हैं।',
    },
    previewGroups: { one: 'आप {n} कंपनी में हैं।', other: 'आप {n} कंपनियों में हैं।' },
    row: 'निजता',
    rowHint: 'क्या रखा जाता है, और कैसे सुरक्षित रहता है',
    title: 'निजता',
    intro:
      'Waves Business आपके बारे में उतना ही रखता है जितना काम करने के लिए ज़रूरी है। वह क्या है, सीधे शब्दों में।',
    controlsSection: 'आपके नियंत्रण',
    expandLabel: 'और पढ़ें',
    collapseLabel: 'कम दिखाएँ',
    supportRow: 'निजता से जुड़े सवाल',
    supportRowHint: 'हमें लिखें — जवाब एक व्यक्ति देता है',
    lastUpdated: 'अंतिम बार {date} को अपडेट किया गया।',
    storeTitle: 'क्या रखा जाता है',
    storeSummary: 'आपकी प्रोफ़ाइल, आपके बिज़नेस और उनमें दर्ज जानकारी, रसीदें, फ़ाइलें और सेटिंग्स।',
    storeBody:
      'आपका नाम, और फ़ोन नंबर, ईमेल या साइन-इन पहचान में से जो आपने इस्तेमाल किया। अगर आप जोड़ें: एक भुगतान पता, ताकि आपको भुगतान मिल सके, एक देश, और एक डाक पता। आप जिन बिज़नेस में हैं, और आप व आपकी टीम वहाँ जो दर्ज करती है: कर्मचारियों का विवरण, हाज़िरी, छुट्टी, मज़दूरी और भुगतान, क्लाइंट, वेंडर, बिल और एस्टिमेट, काम, ख़र्च, फ़ाइलें और नोट। अगर आप जोड़ें: रसीद और काम की तस्वीरें, और आपके संपर्कों में से चुने लोग — सिर्फ़ वे जिन्हें आप छूते हैं, कभी पूरी संपर्क सूची नहीं। ख़र्च के क्लेम में आप जो जगह जोड़ते हैं, वह आपके फ़ोन पर बनने वाले क्लेम दस्तावेज़ में जाती है; बिज़नेस में सहेजी नहीं जाती।',
    protectTitle: 'कैसे सुरक्षित रहता है',
    protectSummary: 'हर पठन पर डेटाबेस नियम, निजी रसीद लिंक, साफ़ की गई क्रैश रिपोर्ट।',
    protectBody:
      'हर टेबल डेटाबेस की रो-लेवल सुरक्षा के पीछे है, इसलिए कोई भी अनुरोध केवल वही पंक्तियाँ पढ़ सकता है जिनका हक़ आपके अपने खाते को है — यह पेज का लगाया फ़िल्टर नहीं, डेटाबेस का लागू किया नियम है. यह पेज जो कुंजी लेकर चलता है वह इससे ज़्यादा कुछ नहीं कर सकती जो आपका साइन-इन सत्र पहले से न कर सकता हो. रसीद की तस्वीरें और फ़ाइलें एक निजी जगह में रहती हैं, जहाँ थोड़ी देर चलने वाले हस्ताक्षरित लिंक से ही पहुँचा जाता है. क्रैश रिपोर्ट से ईमेल पते, फ़ोन नंबर, भुगतान हैंडल और कुंजियाँ ब्राउज़र छोड़ने से पहले हटा दी जाती हैं, और यहाँ आपकी स्क्रीन कहीं रिकॉर्ड नहीं होती. बिज़नेस में कोई सदस्य क्या देख सकता है, यह उसे दी गई भूमिका पर निर्भर करता है. यह ब्राउज़र सिर्फ़ आपका साइन-इन और थीम व भाषा जैसी छोटी पसंद रखता है, आपके बिज़नेस रिकॉर्ड की कॉपी नहीं.',
    servicesTitle: 'आपका डेटा और कौन छूता है',
    servicesSummary:
      'डेटाबेस के लिए Supabase, तस्वीरों और फ़ाइलों के लिए Cloudflare, क्रैश के लिए Sentry. कोई एनालिटिक्स टैग नहीं, कुछ भी बेचा नहीं जाता.',
    servicesBody:
      'Waves Business, Supabase पर चलता है; डेटाबेस और साइन-इन वहीं हैं. इसका खाता सिस्टम Waves ऐप के साथ साझा है, इसलिए एक ही साइन-इन दोनों में चलता है. रसीदें, तस्वीरें और फ़ाइलें Cloudflare R2 में रहती हैं. क्रैश रिपोर्ट और पेज की गति के कुछ नमूने Sentry को जाते हैं; क्रैश रिपोर्ट से आपके ब्योरे पेज छोड़ने से पहले हटा दिए जाते हैं. ईमेल वाले साइन-इन कोड Resend से जाते हैं. साइन-इन पेज Google से एक बटन लोड कर सकता है, और आप चाहें तो Google या Apple से साइन इन कर सकते हैं. अगर आप कोई AI असिस्टेंट जोड़ते हैं, तो उसे वह बिज़नेस डेटा मिलता है जिसे पढ़ने की अनुमति आप देते हैं, जब तक आप उसे डिस्कनेक्ट न करें. इस साइट पर कोई एनालिटिक्स टैग नहीं है: न स्क्रीन रिकॉर्डिंग, न विज्ञापन पहचानकर्ता, न विज्ञापन नेटवर्क. मोबाइल ऐप में भी कोई विज्ञापन नहीं. आपका डेटा कभी नहीं बेचा जाता.',
    retentionTitle: 'हम इसे कब तक रखते हैं',
    retentionSummary: 'खाता खुला रहने तक। बिज़नेस के रिकॉर्ड आपकी प्रोफ़ाइल के बिना बने रहते हैं।',
    retentionBody:
      'जब तक आपका खाता खुला है, आपका डेटा रहता है। सेटिंग्स में कभी भी ख़ुद रिकॉर्ड निर्यात कर सकते हैं या खाता मिटा सकते हैं। खाता मिटाने के बाद भी आपकी छोड़ी हुई कुछ चीज़ें बनी रहती हैं, और मिटाने से पहले यह जान लेना चाहिए। बिज़नेस में आपने जो जोड़ा — एंट्री, बिल, भुगतान, हाज़िरी, नोट और टिप्पणियाँ, और आपकी जोड़ी तस्वीरें व फ़ाइलें — वह उस बिज़नेस के पास रहता है, क्योंकि वह उसका अपना रिकॉर्ड भी है। आपका प्रोफ़ाइल नाम, फ़ोटो, संपर्क विवरण और भुगतान पता हटा दिए जाते हैं, और आप एक अनाम पूर्व सदस्य बन जाते हैं। बिज़नेस ने आपके बारे में जो कर्मचारी रिकॉर्ड लिखा है, वह बिज़नेस के पास रहता है, और जो सूचनाएँ व गतिविधि पहले ही दूसरों तक पहुँच चुकी हैं, उनमें उस समय का आपका नाम रह सकता है। और अगर आप “क्यों जा रहे हैं” वाले बॉक्स में कुछ लिखते हैं, तो वह जवाब जैसा आपने लिखा वैसा ही रखा जाता है, आपसे उसका नाता हटाकर। हम आपके ईमेल, फ़ोन नंबर और उपकरण से बने बदले हुए कोड भी रखते हैं, ताकि नया खाता बनाकर मुफ़्त ट्रायल और सीमाएँ फिर से शुरू न की जा सकें, और ऐप स्टोर से मिला आपके सब्सक्रिप्शन का रिकॉर्ड भी। एन्क्रिप्टेड बैकअप में हटाया गया डेटा लगभग 12 महीने तक रह सकता है। विज्ञापन के लिए कुछ नहीं रखा जाता।',
    choicesTitle: 'आप क्या कर सकते हैं',
    choicesSummary: 'अपने रिकॉर्ड निर्यात करें, कोई भी सूचना बंद करें, या खाता हटाएँ।',
    choicesBody:
      'अपने रिकॉर्ड कभी भी मुफ़्त निर्यात करें। JSON फ़ाइल में आपकी प्रोफ़ाइल और हर बिज़नेस की वे एंट्री, लोग, वेंडर खाते, छुट्टियाँ और कैलेंडर हैं जिन्हें आप देख सकते हैं। CSV और PDF में सिर्फ़ एंट्री और वेंडर खाते हैं। हाज़िरी, ग्राहक, एस्टिमेट और ग्राहक के बिल, ऑर्डर, काम, तस्वीरें और फ़ाइलें अभी इनमें से किसी में नहीं हैं। कोई भी सूचना बंद करें। अपना खाता और उसमें रखा निजी डेटा मिटाएँ। निर्यात और खाता मिटाना, दोनों सेटिंग्स में हैं; जाते समय निर्यात फिर से पूछा जाता है।',
  },
  connectedApps: {
    title: 'जुड़े हुए ऐप',
    row: 'जुड़े हुए ऐप',
    rowHint: 'वे AI असिस्टेंट जो आपके खाते तक पहुँच सकते हैं',
    intro:
      'वे AI असिस्टेंट जिन्हें आपने अपना Waves खाता इस्तेमाल करने की अनुमति दी है। किसी को डिस्कनेक्ट करते ही उसकी पहुँच तुरंत बंद हो जाती है।',
    connectedOn: 'जोड़ा गया: {when}',
    disconnect: 'डिस्कनेक्ट करें',
    viewOnly: 'सिर्फ़ देखने के लिए',
    makeViewOnly: 'सिर्फ़ देखने दें',
    allowChanges: 'बदलाव की अनुमति दें',
    confirmTitle: '{name} को डिस्कनेक्ट करें?',
    confirmBody: 'इसकी पहुँच आपके Waves खाते तक तुरंत बंद हो जाएगी। आप इसे बाद में फिर से जोड़ सकते हैं।',
    disconnected: '{name} डिस्कनेक्ट हो गया।',
    couldNotDisconnect: 'डिस्कनेक्ट नहीं हो सका। कृपया फिर कोशिश करें।',
    emptyTitle: 'कोई ऐप जुड़ा हुआ नहीं है',
    emptyBody: 'आपके Waves खाते से जोड़े गए AI असिस्टेंट यहाँ दिखेंगे।',
    emptyLink: 'असिस्टेंट कैसे जोड़ें',
    unnamed: 'बिना नाम का ऐप',
  },
  devices: {
    title: 'डिवाइस',
    row: 'डिवाइस',
    rowHint: 'देखें कि आप कहाँ-कहाँ साइन इन हैं',
    intro: 'इस खाते में साइन इन फ़ोन। ब्राउज़र डिवाइस के रूप में दर्ज नहीं होता, इसलिए यह सूची में नहीं है।',
    signedOut: 'साइन आउट',
    lastActive: 'आख़िरी बार सक्रिय {when}',
    signOutAll: 'बाकी हर जगह से साइन आउट करें',
    signOutAllHint: 'हर फ़ोन और हर दूसरे ब्राउज़र से साइन आउट कर देता है। यह टैब साइन इन रहेगा।',
    signedOutAll: {
      one: '{n} डिवाइस से साइन आउट किया।',
      other: '{n} डिवाइसों से साइन आउट किया।',
    },
    none: 'इस खाते में कोई फ़ोन साइन इन नहीं है।',
    historyNote: 'पिछले तीन महीने दिखाए जा रहे हैं।',
    couldNotSignOut: 'अन्य डिवाइस साइन आउट नहीं हो सके। कृपया फिर कोशिश करें।',
  },
  discovery: {
    discoveryRow: 'लोग आपको कैसे खोजें',
    discoveryRowHint: 'खोजा जाना, और आपकी टीम को क्या दिखे',
    discoveryTitle: 'लोग आपको कैसे खोजें',
    discoveryIntro:
      'जिसके पास पहले से आपका नंबर या पता है, वह आपको Waves पर खोज सकता है। कोई यूँ ही लोगों में आपको ढूँढ़ नहीं सकता, और नाम से खोज कभी नहीं होती।',
    findTitle: 'किसी को खोजें',
    discoveryPhone: 'मेरे फ़ोन नंबर से मुझे खोजा जा सके',
    discoveryPhoneHint: 'सिर्फ़ पूरा मिलान। इसे बंद करने से आप उन बिज़नेस से नहीं हटते जिनमें आप पहले से हैं।',
    discoveryEmail: 'मेरे ईमेल पते से मुझे खोजा जा सके',
    discoveryEmailHint: 'सिर्फ़ पूरा मिलान, और सिर्फ़ इस खाते का पता।',
    discoveryFootnote: 'जिसने आपका नंबर लिखकर आपको खोजा, उसे वह नंबर दिखेगा — वह उसके पास पहले से था।',
    visibilityTitle: 'आपके साथ काम करने वाले क्या देख सकते हैं',
    visibilityGroups: 'मेरे बिज़नेस के लोग मेरा फ़ोन और ईमेल देख सकते हैं',
    visibilityNobody: 'कोई नहीं देख सकता',
    saved: 'सहेजा गया',
  },
  feedback: {
    row: 'सुझाव भेजें',
    rowHint: 'बताइए क्या ग़लत है, या क्या नहीं है',
    title: 'सुझाव भेजें',
    hint: 'इसे एक व्यक्ति पढ़ता है। जितना चाहें लिखें — विशिष्ट होने पर सबसे ज़्यादा मदद मिलती है।',
    placeholder: 'क्या हुआ, या आप क्या चाहते थे कि यह करे',
    send: 'भेजें',
    thanks: 'धन्यवाद — मिल गया।',
    thanksBody: 'हर संदेश एक इंसान पढ़ता है। जवाब हमेशा नहीं दे पाते, पर कुछ भी खोता नहीं।',
    another: 'एक और भेजें',
    rating: 'Waves Business अब तक कैसा लगा?',
    ratingHint: 'वैकल्पिक',
    starLabel: { one: '{n} तारा', other: '{n} तारे' },
    starClearHint: 'रेटिंग हटाने के लिए फिर से चुनें',
    attachNote: 'आपने जो देखा उसे दोहरा सकें, इसलिए वेब ऐप का वर्शन साथ आता है। और कुछ नहीं।',
    kindGeneral: 'सामान्य',
    kindBug: 'कुछ ख़राब है',
    kindIdea: 'एक सुझाव',
    couldNotSend: 'यह अभी भेजा नहीं जा सका। थोड़ी देर में फिर कोशिश करें।',
  },
  licenses: {
    row: 'ओपन सोर्स लाइसेंस',
    title: 'ओपन सोर्स',
    intro: 'Waves Business ओपन-सोर्स सॉफ़्टवेयर पर बना है। इन्हें बनाने और सँभालने वालों का धन्यवाद।',
    note: 'हर एक अपने लाइसेंस के तहत, बिना बदलाव के इस्तेमाल होती है।',
  },
  a11y: {
    skipToContent: 'सामग्री पर जाएँ',
  },
  dash: {
    signInTitle: 'Waves Business',
    signInBody: 'आपकी टीम, वेतन और बिल, सब एक जगह।',
    continueWithGoogle: 'Google से जारी रखें',
    continueWithApple: 'Apple से जारी रखें',
    doorWelcome: 'Waves Business में आपका स्वागत है',
    doorSub: 'अपना व्यवसाय चलाने के लिए अपने Waves खाते से साइन इन करें।',
    emailLabel: 'ईमेल',
    passwordLabel: 'पासवर्ड',
    showPassword: 'पासवर्ड दिखाएँ',
    hidePassword: 'पासवर्ड छिपाएँ',
    orDivider: 'या',
    emailPlaceholder: 'you@email.com',
    passwordPlaceholder: 'पासवर्ड',
    passwordSignIn: 'साइन इन',
    passwordSignUp: 'खाता बनाएँ',
    toggleToSignUp: 'नए हैं? खाता बनाएँ',
    toggleToSignIn: 'पहले से खाता है? साइन इन करें',
    sendMagicLink: 'इसके बजाय मुझे साइन-इन कोड ईमेल करें',
    sendingLink: 'भेजा जा रहा है…',
    linkSentTitle: 'अपना इनबॉक्स देखें',
    linkSentBody: 'हमने {email} पर 6 अंकों का कोड भेजा है। उसे यहाँ लिखें।',
    codeLabel: 'साइन-इन कोड',
    codeSubmit: 'साइन इन करें',
    codeIncomplete: 'सभी 6 अंक लिखें।',
    codeWrong: 'वह कोड काम नहीं किया। जाँचें, या नया कोड माँगें।',
    codeOtherEmail: 'दूसरा ईमेल इस्तेमाल करें',
    notAnEmail: 'यह ईमेल पते जैसा नहीं लगता।',
    signingIn: 'साइन इन हो रहा है…',
    guestInstead: 'या किसी के साझा किए न्योते का लिंक खोलें।',
    signOut: 'साइन आउट',
    guestLabel: 'मेहमान',
    guestTitle: 'आप मेहमान के रूप में देख रहे हैं',
    guestBody: 'अपने समूह बनाए रखने और एक से ज़्यादा में जोड़ने के लिए साइन इन करें।',
    guestCta: 'साइन इन करें',
    loading: 'लोड हो रहा है…',
  },
  invite: {
    title: 'लोगों को बुलाएँ',
    scanToJoin: 'स्कैन करके जुड़ें',
    copyLink: 'लिंक कॉपी करें',
    copied: 'कॉपी हो गया',
    share: 'निमंत्रण साझा करें',
    reset: 'लिंक रीसेट करें',
    resetConfirm: 'लिंक रीसेट करें? पहले साझा की गई हर कॉपी काम करना बंद कर देगी.',
    alreadyHere: { one: '{n} व्यक्ति पहले से यहाँ', other: '{n} लोग पहले से यहाँ' },
    trust: 'इस लिंक वाला कोई भी {group} में जुड़ सकता है, इसलिए इसे भरोसेमंद लोगों के साथ ही साझा करें.',
    making: 'लिंक बन रहा है…',
  },
  theme: {
    label: 'रूप-रंग',
    system: 'डिवाइस',
    light: 'हल्का',
    dark: 'गहरा',
    lightHint: 'हल्का लैवेंडर पर्दा।',
    darkHint: 'रात में आँखों के लिए आसान।',
    currently: 'अभी {scheme}',
    systemHint: 'यह डिवाइस जिस पर सेट है, वही अपनाता है.',
    footnote: 'डिवाइस के अनुसार रखने पर, डिवाइस गहरा होने पर Waves Business भी गहरा हो जाता है।',
  },
  receipt: {
    openOriginal: 'मूल फ़ाइल खोलें',
    close: 'बंद करें',
  },
  settings: {
    title: 'सेटिंग',
    displayName: 'नाम',
    currency: 'डिफ़ॉल्ट मुद्रा',
    country: 'देश',
    paymentHandle: 'भुगतान पता',
    paymentRail: 'किसके ज़रिए',
    save: 'सहेजें',
    saved: 'सहेजा गया',
    language: 'भाषा',
    languageBody: 'इसे बदलने पर पेज फिर से लोड होगा.',
    guestTitle: 'आप अतिथि हैं',
    guestBody: 'दूसरे डिवाइस पर खोलने के लिए ईमेल जोड़ें.',
    signOut: 'साइन आउट',
    onlyInApp: 'ऐप में',
    onlyInAppBody: 'रसीद स्कैन, बोलकर ख़र्च और बिना नेट के काम — ये फ़ोन ऐप में हैं।',
    sectionAccount: 'खाता',
    sectionPreferences: 'प्राथमिकताएँ',
    sectionData: 'डेटा और गोपनीयता',
    sectionSecurity: 'सुरक्षा',
    sectionHelp: 'सहायता',
    languageFootnote:
      'आपके ब्राउज़र की भाषा ही डिफ़ॉल्ट है, और यहाँ चुनने से सिर्फ़ Waves Business बदलता है। रकम और तारीखें वहीं के हिसाब से चलेंगी जहाँ आप हैं।',
  },
  unsubscribe: {
    title: 'ये ईमेल बंद करें?',
    body: 'इससे {address} पर आने वाले Waves और Waves Business के ईमेल बंद हो जाएँगे, साइन-इन अलर्ट भी.',
    action: 'ये ईमेल बंद करें',
    working: 'बंद हो रहे हैं…',
    doneTitle: 'ईमेल बंद हो गए',
    doneBody:
      'अब हम इस पते पर Waves या Waves Business के ईमेल नहीं भेजेंगे. आपके माँगे हुए साइन-इन कोड आते रहेंगे.',
    invalidTitle: 'यह लिंक काम नहीं करता',
    invalidBody: 'लिंक अधूरा है या मान्य नहीं है. हमारा कोई ईमेल खोलें और उसमें दिया लिंक फिर से इस्तेमाल करें.',
    failed: 'यह नहीं हो पाया. अपना इंटरनेट कनेक्शन जाँचें और फिर कोशिश करें.',
    retry: 'फिर कोशिश करें',
  },
  exportData: {
    json: 'JSON डाउनलोड करें',
    row: 'डेटा निर्यात',
    rowHint: 'आपके बिज़नेस के रिकॉर्ड एक फ़ाइल में, मुफ़्त',
    accountTitle: 'अपना डेटा निर्यात करें',
    everythingFree: 'हमेशा मुफ़्त',
    explain:
      'JSON में आपकी प्रोफ़ाइल और हर बिज़नेस की वे एंट्री, लोग, वेंडर खाते, छुट्टियाँ और कैलेंडर हैं जिन्हें आप देख सकते हैं। CSV और PDF में सिर्फ़ एंट्री और वेंडर खाते हैं। अभी इनमें से किसी में नहीं: हाज़िरी, ग्राहक, एस्टिमेट और ग्राहक के बिल, ऑर्डर, काम, तस्वीरें और फ़ाइलें।',
    format: 'प्रारूप',
    formatJson: 'JSON (सबसे ज़्यादा ब्योरा)',
    formatCsv: 'CSV (स्प्रेडशीट)',
    formatPdf: 'PDF (प्रिंट करने योग्य)',
    whatToExport: 'क्या निर्यात करें',
    allMyGroups: 'मेरे सभी बिज़नेस',
    preparing: 'तैयार हो रहा है…',
    action: 'निर्यात',
    ready: 'निर्यात तैयार है',
    failed: 'आपका डेटा निर्यात नहीं हो सका। कृपया फिर कोशिश करें।',
  },
  developers: {
    title: 'डेवलपर',
    intro:
      'अपने Waves डेटा पर कुछ बनाइए: अपनी स्क्रिप्ट के लिए एक टोकन, या एक ऐप्लिकेशन जिसे दूसरे लोग अपने खाते से जोड़ सकें।',
    notConfigured: 'इस परिनियोजन में डेवलपर API सेट नहीं है।',
    notConfiguredBody:
      'NEXT_PUBLIC_WAVES_API_URL को Waves API के पते पर सेट करें और यह पृष्ठ फिर से लोड करें।',
    copy: 'कॉपी करें',
    copied: 'कॉपी हो गया',
    copyFailed: 'इसे हाथ से कॉपी करें — ब्राउज़र ने पृष्ठ को ऐसा करने नहीं दिया।',
    permissions: 'अनुमतियाँ',
    signInAgain: 'आपका Waves Business सत्र समाप्त हो गया है। फिर से साइन इन करें और यह लिंक दोबारा खोलें।',
    tokens: {
      title: 'निजी एक्सेस टोकन',
      body: 'टोकन आपकी ओर से काम करता है, सिर्फ़ उन्हीं अनुमतियों तक जो आप चुनते हैं। इसे पासवर्ड मानिए और कहीं प्रकाशित मत कीजिए।',
      empty: 'आपने अभी कोई टोकन नहीं बनाया है।',
      name: 'यह किस काम के लिए है?',
      namePlaceholder: 'मेरी बैकअप स्क्रिप्ट',
      expiryDays: 'कितने दिनों में समाप्त',
      expiryBody: 'कभी समाप्त न होने वाले टोकन के लिए इसे खाली छोड़ दें।',
      create: 'टोकन बनाएँ',
      creating: 'बन रहा है…',
      revoke: 'रद्द करें',
      revoking: 'रद्द किया जा रहा है…',
      revokedTag: 'रद्द',
      expiredTag: 'समाप्त',
      expires: '{date} को समाप्त',
      neverExpires: 'कोई समाप्ति नहीं',
      lastUsed: 'आख़िरी बार {date} को इस्तेमाल',
      neverUsed: 'कभी इस्तेमाल नहीं हुआ',
      createdTitle: 'आपका नया टोकन',
      onlyOnce:
        'इसे अभी कॉपी कर लें। यह इसे दिखाने का इकलौता मौक़ा है — Waves Business के पास सिर्फ़ इसका फ़िंगरप्रिंट रहता है, इसलिए यह दोबारा नहीं दिखाया जा सकता।',
    },
    apps: {
      title: 'ऐप्लिकेशन',
      body: 'ऐप्लिकेशन दूसरों से अनुमति माँगकर उनकी ओर से काम करता है। जोड़ने वाला हर व्यक्ति वही नाम और वेबसाइट देखेगा जो आप यहाँ देंगे।',
      empty: 'आपने कोई ऐप्लिकेशन पंजीकृत नहीं किया है।',
      name: 'नाम',
      namePlaceholder: 'ट्रिप स्प्लिटर',
      description: 'यह क्या करता है',
      website: 'वेबसाइट',
      redirects: 'वापसी पते',
      redirectsBody: 'हर पंक्ति में एक। Waves Business किसी को सिर्फ़ यहाँ लिखे पते पर ही वापस भेजेगा।',
      kind: 'यह कहाँ चलता है?',
      confidential: 'सर्वर पर, जहाँ राज़ छिपाया जा सकता है',
      publicClient: 'फ़ोन या ब्राउज़र में, जहाँ नहीं छिपाया जा सकता',
      register: 'ऐप्लिकेशन पंजीकृत करें',
      registering: 'पंजीकृत हो रहा है…',
      clientId: 'क्लाइंट आईडी',
      rotate: 'नया सीक्रेट',
      rotating: 'बन रहा है…',
      enable: 'चालू करें',
      disable: 'बंद करें',
      disabledTag: 'बंद',
      delete: 'हटाएँ',
      deleteConfirm: 'हमेशा के लिए हटाएँ?',
      deleting: 'हटाया जा रहा है…',
      secretTitle: 'आपका नया क्लाइंट सीक्रेट',
      secretOnce:
        'इसे अभी कॉपी कर लें। यह इसे दिखाने का इकलौता मौक़ा है; नया बनाने से कोई साइन आउट नहीं होता — बस पुराना काम करना बंद कर देता है।',
      publicNote:
        'सार्वजनिक क्लाइंट के पास सीक्रेट नहीं होता। अनुरोध वाक़ई उसी से आया है, यह PKCE साबित करता है।',
    },
    connections: {
      title: 'जुड़े हुए ऐप',
      body: 'वे ऐप्लिकेशन जिन्हें आपने अपनी ओर से काम करने दिया है। किसी का कनेक्शन तोड़ने पर उसके सारे टोकन रद्द हो जाते हैं।',
      empty: 'आपके खाते से कुछ भी नहीं जुड़ा है।',
      connected: '{date} को जुड़ा',
      lastUsed: 'आख़िरी बार {date} को इस्तेमाल',
      neverUsed: 'अभी इस्तेमाल नहीं हुआ',
      disconnect: 'कनेक्शन तोड़ें',
      disconnecting: 'तोड़ा जा रहा है…',
    },
    consent: {
      title: 'पहुँच की अनुमति',
      wants: '{app} आपकी ओर से काम करना चाहता है',
      by: '{owner} द्वारा पंजीकृत',
      website: 'वेबसाइट',
      ableTo: 'यह ये कर सकेगा:',
      approve: 'अनुमति दें',
      approving: 'अनुमति दी जा रही है…',
      cancel: 'रद्द करें',
      refused: 'Waves Business यह अनुरोध नहीं दिखाएगा।',
      refusedBody:
        'ऐप्लिकेशन, जिस पते पर वापस भेजने को कहा गया, या जो अनुमति माँगी गई — इनमें से कुछ वैसा नहीं है जैसा उसके डेवलपर ने पंजीकृत किया था। कुछ भी साझा नहीं हुआ है और यहाँ अनुमति देने को कुछ नहीं है।',
      badRequest:
        'इस लिंक में वह चीज़ नहीं है जो Waves Business को चाहिए, इसलिए यहाँ अनुमति देने को कुछ नहीं है।',
      back: 'डेवलपर पृष्ठ पर लौटें',
    },
    scope: {
      'identity.read': 'आपका नाम, तस्वीर और डिफ़ॉल्ट मुद्रा देखना।',
      'identity.write': 'आपकी प्रोफ़ाइल बदलना।',
      'groups.read': 'आपके समूह, उनमें कौन है और किसका कितना बाक़ी है, यह देखना।',
      'groups.write': 'समूह बनाना, नाम बदलना, और लोगों को जोड़ना या हटाना।',
      'expenses.read': 'आपके समूहों के खर्च देखना।',
      'expenses.write': 'आपके समूहों में खर्च जोड़ना, बदलना और हटाना।',
      'settlements.read': 'आपके और दूसरों के बीच दर्ज भुगतान देखना।',
      'settlements.write': 'आपकी ओर से भुगतान दर्ज करना और पक्का करना।',
      'friends.read': 'हर समूह में आप किसके देनदार हैं और कौन आपका, यह देखना।',
      'categories.read': 'आपकी खर्च श्रेणियाँ देखना।',
      'categories.write': 'आपकी खर्च श्रेणियाँ जोड़ना, बदलना और छिपाना।',
      offline_access: 'दोबारा पूछे बिना जुड़े रहना।',
    },
  },
  agents: {
    signedInAs: '{email} के रूप में साइन इन',
    willBeAbleTo: 'आपकी मंज़ूरी के बाद यह कर सकेगा:',
    reads: 'आपके समूह, ख़र्च, बकाया और जिनके साथ आप बाँटते हैं, उन्हें पढ़ना',
    writes: 'ख़र्च जोड़ना, समूह बनाना और निपटान दर्ज करना',
    asYou: 'यह आपकी ओर से काम करता है। जो आप देख सकते हैं वही यह देख सकता है, इससे ज़्यादा कुछ नहीं।',
    neverMoves: 'यह पैसे नहीं भेज सकता। निपटान दर्ज होते हैं; भुगतान आप ही करते हैं।',
    sharing:
      'यह जो पढ़ता है उसे असिस्टेंट का प्रदाता प्राप्त करता है, और वह प्रदाता की अपनी गोपनीयता नीति के अनुसार संभाला जाता है। आप सेटिंग्स में जुड़े हुए ऐप्स से इसे डिस्कनेक्ट या केवल-देखने वाला बना सकते हैं।',
    deny: 'मना करें',
    denying: 'मना कर रहे हैं…',
    unverified: 'Waves Business ने इस ऐप्लिकेशन की जाँच नहीं की है।',
    companyLabel: 'कंपनी की पहुँच',
    noCompany: 'कोई कंपनी नहीं (सिर्फ़ निजी ग्रुप)',
    companyHelp: 'यह सहायक सिर्फ़ एक कंपनी में काम करेगा। कंपनी का मालिक इसे कभी भी बंद कर सकता है।',
  },
  errors: {
    couldNotLoad: 'यह लोड नहीं हो सका। थोड़ी देर में फिर कोशिश करें।',
    couldNotSignIn: 'साइन इन नहीं हो सका। फिर से कोशिश करें।',
    passwordTooShort: 'कम से कम 8 अक्षर रखें — पहेली से बेहतर है कोई वाक्यांश, याद भी रहता है।',
    passwordTooCommon: 'यह उन पासवर्ड में से है जो सबसे पहले आज़माए जाते हैं।',
    couldNotSave: 'यह सेव नहीं हुआ। थोड़ी देर में फिर कोशिश करें।',
    offline: 'लगता है आप ऑफ़लाइन हैं। कनेक्शन जाँचकर फिर कोशिश करें।',
    tooMany: 'लगातार बहुत सारी कोशिशें। थोड़ा रुककर फिर कोशिश करें।',
    tryAgain: 'फिर कोशिश करें',
  },
  account: {
    title: 'आपका खाता',
    you: 'आप',
    nameTitle: 'आपका नाम क्या है?',
    nameHint: 'आपकी टीम को यही नाम दिखेगा।',
    namePlaceholder: 'आपका नाम',
    nameSave: 'सहेजें',
    nameSkip: 'अभी छोड़ें',
    yourAccount: 'आपका खाता',
    yourAccountHint: 'आपका नाम, आप कहाँ हैं, और अंदर आने के रास्ते',
    guestTitle: 'मेहमान खाता',
    guestBody:
      'आपने जो कुछ जोड़ा है वह पहले ही सेव है और आपका है। जब भी किसी दूसरे डिवाइस से पहुँचना हो, Google या Apple खाता जोड़ लें — इससे नया खाता नहीं बनता, यही खाता बना रहता है।',
    detailsTitle: 'आपकी जानकारी',
    displayNameHint: 'आपके बिज़नेस में सब यही देखते हैं।',
    countryNotSet: 'तय नहीं',
    currencyFromCountry: 'आपके देश से सेट',
    addressTitle: 'पता',
    addressHint: 'यहाँ कुछ नहीं भेजा जाता। सिर्फ़ आपके रिकॉर्ड के लिए।',
    addressPlaceholder: 'गली, शहर, पिन कोड',
    signInMethodsTitle: 'साइन इन करने के तरीके',
    signInMethodsBody: 'कोई खाता जोड़ लें, तो अगली बार किसी भी डिवाइस पर उसी से साइन इन कर सकते हैं.',
    signInFootnote: 'आपका फ़ोन और ईमेल कौन देखे, यह आप चुनते हैं: सेटिंग, प्राइवेसी, लोग आपको कैसे ढूँढें।',
    emailAddress: 'ईमेल पता',
    alreadyAdded: 'पहले से जुड़ा है: {value}',
    notAddedYet: 'अभी जोड़ा नहीं गया',
    link: 'लिंक करें',
    linkProvider: '{provider} लिंक करें',
    linked: 'लिंक किया गया',
    payingTitle: 'भुगतान',
    howPeoplePayYou: 'लोग आपको कैसे भुगतान करें',
    settlesWith: '{rails} से निपटाया जाता है',
    handleWrong: 'यह {hint} जैसा नहीं लगता।',
    railLinkNote: 'आपको पैसे देने वाले एक टैप में भुगतान कर सकते हैं। Waves Business पैसा कभी नहीं छूता।',
    railManualNote:
      'आपको पैसे देने वाले इसे देखकर अपने बैंक ऐप से भुगतान करते हैं। Waves Business पैसा कभी नहीं छूता।',
    nothingToAdd: 'जोड़ने को कुछ नहीं — लोग जो चुकाया है उसे खुद दर्ज करेंगे।',
  },
  notifications: {
    title: 'सूचनाएँ',
    rowHint: 'फ़ोन ऐप और ईमेल आपको क्या बताएँ',
    neverSpam: 'रोज़मर्रा की एंट्री के लिए Waves Business आपको ईमेल नहीं करता।',
    pushSection: 'पुश',
    pushOnWeb: 'ये तय करते हैं कि फ़ोन ऐप आपको क्या भेजे। इस ब्राउज़र पर कुछ नहीं भेजा जाता।',
    involvesMe: 'न्योते और जुड़ना',
    involvesMeBody: 'जब आपको किसी बिज़नेस में जोड़ा जाए, या कोई सूची में मौजूद व्यक्ति के रूप में जुड़ना चाहे।',
    companyUpdates: 'बिज़नेस अपडेट',
    companyUpdatesBody: 'आपके बिज़नेस में छुट्टी, खर्च, भुगतान, काम, कैलेंडर और शिकायतें।',
    emailSection: 'ईमेल से',
    emailAll: 'मुझे ईमेल भेजें',
    emailAllBody: 'जब आपको किसी बिज़नेस में जोड़ा जाए। नए साइन-इन की सुरक्षा चेतावनी इससे परे हमेशा आएगी।',
    footnote:
      'सूचना पहुँचे या नहीं, फ़ोन ऐप के इनबॉक्स में ये सब रहते हैं। Waves Business और Waves ऐप का खाता एक ही है, इसलिए ये स्विच दोनों पर लागू होते हैं।',
  },
};

const ar: WebStrings = {
  groupsIo: groupsIoAr,
  groupsTools: groupsToolsAr,
  groupsFamily: groupsFamilyAr,
  company: companyAr,
  join: {
    linkBroken: 'هذه الدعوة غير صالحة لأي شركة',
    linkBrokenBody:
      'ربما انتهت صلاحيتها أو أُوقفت، أو أنها تخص تطبيق Waves الشخصي. اطلب ممن أرسلها دعوة جديدة إلى الشركة.',
    opening: 'جارٍ فتح الرابط…',
    aGroup: 'شركة',
    invitedTo: 'تمت دعوتك إلى {group}',
    splittingHere: {
      zero: 'لا أحد يقسّم التكاليف هنا بعد.',
      one: 'شخص واحد يقسّم التكاليف هنا.',
      two: 'شخصان يقسّمان التكاليف هنا.',
      few: '{n} أشخاص يقسّمون التكاليف هنا.',
      many: '{n} شخصًا يقسّمون التكاليف هنا.',
      other: '{n} شخص يقسّمون التكاليف هنا.',
    },
    companyLine: 'فريقك على Waves Business',
    companyWhy: 'أنشئ حسابًا مجانيًا للانضمام إلى {group}؛ تبقى قيودك بينك وبين مديرك والمالكين فقط.',
    whichOneAreYou: 'أيّهم أنت؟',
    claimNote: 'أضاف أحدهم هذه الأسماء من قبل. اختيار اسمك يبقي المصاريف المسجّلة عليه معك.',
    someone: 'أحدهم',
    noneOfThese: 'لا أحد منهم',
    joining: 'جارٍ الانضمام…',
    joinGroup: 'انضم إلى {group}',
    askToJoinAs: 'اطلب الانضمام بصفتك {name}',
    waitingTitle: 'تم الطلب',
    waitingBody: 'على أحد القائمين على {group} أن يؤكّد أنك {name}. ولم يتغيّر شيء في المجموعة بعد.',
    joinAsNewInstead: 'انضم بصفتك شخصًا جديدًا',
    signUpToJoin: 'سجّل للانضمام',
    logIn: 'تسجيل الدخول',
    accountWhy: 'أنشئ حسابًا مجانيًا للانضمام إلى {group} لتبقى مصاريفك لك على كل جهاز.',
    guestUpgrade: 'أنشئ حسابًا للانضمام',
    guestWhy:
      'أنت تستخدم Waves Business كضيف. أنشئ حسابًا مجانيًا للانضمام إلى {group}. كل ما لديك حتى الآن سيبقى معك.',
    accountRequired:
      'تحتاج إلى حساب للانضمام إلى هذه الشركة. سجّل أو سجّل الدخول ثم افتح الرابط مرة أخرى.',
    removedFromGroup: 'تمت إزالتك من هذه الشركة. اطلب دعوة جديدة من أحد المالكين.',
    notEmployed: 'لم يعد اسمك مسجلاً كعامل هنا. اطلب من المالك إعادتك إلى العمل.',
    leftGroup: 'لقد غادرت هذه الشركة. اطلب من أحد المالكين أن يرسل لك رابط دعوة جديدًا.',
    vendorForMember:
      'أنت عضو بالفعل في هذه المنشأة بهذا الحساب، لذا لا يمكن أن يكون أيضًا حساب دخول المورّد. اطلب من المالك إرسال رابط المورّد إلى حساب المورّد الخاص.',
    backToLink: 'رجوع',
    takenTitle: 'حساب {provider} هذا لديه حساب Waves بالفعل',
    takenBody: 'بدّل إليه وستنضم من جديد، باسمك، إلى المجموعات التي انضممت إليها كضيف.',
    takenLeftBehind: {
      one: 'المصروف الذي أضفته كضيف يبقى مع الضيف.',
      two: 'المصروفان اللذان أضفتهما كضيف يبقيان مع الضيف.',
      few: '{n} مصروفات أضفتها كضيف تبقى مع الضيف.',
      many: '{n} مصروفًا أضفتها كضيف تبقى مع الضيف.',
      other: '{n} مصروف أضفتها كضيف تبقى مع الضيف.',
    },
    takenLeftBehindUnknown: 'كل ما أضفته كضيف يبقى مع الضيف.',
    takenSwitch: 'بدّل إلى حسابي',
    takenStay: 'ابقَ كضيف',
  },
  stores: {
    googlePlay: 'احصل عليه من Google Play',
    appStore: 'نزّله من App Store',
  },
  privacy: {
    deleteRow: 'حذف الحساب',
    deleteRowHint: 'إزالة حسابك وتفاصيلك الشخصية',
    deleteTitle: 'حذف الحساب',
    deleteIntro:
      'لا يمكن التراجع عن هذا. اقرأ ما يُحذف وما لا يُحذف — والجزء الثاني هو ما يفاجئ الناس.',
    deleteGoesTitle: 'ما الذي يُحذف',
    deleteGoesBody:
      'اسمك وصورتك وعنوان الدفع والبلد واللغة وإعدادات الإشعارات. وتسجيل دخولك، فلا يُفتح هذا الحساب بعدها. وأجهزتك وسجل إشعاراتك ومشترياتك.',
    deleteShared:
      'تسجيل الدخول هذا مشترك مع تطبيق Waves الشخصي. حذفه هنا يحذف حسابك وبياناتك هناك أيضًا.',
    deleteStaysTitle: 'ما الذي يبقى، ولماذا',
    deleteStaysBody:
      'ما أضفته إلى منشأة يبقى لديها — القيود والفواتير والمدفوعات والحضور والملاحظات والتعليقات والصور والملفات — لأنه سجلّها هي أيضًا، وإزالته تغيّر حساباتها بصمت. ويبقى كذلك سجل الموظف الذي كتبته المنشأة عنك. وإن كانت لديك مجموعات مشتركة في تطبيق Waves فتبقى مصروفاتها أيضًا، لأنها ما يحدد من يدين لمن. تصبح عضوًا سابقًا بلا اسم، ويُزال اسم ملفك الشخصي.\n\nونحتفظ أيضًا برموز محوّلة من بريدك ورقم هاتفك وجهازك، حتى لا يُعاد بدء الفترات المجانية والحدود بحساب جديد، وبسجل متجر التطبيقات لاشتراكاتك. وقد تبقى البيانات المحذوفة في النسخ الاحتياطية المشفّرة حتى نحو 12 شهرًا.',
    deleteExportFirst: 'صدّر بياناتك أولًا',
    deleteWhyLabel: 'لماذا تغادر؟ (اختياري)',
    deleteWhyPlaceholder: 'معرفة السبب تفيدنا، ويُحتفظ بها بعد زوال الحساب',
    deleteConfirmLabel: 'اكتب DELETE للتأكيد',
    deleteConfirmWord: 'DELETE',
    deleteButton: 'حذف الحساب',
    deleteWorking: 'جارٍ الحذف…',
    deleteDone: 'تم حذف حسابك.',
    deleteLastOwner:
      'أنت المالك الوحيد لـ {name}، وما زال فيها أشخاص آخرون. اجعل شخصًا آخر مالكًا أو احذف الشركة، ثم احذف حسابك.',
    deleteSummary: {
      zero: 'أنت الآن عضو سابق في {n} شركة.',
      one: 'أنت الآن عضو سابق في شركة واحدة.',
      two: 'أنت الآن عضو سابق في شركتين.',
      few: 'أنت الآن عضو سابق في {n} شركات.',
      many: 'أنت الآن عضو سابق في {n} شركة.',
      other: 'أنت الآن عضو سابق في {n} شركة.',
    },
    previewGroups: {
      zero: 'أنت في {n} شركة.',
      one: 'أنت في شركة واحدة.',
      two: 'أنت في شركتين.',
      few: 'أنت في {n} شركات.',
      many: 'أنت في {n} شركة.',
      other: 'أنت في {n} شركة.',
    },
    row: 'الخصوصية',
    rowHint: 'ما الذي يُحفظ، وكيف يُحمى',
    title: 'الخصوصية',
    intro: 'يحتفظ Waves Business بأقل قدر ممكن عنك مع بقائه صالحًا للعمل. وهذا بيان بما يحتفظ به.',
    controlsSection: 'أدواتك',
    expandLabel: 'اقرأ المزيد',
    collapseLabel: 'إظهار أقل',
    supportRow: 'أسئلة عن الخصوصية',
    supportRowHint: 'راسلنا — يردّ عليك شخص',
    lastUpdated: 'آخر تحديث {date}.',
    storeTitle: 'ما الذي يُحفظ',
    storeSummary: 'ملفك الشخصي ومنشآتك وما يُسجَّل فيها والإيصالات والملفات والإعدادات.',
    storeBody:
      'اسمك، وما استخدمته من رقم هاتف أو بريد أو هوية دخول. وإن أضفتها: عنوان دفع كي يصلك المال، وبلد، وعنوان بريدي. والمنشآت التي أنت فيها، وما تسجّله أنت وفريقك هناك: بيانات الموظفين والحضور والإجازات والأجور والمدفوعات والعملاء والموردون والفواتير والتقديرات والمهام والمصروفات والملفات والملاحظات. وإن أضفتها: صور الإيصالات والعمل، والأشخاص الذين تختارهم من جهات اتصالك — من تضغط عليهم فقط، ولا يُرفع دفتر عناوينك كله أبدًا. والمكان الذي تضيفه إلى مطالبة مصروفات يوضع في مستند المطالبة الذي تنشئه على هاتفك، ولا يُحفظ في المنشأة.',
    protectTitle: 'كيف يُحمى',
    protectSummary: 'قواعد قاعدة البيانات عند كل قراءة، وروابط إيصالات خاصة، وتقارير أعطال منقّاة.',
    protectBody:
      'كل جدول محميّ بأمان على مستوى الصف داخل قاعدة البيانات، فلا يستطيع أي طلب أن يقرأ إلا الصفوف التي يحق لحسابك الاطلاع عليها — وهذه ليست تصفية تجريها الصفحة، بل قاعدة تفرضها قاعدة البيانات نفسها. والمفتاح الذي تحمله هذه الصفحة لا يفعل شيئًا لم تكن جلستك المسجَّلة قادرة عليه أصلًا. صور الإيصالات والملفات محفوظة في مساحة خاصة لا يُوصل إليها إلا عبر روابط موقَّعة قصيرة العمر. وتقارير الأعطال تُنظَّف من عناوين البريد الإلكتروني وأرقام الهواتف ومعرِّفات الدفع والمفاتيح قبل أن تغادر المتصفح، ولا شيء هنا يسجّل شاشتك. وما يراه العضو في المنشأة يعتمد على الدور الممنوح له. ويحتفظ هذا المتصفح بتسجيل دخولك وبخيارات صغيرة مثل المظهر واللغة، لا بنسخة من سجلات منشأتك.',
    servicesTitle: 'من غيرنا يلمس بياناتك',
    servicesSummary:
      'قاعدة البيانات على Supabase، والصور والملفات على Cloudflare، وتقارير الأعطال إلى Sentry. لا وسم تحليلات، ولا شيء يُباع.',
    servicesBody:
      'يعمل Waves Business على Supabase، وفيه قاعدة البيانات وتسجيل الدخول. ويشترك في نظام الحسابات مع تطبيق Waves، لذا يعمل تسجيل دخول واحد في كليهما. الإيصالات والصور والملفات محفوظة في Cloudflare R2. وتذهب تقارير الأعطال وعيّنة من قياسات سرعة الصفحات إلى Sentry، وتُنظَّف تقارير الأعطال من تفاصيلك قبل مغادرتها الصفحة. وتُرسل رموز الدخول بالبريد عبر Resend. وقد تحمّل صفحة الدخول زرًّا من Google، ويمكنك اختيار الدخول عبر Google أو Apple. وإذا ربطت مساعد ذكاء اصطناعي، فإنه يحصل على بيانات المنشأة التي تسمح له بقراءتها إلى أن تفصله. لا يحمل هذا الموقع أي وسم تحليلات: لا تسجيل للشاشة، ولا معرِّف إعلاني، ولا شبكات إعلانات. ولا إعلانات في تطبيق الجوال أيضًا. وبياناتك لا تُباع أبدًا.',
    retentionTitle: 'كم نحتفظ بها',
    retentionSummary: 'تُحفظ ما دام حسابك مفتوحًا. وتبقى سجلات المنشأة دون ملفك الشخصي.',
    retentionBody:
      'تبقى بياناتك ما دام حسابك مفتوحًا. يمكنك تصدير السجلات أو حذف حسابك بنفسك في أي وقت من الإعدادات. ويبقى بعض ما تتركه خلفك حتى بعد حذف حسابك، ومن حقك معرفته قبل أن تحذف. ما أضفته إلى منشأة — القيود والفواتير والمدفوعات والحضور والملاحظات والتعليقات والصور والملفات التي أضفتها — يبقى لدى تلك المنشأة، لأنه سجلّها هي أيضًا. أما اسم ملفك الشخصي وصورتك وبيانات التواصل وعناوين الدفع فتُزال، وتصبح عضوًا سابقًا بلا اسم. ويبقى سجل الموظف الذي كتبته المنشأة عنك لدى المنشأة، وقد تظل الإشعارات وسجل النشاط التي وصلت إلى آخرين من قبل تحمل اسمك وقتها. وإذا كتبت شيئًا في خانة سبب المغادرة، فيُحفظ ما كتبته كما هو بعد إزالة ما يربطه بك. ونحتفظ أيضًا برموز محوّلة من بريدك ورقم هاتفك وجهازك، حتى لا يُعاد بدء الفترات المجانية والحدود بحساب جديد، وبسجل متجر التطبيقات لاشتراكاتك. وقد تبقى البيانات المحذوفة في النسخ الاحتياطية المشفّرة حتى نحو 12 شهرًا. لا يُحتفظ بشيء لأغراض إعلانية.',
    choicesTitle: 'ما الذي يمكنك فعله',
    choicesSummary: 'صدّر سجلاتك، أوقف أي إشعار، أو احذف حسابك.',
    choicesBody:
      'تصدير سجلاتك في أي وقت ومجانًا. يضم ملف JSON ملفك الشخصي، ولكل شركة ما يمكنك رؤيته من القيود والأشخاص وحسابات الموردين والإجازات والتقويم. ويضم CSV وPDF القيود وحسابات الموردين فقط. أما الحضور والعملاء وعروض الأسعار وفواتير العملاء والطلبات والمهام والصور والملفات فليست في أي منها بعد. إيقاف أي إشعار. حذف حسابك والبيانات الشخصية التي فيه. التصدير والحذف كلاهما في الإعدادات، ويُعرض التصدير مرة أخرى عند المغادرة.',
  },
  connectedApps: {
    title: 'التطبيقات المتصلة',
    row: 'التطبيقات المتصلة',
    rowHint: 'مساعدو الذكاء الاصطناعي الذين يمكنهم الوصول إلى حسابك',
    intro:
      'مساعدو الذكاء الاصطناعي الذين سمحت لهم باستخدام حسابك في Waves. عند فصل أحدهم يفقد وصوله فورًا.',
    connectedOn: 'تاريخ الاتصال: {when}',
    disconnect: 'فصل',
    viewOnly: 'للعرض فقط',
    makeViewOnly: 'جعله للعرض فقط',
    allowChanges: 'السماح بالتعديل',
    confirmTitle: 'فصل {name}؟',
    confirmBody: 'سيفقد وصوله إلى حسابك في Waves فورًا. يمكنك ربطه مرة أخرى لاحقًا.',
    disconnected: 'تم فصل {name}.',
    couldNotDisconnect: 'تعذّر الفصل. حاول مرة أخرى.',
    emptyTitle: 'لا توجد تطبيقات متصلة',
    emptyBody: 'سيظهر هنا مساعدو الذكاء الاصطناعي الذين تربطهم بحسابك في Waves.',
    emptyLink: 'كيفية ربط مساعد',
    unnamed: 'تطبيق بلا اسم',
  },
  devices: {
    title: 'الأجهزة',
    row: 'الأجهزة',
    rowHint: 'اطّلع على أماكن تسجيل دخولك',
    intro: 'الهواتف المسجّل دخولها إلى هذا الحساب. المتصفح لا يُسجّل كجهاز، لذا لا يظهر هنا.',
    signedOut: 'تم تسجيل الخروج',
    lastActive: 'آخر نشاط {when}',
    signOutAll: 'تسجيل الخروج من كل مكان آخر',
    signOutAllHint: 'يُسجّل الخروج من كل هاتف ومن كل متصفح آخر. تبقى هذه النافذة مسجّلة الدخول.',
    signedOutAll: {
      zero: 'تم تسجيل الخروج من {n} جهاز.',
      one: 'تم تسجيل الخروج من جهاز واحد.',
      two: 'تم تسجيل الخروج من جهازين.',
      few: 'تم تسجيل الخروج من {n} أجهزة.',
      many: 'تم تسجيل الخروج من {n} جهازًا.',
      other: 'تم تسجيل الخروج من {n} جهاز.',
    },
    none: 'لا توجد هواتف مسجّل دخولها إلى هذا الحساب.',
    historyNote: 'تُعرض آخر ثلاثة أشهر.',
    couldNotSignOut: 'تعذّر تسجيل خروج الأجهزة الأخرى. حاول مرة أخرى.',
  },
  discovery: {
    discoveryRow: 'كيف يعثر عليك الآخرون',
    discoveryRowHint: 'أن يُبحث عنك، وما يراه فريقك',
    discoveryTitle: 'كيف يعثر عليك الآخرون',
    discoveryIntro:
      'من يملك رقمك أو عنوان بريدك مسبقًا يستطيع البحث عنك على Waves. لا أحد يستطيع تصفّح الأشخاص بحثًا عنك، ولا بحث بالاسم إطلاقًا.',
    findTitle: 'ابحث عن شخص',
    discoveryPhone: 'يمكن العثور عليّ برقم هاتفي',
    discoveryPhoneHint: 'تطابق تام فقط. إيقافه لا يُخرجك من الشركات التي أنت فيها بالفعل.',
    discoveryEmail: 'يمكن العثور عليّ ببريدي الإلكتروني',
    discoveryEmailHint: 'تطابق تام فقط، ولعنوان هذا الحساب وحده.',
    discoveryFootnote: 'من عثر عليك بكتابة رقمك سيرى ذلك الرقم — فقد كان لديه أصلًا.',
    visibilityTitle: 'ما يمكن لمن تعمل معهم رؤيته',
    visibilityGroups: 'يمكن لمن في شركاتي رؤية رقمي وبريدي',
    visibilityNobody: 'لا أحد يمكنه رؤيتها',
    saved: 'تم الحفظ',
  },
  feedback: {
    row: 'أرسل ملاحظاتك',
    rowHint: 'أخبرنا بما لا يعمل أو بما ينقص',
    title: 'أرسل ملاحظاتك',
    hint: 'يقرأها إنسان. اكتب ما تشاء — وكلما كان محددًا كان أنفع.',
    placeholder: 'ماذا حدث، أو ما الذي كنت تتمناه',
    send: 'إرسال',
    thanks: 'شكرًا — وصلتنا.',
    thanksBody: 'يقرأ كل رسالة شخص حقيقي. لا نستطيع الرد دائمًا، لكن لا شيء يضيع.',
    another: 'إرسال رسالة أخرى',
    rating: 'كيف تجد Waves Business حتى الآن؟',
    ratingHint: 'اختياري',
    starLabel: {
      one: 'نجمة واحدة',
      two: 'نجمتان',
      few: '{n} نجوم',
      many: '{n} نجمة',
      other: '{n} نجمة',
    },
    starClearHint: 'اخترها مرة أخرى لمسح التقييم',
    attachNote: 'تُرفق نسخة تطبيق الويب حتى نتمكّن من إعادة إنتاج ما رأيته. لا شيء غير ذلك.',
    kindGeneral: 'عام',
    kindBug: 'شيء لا يعمل',
    kindIdea: 'فكرة',
    couldNotSend: 'تعذّر الإرسال الآن. حاول بعد قليل.',
  },
  licenses: {
    row: 'تراخيص المصدر المفتوح',
    title: 'المصدر المفتوح',
    intro: 'بُني Waves Business على برمجيات مفتوحة المصدر. شكرًا لمن صنعها ويصونها.',
    note: 'كلٌّ منها يُستخدم بموجب ترخيصه الخاص، دون تغيير.',
  },
  a11y: {
    skipToContent: 'انتقل إلى المحتوى',
  },
  dash: {
    signInTitle: 'Waves Business',
    signInBody: 'فريقك وأجورك وفواتيرك في مكان واحد.',
    continueWithGoogle: 'المتابعة عبر Google',
    continueWithApple: 'المتابعة عبر Apple',
    doorWelcome: 'أهلًا بك في Waves Business',
    doorSub: 'سجّل الدخول بحسابك في Waves لإدارة عملك.',
    emailLabel: 'البريد الإلكتروني',
    passwordLabel: 'كلمة المرور',
    showPassword: 'إظهار كلمة المرور',
    hidePassword: 'إخفاء كلمة المرور',
    orDivider: 'أو',
    emailPlaceholder: 'you@email.com',
    passwordPlaceholder: 'كلمة المرور',
    passwordSignIn: 'تسجيل الدخول',
    passwordSignUp: 'إنشاء حساب',
    toggleToSignUp: 'جديد هنا؟ أنشئ حسابًا',
    toggleToSignIn: 'لديك حساب بالفعل؟ سجّل الدخول',
    sendMagicLink: 'أرسل لي رمز تسجيل الدخول بالبريد بدلًا من ذلك',
    sendingLink: 'جارٍ الإرسال…',
    linkSentTitle: 'تحقّق من بريدك',
    linkSentBody: 'أرسلنا رمزًا من 6 أرقام إلى {email}. اكتبه هنا.',
    codeLabel: 'رمز تسجيل الدخول',
    codeSubmit: 'تسجيل الدخول',
    codeIncomplete: 'اكتب الأرقام الستة كلها.',
    codeWrong: 'لم ينجح هذا الرمز. تحقّق منه، أو اطلب رمزًا جديدًا.',
    codeOtherEmail: 'استخدم بريدًا آخر',
    notAnEmail: 'لا يبدو هذا عنوان بريد إلكتروني.',
    signingIn: 'جارٍ تسجيل الدخول…',
    guestInstead: 'أو افتح رابط دعوة شاركه أحدهم معك.',
    signOut: 'تسجيل الخروج',
    guestLabel: 'ضيف',
    guestTitle: 'أنت تتصفّح كضيف',
    guestBody: 'سجّل الدخول للاحتفاظ بمجموعاتك وللإضافة في أكثر من واحدة.',
    guestCta: 'تسجيل الدخول',
    loading: 'جارٍ التحميل…',
  },
  invite: {
    title: 'ادعُ أشخاصًا',
    scanToJoin: 'امسح للانضمام',
    copyLink: 'نسخ الرابط',
    copied: 'تم النسخ',
    share: 'مشاركة الدعوة',
    reset: 'إعادة ضبط الرابط',
    resetConfirm: 'إعادة ضبط الرابط؟ كل نسخة شاركتها ستتوقف عن العمل.',
    alreadyHere: {
      zero: 'لا أحد هنا بعد',
      one: 'شخص واحد هنا بالفعل',
      two: 'شخصان هنا بالفعل',
      few: '{n} أشخاص هنا بالفعل',
      many: '{n} شخصًا هنا بالفعل',
      other: '{n} شخص هنا بالفعل',
    },
    trust: 'أي شخص لديه هذا الرابط يمكنه الانضمام إلى {group}، فشاركه مع من تثق بهم.',
    making: 'يتم إنشاء الرابط…',
  },
  theme: {
    label: 'المظهر',
    system: 'الجهاز',
    light: 'فاتح',
    dark: 'داكن',
    lightHint: 'خلفية الخزامى الفاتحة.',
    darkHint: 'أرفق بالعينين ليلًا.',
    currently: 'حاليًا {scheme}',
    systemHint: 'يتبع ما هو مضبوط عليه هذا الجهاز.',
    footnote: 'عند اتباع الجهاز يصير Waves Business داكنًا حين يصير جهازك داكنًا.',
  },
  receipt: {
    openOriginal: 'فتح الأصل',
    close: 'إغلاق',
  },
  settings: {
    title: 'الإعدادات',
    displayName: 'الاسم',
    currency: 'العملة الافتراضية',
    country: 'الدولة',
    paymentHandle: 'عنوان الدفع',
    paymentRail: 'يُدفع عبر',
    save: 'حفظ',
    saved: 'تم الحفظ',
    language: 'اللغة',
    languageBody: 'تغيير هذا يعيد تحميل الصفحة.',
    guestTitle: 'أنت ضيف',
    guestBody: 'أضف بريدًا ليمكن فتح هذا الحساب على جهاز آخر.',
    signOut: 'تسجيل الخروج',
    onlyInApp: 'في التطبيق',
    onlyInAppBody: 'مسح الإيصالات وقول المصروف صوتًا والعمل دون إنترنت — كلها في تطبيق الهاتف.',
    sectionAccount: 'الحساب',
    sectionPreferences: 'التفضيلات',
    sectionData: 'البيانات والخصوصية',
    sectionSecurity: 'الأمان',
    sectionHelp: 'المساعدة',
    languageFootnote:
      'لغة متصفّحك هي الافتراضية، والاختيار هنا يغيّر Waves Business وحده. تبقى المبالغ والتواريخ تابعة لمكانك.',
  },
  unsubscribe: {
    title: 'إيقاف هذه الرسائل؟',
    body: 'سيوقف هذا رسائل Waves وWaves Business البريدية إلى {address}، بما فيها تنبيهات تسجيل الدخول.',
    action: 'إيقاف هذه الرسائل',
    working: 'جارٍ الإيقاف…',
    doneTitle: 'تم إيقاف الرسائل',
    doneBody:
      'لن نرسل رسائل Waves أو Waves Business البريدية إلى هذا العنوان بعد الآن. ستصلك رموز تسجيل الدخول التي تطلبها كالمعتاد.',
    invalidTitle: 'هذا الرابط لا يعمل',
    invalidBody:
      'الرابط غير مكتمل أو غير صالح. افتح إحدى رسائلنا واستخدم الرابط الموجود فيها مرة أخرى.',
    failed: 'لم ينجح ذلك. تحقق من اتصالك وحاول مرة أخرى.',
    retry: 'حاول مرة أخرى',
  },
  exportData: {
    json: 'تنزيل JSON',
    row: 'تصدير البيانات',
    rowHint: 'سجلات شركاتك في ملف، مجانًا',
    accountTitle: 'تصدير بياناتك',
    everythingFree: 'مجاني دائمًا',
    explain:
      'يضم ملف JSON ملفك الشخصي، ولكل شركة ما يمكنك رؤيته من القيود والأشخاص وحسابات الموردين والإجازات والتقويم. ويضم CSV وPDF القيود وحسابات الموردين فقط. وما ليس في أي منها بعد: الحضور والعملاء وعروض الأسعار وفواتير العملاء والطلبات والمهام والصور والملفات.',
    format: 'الصيغة',
    formatJson: 'JSON (الأكثر تفصيلًا)',
    formatCsv: 'CSV (جدول بيانات)',
    formatPdf: 'PDF (قابل للطباعة)',
    whatToExport: 'ما الذي تريد تصديره',
    allMyGroups: 'كل شركاتي',
    preparing: 'جارٍ التحضير…',
    action: 'تصدير',
    ready: 'التصدير جاهز',
    failed: 'تعذّر تصدير بياناتك. حاول مرة أخرى.',
  },
  developers: {
    title: 'المطوّرون',
    intro:
      'ابنِ على بيانات Waves الخاصة بك: رمز لبرنامجك النصي، أو تطبيق يستطيع الآخرون ربطه بحساباتهم.',
    notConfigured: 'واجهة المطوّرين غير مهيّأة في هذا النشر.',
    notConfiguredBody: 'اضبط NEXT_PUBLIC_WAVES_API_URL على عنوان واجهة Waves ثم أعد تحميل الصفحة.',
    copy: 'نسخ',
    copied: 'تم النسخ',
    copyFailed: 'انسخه يدويًا — لم يسمح المتصفّح للصفحة بفعل ذلك.',
    permissions: 'الأذونات',
    signInAgain: 'انتهت جلستك في Waves Business. سجّل الدخول من جديد ثم افتح هذا الرابط مرة أخرى.',
    tokens: {
      title: 'رموز الوصول الشخصية',
      body: 'يتصرّف الرمز نيابةً عنك، ضمن الأذونات التي تختارها فقط. عامله ككلمة مرور ولا تضعه في أي شيء تنشره.',
      empty: 'لم تُنشئ أي رمز بعد.',
      name: 'لأي غرض هو؟',
      namePlaceholder: 'برنامج النسخ الاحتياطي',
      expiryDays: 'ينتهي بعد (أيام)',
      expiryBody: 'اترك الحقل فارغًا لرمز لا ينتهي.',
      create: 'إنشاء رمز',
      creating: 'جارٍ الإنشاء…',
      revoke: 'إبطال',
      revoking: 'جارٍ الإبطال…',
      revokedTag: 'مُبطَل',
      expiredTag: 'منتهٍ',
      expires: 'ينتهي في {date}',
      neverExpires: 'بلا انتهاء',
      lastUsed: 'آخر استخدام في {date}',
      neverUsed: 'لم يُستخدم قط',
      createdTitle: 'رمزك الجديد',
      onlyOnce:
        'انسخه الآن. هذه هي المرة الوحيدة التي يظهر فيها — إذ لا يحتفظ Waves Business إلا ببصمته ولا يمكنه عرضه ثانية.',
    },
    apps: {
      title: 'التطبيقات',
      body: 'يطلب التطبيق الإذن من الآخرين ثم يتصرّف نيابةً عنهم. وكل من يربطه سيرى الاسم والموقع اللذين تكتبهما هنا.',
      empty: 'لم تسجّل أي تطبيق.',
      name: 'الاسم',
      namePlaceholder: 'مقسّم الرحلات',
      description: 'ماذا يفعل',
      website: 'الموقع الإلكتروني',
      redirects: 'عناوين الإعادة',
      redirectsBody: 'عنوان في كل سطر. لن يعيد Waves Business أحدًا إلا إلى عنوان مذكور هنا.',
      kind: 'أين يعمل؟',
      confidential: 'على خادم يستطيع حفظ السر',
      publicClient: 'على هاتف أو في متصفّح، حيث لا يستطيع',
      register: 'تسجيل التطبيق',
      registering: 'جارٍ التسجيل…',
      clientId: 'معرّف العميل',
      rotate: 'سر جديد',
      rotating: 'جارٍ الإنشاء…',
      enable: 'تفعيل',
      disable: 'تعطيل',
      disabledTag: 'معطّل',
      delete: 'حذف',
      deleteConfirm: 'حذف نهائي؟',
      deleting: 'جارٍ الحذف…',
      secretTitle: 'سرّ العميل الجديد',
      secretOnce:
        'انسخه الآن. هذه هي المرة الوحيدة التي يظهر فيها؛ وإنشاء سرّ جديد لا يُخرج أحدًا — إنما يوقف عمل السرّ القديم.',
      publicNote: 'العميل العام بلا سر، وPKCE هو ما يثبت أن الطلب جاء منه فعلًا.',
    },
    connections: {
      title: 'التطبيقات المرتبطة',
      body: 'تطبيقات سمحت لها بالتصرّف نيابةً عنك. وفصل أحدها يُبطل كل رموزه.',
      empty: 'لا شيء مرتبط بحسابك.',
      connected: 'ارتبط في {date}',
      lastUsed: 'آخر استخدام في {date}',
      neverUsed: 'لم يُستخدم بعد',
      disconnect: 'فصل',
      disconnecting: 'جارٍ الفصل…',
    },
    consent: {
      title: 'الموافقة على الوصول',
      wants: 'يريد {app} التصرّف نيابةً عنك',
      by: 'سجّله {owner}',
      website: 'الموقع الإلكتروني',
      ableTo: 'سيتمكّن من:',
      approve: 'موافقة',
      approving: 'جارٍ الموافقة…',
      cancel: 'إلغاء',
      refused: 'لن يعرض Waves Business هذا الطلب.',
      refusedBody:
        'التطبيق، أو العنوان الذي طلب الإعادة إليه، أو الإذن الذي طلبه، لا يطابق ما سجّله مطوّره. لم تتم مشاركة أي شيء ولا يوجد هنا ما يُوافَق عليه.',
      badRequest: 'ينقص هذا الرابط شيء يحتاجه Waves Business، فلا يوجد ما يُوافَق عليه.',
      back: 'العودة إلى صفحة المطوّرين',
    },
    scope: {
      'identity.read': 'رؤية اسمك وصورتك وعملتك الافتراضية.',
      'identity.write': 'تغيير بيانات ملفك الشخصي.',
      'groups.read': 'رؤية مجموعاتك ومن فيها وما على كل شخص.',
      'groups.write': 'إنشاء المجموعات وإعادة تسميتها وإضافة الأشخاص أو إزالتهم.',
      'expenses.read': 'رؤية المصروفات في مجموعاتك.',
      'expenses.write': 'إضافة المصروفات في مجموعاتك وتعديلها وحذفها.',
      'settlements.read': 'رؤية المدفوعات المسجّلة بينك وبين الآخرين.',
      'settlements.write': 'تسجيل المدفوعات وتأكيدها نيابةً عنك.',
      'friends.read': 'رؤية من تدين له ومن يدين لك، في كل المجموعات.',
      'categories.read': 'رؤية فئات مصروفاتك.',
      'categories.write': 'إضافة فئات مصروفاتك وتغييرها وإخفاؤها.',
      offline_access: 'البقاء متصلًا دون أن يسألك مرة أخرى.',
    },
  },
  agents: {
    signedInAs: 'مسجّل الدخول باسم {email}',
    willBeAbleTo: 'إذا وافقت، سيكون بإمكانه:',
    reads: 'قراءة مجموعاتك ومصروفاتك وأرصدتك ومن تتقاسم معهم',
    writes: 'إضافة مصروفات وإنشاء مجموعات وتسجيل التسويات',
    asYou: 'يتصرّف نيابة عنك. يصل إلى ما تصل إليه أنت فقط، ولا شيء غير ذلك.',
    neverMoves: 'لا يمكنه تحويل الأموال. التسويات تُسجَّل فقط؛ الدفع يبقى بيدك.',
    sharing:
      'ما يقرؤه يستلمه مزوّد المساعد ويُعالَج وفق سياسة الخصوصية الخاصة بذلك المزوّد. يمكنك فصله أو جعله للعرض فقط من التطبيقات المتصلة في الإعدادات.',
    deny: 'رفض',
    denying: 'جارٍ الرفض…',
    unverified: 'لم تتحقّق Waves Business من هذا التطبيق.',
    companyLabel: 'الوصول إلى الشركة',
    noCompany: 'بدون شركة (المجموعات الشخصية فقط)',
    companyHelp: 'سيعمل هذا المساعد في شركة واحدة فقط. يمكن لمالك الشركة إيقافه في أي وقت.',
  },
  errors: {
    couldNotLoad: 'تعذّر تحميل هذا. حاول بعد قليل.',
    couldNotSignIn: 'تعذّر تسجيل الدخول. حاول مرة أخرى.',
    passwordTooShort: 'استخدم 8 أحرف على الأقل — عبارة أسهل في التذكّر من لغز.',
    passwordTooCommon: 'هذه من أوّل كلمات المرور التي يجرّبها أي شخص.',
    couldNotSave: 'لم يُحفظ ذلك. حاول بعد قليل.',
    offline: 'يبدو أنك غير متصل. تحقّق من اتصالك وحاول مجدداً.',
    tooMany: 'محاولات كثيرة متتالية. انتظر قليلاً ثم حاول مجدداً.',
    tryAgain: 'حاول مجدداً',
  },
  account: {
    title: 'حسابك',
    you: 'أنت',
    nameTitle: 'ما اسمك؟',
    nameHint: 'يرى فريقك هذا الاسم.',
    namePlaceholder: 'اسمك',
    nameSave: 'حفظ',
    nameSkip: 'تخطَّ الآن',
    yourAccount: 'حسابك',
    yourAccountHint: 'اسمك، وأين أنت، والطرق إلى حسابك',
    guestTitle: 'حساب ضيف',
    guestBody:
      'كل ما أدخلته محفوظ بالفعل وهو ملكك. اربط حساب Google أو Apple متى أردت الوصول إليه من جهاز آخر — سيحتفظ بهذا الحساب بدل أن يبدأ حسابًا جديدًا.',
    detailsTitle: 'بياناتك',
    displayNameHint: 'يراه كل من في شركاتك.',
    countryNotSet: 'غير محدد',
    currencyFromCountry: 'يُضبط حسب بلدك',
    addressTitle: 'العنوان',
    addressHint: 'لا يُرسل إليه شيء. محفوظ لسجلك فقط.',
    addressPlaceholder: 'الشارع، المدينة، الرمز البريدي',
    signInMethodsTitle: 'طرق تسجيل الدخول',
    signInMethodsBody: 'اربط حسابًا وستتمكّن من تسجيل الدخول به في المرة القادمة، من أي جهاز.',
    signInFootnote: 'من يرى رقمك وبريدك أمر تختاره أنت: الإعدادات، الخصوصية، كيف يجدك الناس.',
    emailAddress: 'البريد الإلكتروني',
    alreadyAdded: 'مضاف بالفعل: {value}',
    notAddedYet: 'لم يُضَف بعد',
    link: 'ربط',
    linkProvider: 'ربط {provider}',
    linked: 'مرتبط',
    payingTitle: 'الدفع',
    howPeoplePayYou: 'كيف يدفع لك الناس',
    settlesWith: 'تُسوَّى عبر {rails}',
    handleWrong: 'هذا لا يبدو مثل {hint}.',
    railLinkNote: 'من يدفع لك يدفع بضغطة واحدة. Waves Business لا يلمس المال أبدًا.',
    railManualNote: 'من يدفع لك يرى هذا ويدفع من تطبيق مصرفه. Waves Business لا يلمس المال أبدًا.',
    nothingToAdd: 'لا شيء تضيفه — سيسجّل الناس ما دفعوه لك يدويًا.',
  },
  notifications: {
    title: 'الإشعارات',
    rowHint: 'ما يخبرك به تطبيق الهاتف والبريد',
    neverSpam: 'لا يرسل Waves Business بريدًا عن القيود اليومية.',
    pushSection: 'الإشعارات الفورية',
    pushOnWeb: 'تقرّر هذه ما يرسله إليك تطبيق الهاتف. لا يُرسل شيء إلى هذا المتصفّح.',
    involvesMe: 'الدعوات والانضمام',
    involvesMeBody: 'عند إضافتك إلى شركة، أو حين يطلب أحد الانضمام بصفته شخصًا موجودًا في قائمتها.',
    companyUpdates: 'تحديثات الشركة',
    companyUpdatesBody: 'الإجازات والمصروفات والدفعات والمهام والتقويم والشكاوى في شركتك.',
    emailSection: 'عبر البريد',
    emailAll: 'راسلني بالبريد',
    emailAllBody: 'عند إضافتك إلى شركة. تنبيه الأمان عند تسجيل دخول جديد يصل مهما كان هذا الإعداد.',
    footnote:
      'يحتفظ تطبيق الهاتف بكل هذا في صندوقه سواء وصل إشعار أم لا. لديك حساب واحد لـ Waves Business وتطبيق Waves، لذا تسري هذه المفاتيح على الاثنين.',
  },
};

export const STRINGS_BY_LANGUAGE: Record<Language, WebStrings> = {
  [Language.En]: en,
  [Language.Ta]: ta,
  [Language.Hi]: hi,
  [Language.Ar]: ar,
};

export function stringsFor(language: Language): WebStrings {
  return STRINGS_BY_LANGUAGE[language];
}

/** Substitute `{name}` placeholders. */
export function fill(template: string, values: Record<string, string | number>): string {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.replaceAll(`{${key}}`, String(value)),
    template,
  );
}
