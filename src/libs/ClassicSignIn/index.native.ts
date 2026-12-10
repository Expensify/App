/**
 * Native apps sign in and out without the browser, so they never open the Expensify Classic pages.
 */
import type {
    CanOpenClassicSignIn,
    ForgetClassicSignOut,
    NoteSignedInSession,
    OpenClassicSignIn,
    OpenClassicSignOutAfter,
    PreventClassicSignInDuring,
    TakeClassicSignInDestination,
} from './types';

const openClassicSignIn: OpenClassicSignIn = () => () => {};

const canOpenClassicSignIn: CanOpenClassicSignIn = () => true;

const openClassicSignOutAfter: OpenClassicSignOutAfter = () => {};

const preventClassicSignInDuring: PreventClassicSignInDuring = () => {};

const forgetClassicSignOut: ForgetClassicSignOut = () => {};

const noteSignedInSession: NoteSignedInSession = () => {};

const takeClassicSignInDestination: TakeClassicSignInDestination = () => undefined;

export {canOpenClassicSignIn, forgetClassicSignOut, noteSignedInSession, openClassicSignIn, openClassicSignOutAfter, preventClassicSignInDuring, takeClassicSignInDestination};
