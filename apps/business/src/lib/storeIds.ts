/**
 * This app's own App Store record.
 *
 * Empty until Waves Business has an app record in App Store Connect. The number
 * is `ascAppId` in eas.json and comes from App Information, "Apple ID". Never use
 * the number of Waves here: the update bar and the review link would send people
 * to the other app.
 */
const APP_STORE_ID = (process.env.EXPO_PUBLIC_APP_STORE_ID ?? '').trim();

/** The store page, or null while this app has no App Store id. */
export const APP_STORE_URL = /^\d+$/.test(APP_STORE_ID)
  ? `itms-apps://apps.apple.com/app/id${APP_STORE_ID}`
  : null;
