import type {Session} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

/** Whether this page should move to the shared host. It reads only the URL, cookies, sessionStorage and the browser's online flag, so it can run while rendering. */
type ShouldRedirectToSharedProductHost = () => boolean;

/**
 * Moves this page to the shared host. Resolves to true once the page is leaving, or to false when it stays and startup should continue.
 * The session is the one the move starts with. The move checks the live session itself before the token request and again before it navigates, and stays if that isn't an ordinary session of the same account.
 */
type RedirectToSharedProductHost = (session: OnyxEntry<Session>) => Promise<boolean>;

export type {RedirectToSharedProductHost, ShouldRedirectToSharedProductHost};
