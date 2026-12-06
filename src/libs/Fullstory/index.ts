import {isSupportAuthToken} from '@userActions/Session';

import CONST from '@src/CONST';
import getEnvironment from '@src/libs/Environment/getEnvironment';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Session} from '@src/types/onyx';

import {FullStory, init, isInitialized} from '@fullstory/browser';
import Onyx from 'react-native-onyx';

import type {FSPageLike, Fullstory} from './types';

import {getChatFSClass, shouldInitializeFullstory} from './common';

// Keep the last identity dispatched without a synchronous throw, even across shutdowns, because FullStory remembers it.
let identifiedAccountID: number | undefined;
// Avoid repeating an account switch shutdown while recorder readiness is still pending.
let shutdownAccountID: number | undefined;
let latestIdentifyRequestID = 0;

// Use connectWithoutView because it is only for fullstory initialization
let fullstorySession: Session = {};
Onyx.connectWithoutView({
    key: ONYXKEYS.SESSION,
    callback: (value) => (fullstorySession = value ?? {}),
});

// Placeholder Browser API does not support Manual Page definition
class FSPage implements FSPageLike {
    start() {}
}

const FS: Fullstory = {
    Page: FSPage,

    getChatFSClass,

    init: () => {},

    onReady: async () =>
        new Promise((resolve) => {
            if (!isInitialized()) {
                init({orgId: 'o-1WN56P-na1'}, resolve);

                // FS init function might have a race condition with the head snippet. If the head snipped is loaded first,
                // then the init function will not call the resolve function, and we'll never identify the user logging in,
                // and we need to call resolve manually. We're adding a 1s timeout to make sure the init function has enough
                // time to call the resolve function in case it ran successfully.
                setTimeout(resolve, 1000);
            } else {
                FullStory(CONST.FULLSTORY.OPERATION.OBSERVE, {type: 'start', callback: resolve});
            }
        }),

    shouldInitialize: (userMetadata, envName, session) => shouldInitializeFullstory(userMetadata, envName, session) && !isSupportAuthToken(session),

    consent: (shouldConsent) => FullStory(CONST.FULLSTORY.OPERATION.SET_IDENTITY, {consent: shouldConsent}),

    identify: (userMetadata) => {
        /**
         * Sets the FullStory user identity based on the provided metadata information.
         * If the metadata does not contain an email, the user identity is anonymized.
         * If the metadata contains an accountID, the user identity is defined with it.
         */
        FullStory(CONST.FULLSTORY.OPERATION.SET_IDENTITY, {
            uid: String(userMetadata.accountID),
            properties: userMetadata,
        });
    },

    consentAndIdentify: (userMetadata, session) => {
        // Missing metadata must also cancel any identification that is still waiting.
        const requestID = ++latestIdentifyRequestID;

        // On the first subscribe for UserMetadata, this function will be called. We need
        // to confirm that we actually have any value here before proceeding.
        if (!userMetadata?.accountID) {
            return;
        }

        try {
            // We only use FullStory in production environment. We need to check this here
            // after the init function since this function is also called on updates for
            // UserMetadata onyx key.
            getEnvironment().then((envName: string) => {
                if (requestID !== latestIdentifyRequestID) {
                    return;
                }

                if (!FS.shouldInitialize(userMetadata, envName, session)) {
                    // On web, if we started FS at some point in a browser, it will run forever. So let's shut it down if we don't want it to run.
                    if (isInitialized()) {
                        FullStory(CONST.FULLSTORY.OPERATION.SHUTDOWN);
                    }
                    return;
                }

                const hasSwitchedAccount = identifiedAccountID !== undefined && identifiedAccountID !== userMetadata.accountID;

                if (isInitialized()) {
                    // End the previous session explicitly to avoid the SDK's internal re-identification shutdown path.
                    if (hasSwitchedAccount && shutdownAccountID !== userMetadata.accountID) {
                        FullStory(CONST.FULLSTORY.OPERATION.SHUTDOWN);
                        shutdownAccountID = userMetadata.accountID;
                    }

                    // If Fullstory was already initialized, we might have shutdown the session. So let's
                    // restart it before identifying the user.
                    FullStory(CONST.FULLSTORY.OPERATION.RESTART);
                }

                FS.onReady().then(() => {
                    // A newer update may have changed accounts or shut down recording while this call waited.
                    if (requestID !== latestIdentifyRequestID) {
                        return;
                    }

                    // Allow a new shutdown on retry if consent or identification throws synchronously.
                    shutdownAccountID = undefined;
                    FS.consent(true);
                    const localMetadata = userMetadata;
                    localMetadata.environment = envName;
                    FS.identify(localMetadata);
                    identifiedAccountID = userMetadata.accountID;
                });
            });
        } catch (e) {
            // error handler
        }
    },

    anonymize: () => FullStory(CONST.FULLSTORY.OPERATION.SET_IDENTITY, {anonymous: true}),

    getSessionId: async () => {
        if (!isInitialized()) {
            return;
        }
        return FullStory('getSessionAsync', {format: 'id'});
    },

    getSessionURL: async () => {
        if (!isInitialized()) {
            return;
        }
        return FullStory('getSessionAsync', {format: 'url'});
    },

    event: (eventName, eventProperties) => {
        if (!isInitialized()) {
            return;
        }
        FullStory(CONST.FULLSTORY.OPERATION.TRACK_EVENT, {name: eventName, properties: eventProperties ?? {}});
    },

    log: (level, message) => {
        if (!isInitialized()) {
            return;
        }
        // Browser SDK doesn't support log levels the same way as native SDK
        // The level parameter is kept for API consistency across platforms
        FullStory('log', {msg: message});
    },

    setUserVars: (userVars) => {
        if (!isInitialized()) {
            return;
        }
        FullStory(CONST.FULLSTORY.OPERATION.SET_PROPERTIES, {
            type: 'user',
            properties: userVars,
            schema: {
                properties: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention -- FullStory schema uses external snake_case keys.
                    nps_response_date: 'date',
                    // eslint-disable-next-line @typescript-eslint/naming-convention -- FullStory schema uses external snake_case keys.
                    nudged_date: 'date',
                },
            },
        });
    },

    resetIdleTimer: () => {
        // resetIdleTimer is not available in the browser SDK
        // It's a mobile-only feature
    },
};

// Use connectWithoutView because it is only for fullstory initialization
Onyx.connectWithoutView({
    key: ONYXKEYS.USER_METADATA,
    callback: (value) => FS.consentAndIdentify(value, fullstorySession),
});

export default FS;
