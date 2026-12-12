/**
 * Tells whether a workspace has failed exports that an admin can export again now, without a Search request.
 */
import {hasFailedExportsToRetry} from '@libs/FailedExportRetryUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import useOnyxState from './useOnyxState';

function useHasFailedExportsToRetry(policyID: string | undefined): boolean {
    return useOnyxState((state) => !!policyID && hasFailedExportsToRetry(state[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`], state), {shouldUseLiveData: true});
}

export default useHasFailedExportsToRetry;
