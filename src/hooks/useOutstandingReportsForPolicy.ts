/**
 * Returns the open and submitted expense reports of one workspace, read through useOnyxState.
 * Consumers re-render only when that workspace's outstanding reports change.
 */
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import useOnyxState from './useOnyxState';
import {outstandingReportsByPolicyIDSelector} from './useOutstandingReportsByPolicyID';

function useOutstandingReportsForPolicy(policyID: string | undefined): OnyxCollection<Report> {
    return useOnyxState((state) => outstandingReportsByPolicyIDSelector(state[ONYXKEYS.COLLECTION.REPORT])[policyID ?? CONST.DEFAULT_NUMBER_ID], {
        // Reports are Search snapshot keys, but which reports can take expenses must not change on Search
        shouldUseLiveData: true,
        // The selector keeps a policy's previous object while its reports are unchanged, so a reference compare is enough
        selectorEquality: Object.is,
    });
}

export default useOutstandingReportsForPolicy;
