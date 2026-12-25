import type { ConfigContext, ExpoConfig } from 'expo/config';

import { version } from './package.json';

/**
 * Adds to `app.json` what differs between builds: the version, which is the one
 * in `package.json`, and the number Android tells a newer build by, from
 * `ANDROID_VERSION_CODE`.
 *
 * @param context - What Expo read from `app.json`.
 * @returns The app's configuration.
 */
export default function configure({ config }: ConfigContext): ExpoConfig {
  return {
    ...config,
    name: config.name ?? 'Pandemonium',
    slug: config.slug ?? 'pandemonium',
    version,
    android: { ...config.android, versionCode: Number(process.env.ANDROID_VERSION_CODE ?? 1) },
  };
}
