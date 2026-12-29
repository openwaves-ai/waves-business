/**
 * What makes an update a Waves Business update. Waves publishes the same way, from
 * code that looks the same, so every publish is held against `ota-identity.json`
 * before anything is signed or uploaded.
 */

import { X509Certificate, createPrivateKey } from 'node:crypto';
import { readFileSync } from 'node:fs';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

export const IDENTITY = read('../ota-identity.json');

/** Update labels of this app. Waves uses `native-<n>`. */
export const RUNTIME = /^business-[1-9][0-9]{0,5}$/;

/** Throws unless the exported config and its runtimes are this app's. */
export function assertBusinessUpdate({ config, runtimes, platforms, channel }) {
  const wrong = [];
  const same = (name, actual, expected) => {
    if (actual !== expected) wrong.push(`${name} is ${actual ?? 'missing'}, not ${expected}`);
  };
  same('slug', config?.slug, IDENTITY.slug);
  same('owner', config?.owner, IDENTITY.owner);
  same('projectId', config?.extra?.eas?.projectId, IDENTITY.projectId);
  same('Android package', config?.android?.package, IDENTITY.package);
  same('iOS bundle id', config?.ios?.bundleIdentifier, IDENTITY.package);
  if (!IDENTITY.channels.includes(channel)) wrong.push(`channel is ${channel}`);
  for (const platform of platforms) {
    const runtime = runtimes?.[platform];
    if (!RUNTIME.test(runtime ?? '')) wrong.push(`${platform} runtime is ${runtime ?? 'missing'}`);
    else same(`${platform} runtime`, runtime, config.runtimeVersion);
  }
  if (wrong.length > 0) throw new Error(`not a Waves Business update: ${wrong.join('; ')}`);
}

/** The certificate phones trust. Throws when it is the Waves one, or not the pair of `privateKey`. */
export function businessCertificate(path, privateKey) {
  const certificate = new X509Certificate(readFileSync(path));
  if (certificate.fingerprint256 === IDENTITY.wavesCertificateSha256)
    throw new Error('this is the Waves certificate, not the one of Waves Business');
  if (privateKey) {
    let key;
    try {
      key = createPrivateKey(privateKey);
    } catch {
      // Never the parser's own words: they can quote the key.
      throw new Error('the signing key is not a readable PEM private key');
    }
    if (!certificate.checkPrivateKey(key))
      throw new Error('the signing key does not belong to the certificate in the app');
  }
  return certificate;
}

/** A production update has to be one a store build could have shipped. */
export function assertReadyForPublic(linkHost = read('../link-host.json')) {
  if (linkHost.current !== linkHost.intended)
    throw new Error(`invite links still point to ${linkHost.current} (link-host.json)`);
  if (!linkHost.legal.published)
    throw new Error('the policy and deletion pages are not published (link-host.json)');
}
