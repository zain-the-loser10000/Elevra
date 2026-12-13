/**
 * @file NativeSoundPlayer.js
 * @module native-modules/NativeSoundPlayer
 * @description Plays a short sound bundled with the app (Android: res/raw/<name>). Null where the
 * native side does not exist yet (iOS), so call it as `NativeSoundPlayer?.play(name)`.
 * @flow strict-local
 */

import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  +play: (name: string) => void;
}

export default (TurboModuleRegistry.get<Spec>('NativeSoundPlayer'): ?Spec);
