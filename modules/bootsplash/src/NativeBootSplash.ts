import type {TurboModule} from 'react-native';

import {TurboModuleRegistry} from 'react-native';

// React Native codegen only reads a spec declared as an exported `interface Spec`.
// eslint-disable-next-line rulesdir/no-inline-named-export, @typescript-eslint/consistent-type-definitions
export interface Spec extends TurboModule {
    /** Plays the native exit animation and resolves once the splash is gone. With a view tag, it first waits up to 5 seconds for that view to appear on screen. */
    hide: (viewTag: number | null) => Promise<void>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('BootSplash');
