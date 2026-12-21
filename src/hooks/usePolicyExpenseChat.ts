import {useIsOnSearch} from '@components/Search/SearchScopeProvider';

import {getPolicyExpenseChatGroupKey} from '@libs/OnyxIndexes';
import {getPolicyExpenseChat} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import useOnyxState from './useOnyxState';

/**
 * Returns the workspace chat a member owns on a workspace. It reads the chat's ID from the Onyx index and then that
 * one report, so the caller re-renders when this chat changes and not on a write to any other report.
 */
function usePolicyExpenseChat(ownerAccountID: number | undefined, policyID: string | undefined): OnyxEntry<Report> {
    const isOnSearch = useIsOnSearch();

    return useOnyxState((state) => {
        if (!ownerAccountID || !policyID) {
            return undefined;
        }
        // On Search the chat has to come from the reports of the Search snapshot, which the state view returns for
        // the report collection. The index is built from live reports, so it can't answer for a snapshot.
        if (isOnSearch) {
            return getPolicyExpenseChat(ownerAccountID, policyID, state[ONYXKEYS.COLLECTION.REPORT] ?? {});
        }
        const reportID = state[`${ONYXKEYS.INDEXES.POLICY_EXPENSE_CHAT_IDS_BY_POLICY_ID_AND_OWNER}${getPolicyExpenseChatGroupKey(policyID, ownerAccountID)}`]?.at(0);
        return reportID ? state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] : undefined;
    });
}

export default usePolicyExpenseChat;
