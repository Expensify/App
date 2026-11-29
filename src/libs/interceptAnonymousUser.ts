import type {Session as SessionType} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import * as Session from './actions/Session';

/**
 * Checks if user is anonymous. If true, shows the sign in modal, else,
 * executes the callback.
 */
const interceptAnonymousUser = (callback: () => void, session: OnyxEntry<SessionType>) => {
    const isAnonymousUser = Session.isAnonymousUser(session);
    if (isAnonymousUser) {
        Session.signOutAndRedirectToSignIn(session, undefined);
    } else {
        callback();
    }
};

export default interceptAnonymousUser;
