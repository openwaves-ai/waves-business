/**
 * The published Terms and Privacy Policy, on the website, in the app's
 * language. These are the documents the stores ask a paywall and a sign-in
 * screen to link to; the in-app Privacy screen is settings, not the policy.
 *
 * The privacy policy and the deletion page are Waves Business' own, at the addresses
 * in `link-host.json`. Until they are published there, the Waves pages stand in, and
 * `app.config.ts` stops a store build.
 */

import * as WebBrowser from 'expo-web-browser';

import linkHost from '../../link-host.json';
import { reportHandled } from './observability';
import { SITE_URL } from './webUrl';

const SITE = SITE_URL;
/** The languages the site publishes these pages in; anything else gets English. */
const SITE_LANGUAGES = new Set(['en', 'ta', 'hi', 'ar']);

export type LegalDoc = 'terms' | 'privacy' | 'deletion';

/** The Waves pages, live today. One set of terms covers both apps. */
const WAVES_PAGE: Record<LegalDoc, string> = {
  terms: 'terms',
  privacy: 'privacy',
  deletion: 'delete-account',
};

export function legalUrl(doc: LegalDoc, language: string): string {
  const lang = SITE_LANGUAGES.has(language) ? language : 'en';
  const { published, privacy, deletion } = linkHost.legal;
  const page = published ? { ...WAVES_PAGE, privacy, deletion }[doc] : WAVES_PAGE[doc];
  return `${SITE}/${lang}/${page}`;
}

/** Open the page in an in-app browser sheet. */
export function openLegal(doc: LegalDoc, language: string): void {
  WebBrowser.openBrowserAsync(legalUrl(doc, language)).catch((error: unknown) => {
    reportHandled(error, `legal.open.${doc}`);
  });
}
