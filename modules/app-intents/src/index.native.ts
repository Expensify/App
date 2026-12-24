import type {AppIntentInvocation, AppIntentsModule} from './types';

import NativeExpensifyAppIntents from './NativeExpensifyAppIntents';

function isRecord(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}

/** The spec cannot type params, so they are checked here */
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
    emitPendingInvocations() {
        NativeExpensifyAppIntents?.emitPendingInvocations();
    },
    async removePendingInvocation(invocationID) {
        await NativeExpensifyAppIntents?.removePendingInvocation(invocationID);
    },
    clearAll() {
        NativeExpensifyAppIntents?.clearAll();
    },
};

export default AppIntents;
export type * from './types';
