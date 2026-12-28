#!/usr/bin/env node
// Point the generated iOS project at this app's own distribution profile, and write the
// ExportOptions.plist for `xcodebuild -exportArchive`. Run after `expo prebuild`:
//   node scripts/ios-signing.mjs --team ABCDE12345 --profile "Waves Business App Store" \
//     --bundle app.waves.business --options /tmp/ExportOptions.plist [--project apps/business]
//
// Only the app target gets a profile. Passing the same settings to xcodebuild would reach
// every CocoaPods target too, and those refuse a profile.

import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values: a } = parseArgs({
  options: {
    team: { type: 'string' },
    profile: { type: 'string' },
    bundle: { type: 'string' },
    options: { type: 'string' },
    project: { type: 'string', default: 'apps/business' },
  },
});
for (const k of ['team', 'profile', 'bundle', 'options']) {
  if (!a[k]) throw new Error(`missing --${k}`);
}
// These land in a project file and a plist: refuse anything that would need escaping.
if (!/^[A-Z0-9]{10}$/.test(a.team)) throw new Error('--team is not an Apple team id');
if (!/^[\w .:()-]+$/.test(a.profile)) {
  throw new Error('Name the provisioning profile with letters, digits, spaces and . : ( ) - only');
}
if (!/^[\w.-]+$/.test(a.bundle)) throw new Error('--bundle is not a bundle id');

const root = resolve(a.project);
const { IOSConfig } = createRequire(join(root, 'package.json'))('expo/config-plugins');
IOSConfig.ProvisioningProfile.setProvisioningProfileForPbxproj(root, {
  profileName: a.profile,
  appleTeamId: a.team,
  buildConfiguration: 'Release',
  codeSignIdentity: 'Apple Distribution',
});

writeFileSync(
  a.options,
  `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>export</string>
  <key>signingStyle</key><string>manual</string>
  <key>signingCertificate</key><string>Apple Distribution</string>
  <key>teamID</key><string>${a.team}</string>
  <key>provisioningProfiles</key>
  <dict><key>${a.bundle}</key><string>${a.profile}</string></dict>
  <key>manageAppVersionAndBuildNumber</key><false/>
  <key>uploadSymbols</key><true/>
</dict>
</plist>
`,
);
console.log(`Release signs ${a.bundle} with its App Store profile`);
