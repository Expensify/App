import type {Session} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

/** Whether this page should move to the shared host. It reads only the URL, cookies, sessionStorage and the browser's online flag, so it can run while rendering. */
type ShouldRedirectToSharedProductHost = () => boolean;

/**
 * Moves this page to the shared host. Resolves to true once the page is leaving, or to false when it stays and startup should continue.
 * The session is the one the move starts with. Until it navigates with a token, the move watches the live session itself and stays if that ever stops being an ordinary session of the same account.
 */
type RedirectToSharedProductHost = (session: OnyxEntry<Session>) => Promise<boolean>;

export type {RedirectToSharedProductHost, ShouldRedirectToSharedProductHost};
