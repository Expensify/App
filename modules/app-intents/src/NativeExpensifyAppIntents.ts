import type {CodegenTypes, TurboModule} from 'react-native';

import {TurboModuleRegistry} from 'react-native';

type NativeAppIntentInvocation = {
    id: string;
    name: string;
    params: CodegenTypes.UnsafeObject;
    createdAt: number;
};

type NativeAppIntentEntity = {
    id: string;
    title: string;
    subtitle?: string;
    metadata?: CodegenTypes.UnsafeObject;
};

// We need to export the interface inline for proper TypeScript type inference with TurboModules
// eslint-disable-next-line rulesdir/no-inline-named-export, @typescript-eslint/consistent-type-definitions
export interface Spec extends TurboModule {
    readonly onInvocation: CodegenTypes.EventEmitter<NativeAppIntentInvocation>;
    getPendingInvocations: () => Promise<NativeAppIntentInvocation[]>;
    removePendingInvocation: (invocationID: string) => Promise<void>;
    setEntityCatalog: (kind: string, entities: NativeAppIntentEntity[]) => Promise<void>;
    clearAll: () => void;
}

// `get` rather than `getEnforcing`: the module is not linked on Android, where this is null and the API does nothing
export default TurboModuleRegistry.get<Spec>('ExpensifyAppIntents');
