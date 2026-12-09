import type {AppIntentInvocation, AppIntentsModule} from './types';

import NativeExpensifyAppIntents from './NativeExpensifyAppIntents';

function isRecord(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}

/** The spec can only type params as an untyped object, so they are checked here instead of being cast */
function toInvocation(invocation: {id: string; name: string; params: unknown; createdAt: number}): AppIntentInvocation {
    return {...invocation, params: isRecord(invocation.params) ? invocation.params : {}};
}

const AppIntents: AppIntentsModule = {
    addInvocationListener(listener) {
        if (!NativeExpensifyAppIntents) {
            return {remove: () => {}};
        }
        return NativeExpensifyAppIntents.onInvocation((invocation) => listener(toInvocation(invocation)));
    },
    async getPendingInvocations() {
        if (!NativeExpensifyAppIntents) {
            return [];
        }
        const invocations = await NativeExpensifyAppIntents.getPendingInvocations();
        return invocations.map(toInvocation);
    },
    async removePendingInvocation(invocationID) {
        await NativeExpensifyAppIntents?.removePendingInvocation(invocationID);
    },
    async setEntityCatalog(kind, entities) {
        await NativeExpensifyAppIntents?.setEntityCatalog(kind, entities);
    },
    clearAll() {
        NativeExpensifyAppIntents?.clearAll();
    },
};

export default AppIntents;
export type * from './types';
