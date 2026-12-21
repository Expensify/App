import {getPolicyExpenseChatGroupKey} from '@libs/OnyxIndexes';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import useOnyxState from './useOnyxState';

/**
 * Returns the workspace chat a member owns on a workspace. It reads the chat's ID from the Onyx index and then that
 * one report, so the caller re-renders when this chat changes and not on a write to any other report.
 */
function usePolicyExpenseChat(ownerAccountID: number | undefined, policyID: string | undefined): OnyxEntry<Report> {
    return useOnyxState(
        (state) => {
            if (!ownerAccountID || !policyID) {
                return undefined;
            }
            const reportID = state[`${ONYXKEYS.INDEXES.POLICY_EXPENSE_CHAT_IDS_BY_POLICY_ID_AND_OWNER}${getPolicyExpenseChatGroupKey(policyID, ownerAccountID)}`]?.at(0);
            return reportID ? state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] : undefined;
        },
        // The workspace chat of the current user is rarely part of a Search snapshot, and the index is built from live reports.
        {shouldUseLiveData: true},
    );
}

export default usePolicyExpenseChat;
