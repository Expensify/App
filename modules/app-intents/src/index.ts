import type {AppIntentsModule} from './types';

const AppIntents: AppIntentsModule = {
    addInvocationListener() {
        return {remove: () => {}};
    },
    emitPendingInvocations() {},
    removePendingInvocation() {
        return Promise.resolve();
    },
    clearAll() {},
};

export default AppIntents;
export type * from './types';
