/**
 * Digital Asset Links: the statement that lets the Android app claim this site's
 * links.
 *
 * A join link is an ordinary https URL (`https://app.wavs.co.in/join#token`), and
 * without this document Android has no way to know the app is entitled to it —
 * so tapping an invite in WhatsApp opened the web page and left the person to
 * find the app themselves. With it, and `autoVerify` on the app's intent filter,
 * Android fetches this at install time, checks the signing certificate of the
 * installed package against the list below, and from then on sends the link
 * straight to the app. Nothing is asked of the person and there is no chooser.
 *
 * WHICH FINGERPRINTS. Play App Signing re-signs every upload with a key Google
 * holds, so the certificate a phone sees is *not* the one the build was made
 * with. Every certificate an installed copy may carry has to be listed, or links
 * silently stop opening the app for that copy: Play's app signing certificate,
 * and the upload certificate (release APKs handed round for testing carry it).
 * Both are on the Play Console page "App signing" of *this* app. They are set in
 * `ANDROID_APP_CERT_SHA256`; the keys of Waves do not belong here.
 *
 * They are not secrets. A certificate fingerprint is a public identifier — this
 * whole document is meant to be fetched by anyone, and Google's own crawler is
 * one of the readers.
 *
 * The path is fixed by the spec and is not negotiable: exactly
 * `/.well-known/assetlinks.json`, served as JSON over https with no redirect.
 * Android follows no redirects here, so a host that bounces this to a CDN or to
 * a trailing slash fails verification with no error anywhere a person can see.
 */

/** The Android package the statement is about — `expo.android.package`. */
const PACKAGE = 'app.waves.business';

/**
 * SHA-256 of every certificate a legitimate install can be signed with, from
 * `ANDROID_APP_CERT_SHA256` (comma-separated, colon form).
 *
 * Add to the list, never replace it: an older release stays installed on phones
 * long after the key that signed it stopped being used. Unset or malformed
 * entries are left out, so the document then claims nothing.
 */
export function certFingerprints(value = process.env.ANDROID_APP_CERT_SHA256): string[] {
  return (value ?? '')
    .split(',')
    .map((entry) => entry.trim().toUpperCase())
    .filter((entry) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(entry));
}

export const runtime = 'nodejs';

export function GET(): Response {
  const fingerprints = certFingerprints();
  // An empty statement list is valid, and says no app may claim these links.
  if (fingerprints.length === 0) return Response.json([]);
  return Response.json(
    [
      {
        // `handle_all_urls` is what makes this an App Links statement rather
        // than only a login-credential one; `get_login_creds` lets the phone's
        // password manager offer this site's saved credentials in the app.
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: PACKAGE,
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ],
    {
      headers: {
        // Android re-checks periodically rather than once, and Google's
        // verification service caches on its own. A day is long enough to save
        // the traffic and short enough that adding a fingerprint takes effect
        // without waiting on a redeploy of anything else.
        'Cache-Control': 'public, max-age=86400',
      },
    },
  );
}
