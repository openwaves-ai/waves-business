/** Where to get the app: the store links on the join page. */

/** The Android application id, as in `app.json`. */
export const ANDROID_PACKAGE = 'app.waves.business';

/** This app's own App Store id, or empty until it has one. Never the id of Waves. */
export const APP_STORE_ID = /^\d+$/.test(process.env.NEXT_PUBLIC_APP_STORE_ID?.trim() ?? '')
  ? (process.env.NEXT_PUBLIC_APP_STORE_ID ?? '').trim()
  : '';
export const APP_STORE_URL = APP_STORE_ID ? `https://apps.apple.com/app/id${APP_STORE_ID}` : null;

export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;
