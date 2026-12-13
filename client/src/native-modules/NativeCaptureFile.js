/**
 * @file NativeCaptureFile.js
 * @module native-modules/NativeCaptureFile
 * @description Camera recordings waiting in the app's cache: read one and delete it, or delete all
 * that are left. Null where the native side does not exist yet (iOS).
 * @flow strict-local
 */

import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  +take: (path: string) => Promise<string>;
  +purge: () => void;
}

export default (TurboModuleRegistry.get<Spec>('NativeCaptureFile'): ?Spec);
