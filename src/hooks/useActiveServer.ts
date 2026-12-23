import {resolveActiveServer} from '@libs/ApiUtils';
import type {ActiveServerState} from '@libs/ApiUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import useEnvironment from './useEnvironment';
import useOnyx from './useOnyx';

function useActiveServer(): ActiveServerState {
    // This hook is allowed to read the raw value, since it resolves it against the environment
    // eslint-disable-next-line core/no-restricted-syntax
    const [storedServer] = useOnyx(ONYXKEYS.ACTIVE_SERVER);
    const {environment} = useEnvironment();

    return resolveActiveServer(storedServer, environment);
}

export default useActiveServer;
