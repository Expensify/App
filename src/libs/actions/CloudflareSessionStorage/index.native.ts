import type {ReadCloudflareSession, RemoveCloudflareSession, SaveCloudflareSession} from './types';

/**
 * Native: unreachable. QA auth is structurally off (isQAAuthConfigured() returns false on native), so there is
 * never a session to keep. A real implementation needs a synchronous read that is ready before the first request.
 */
const readCloudflareSession: ReadCloudflareSession = () => null;

const saveCloudflareSession: SaveCloudflareSession = () => {};

const removeCloudflareSession: RemoveCloudflareSession = () => {};

export {readCloudflareSession, removeCloudflareSession, saveCloudflareSession};
