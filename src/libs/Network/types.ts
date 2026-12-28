import type {Server} from '@libs/ApiUtils';

import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

/** The session and server a request attempt was sent with */
type SentRequestState = {
    /** The authToken the request was sent with, or null when it was sent without one */
    authToken: string | null;

    /** The type of the session's authToken when the request was sent, such as a copilot (delegate) token */
    authTokenType: ValueOf<typeof CONST.AUTH_TOKEN_TYPES> | null;

    /** The server that was active when the request was sent, so its answer can be dropped after a switch to a server with another database */
    server: Server;
};

export default SentRequestState;
