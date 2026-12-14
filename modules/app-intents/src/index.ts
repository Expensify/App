import type {AppIntentsModule} from './types';

/** App Intents are an iOS feature, so on web there is nothing queued */
const AppIntents: AppIntentsModule = {
    addInvocationListener() {
        return {remove: () => {}};
    },
    getPendingInvocations() {
        return Promise.resolve([]);
    },
    removePendingInvocation() {
        return Promise.resolve();
    },
    clearAll() {},
};

export default AppIntents;
export type * from './types';
