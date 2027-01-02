import {useSearchResultsContext} from '@components/Search/SearchContext';
import type {SelectedTransactions} from '@components/Search/types';

import {canResolveTransactionCard} from '@libs/CardUtils';
import getSelectedTransactionOwnerAccountID from '@libs/getSelectedTransactionOwnerAccountID';
import {canEditFieldOfMoneyRequest, isArchivedReport} from '@libs/ReportUtils';
import {isManualDistanceRequest, isOdometerDistanceRequest, isPerDiemRequest} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportActions, ReportNameValuePairs, Transaction} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection} from 'react-native-onyx';

import useLoadSearchCardData from './useLoadSearchCardData';
import useNonPersonalAndWorkspaceCardList from './useNonPersonalAndWorkspaceCardList';
import useOnyx from './useOnyx';
import useOutstandingReportsByPolicyID from './useOutstandingReportsByPolicyID';

/** Whether the selected expenses can be moved to another report together. */
function useCanMoveSelectedTransactions(selectedTransactions: SelectedTransactions, allTransactions: OnyxCollection<Transaction>, allReportActions: OnyxCollection<ReportActions>): boolean {
    const {currentSearchResults} = useSearchResultsContext();
    const outstandingReportsByPolicyID = useOutstandingReportsByPolicyID();
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const nonPersonalAndWorkspaceCards = useNonPersonalAndWorkspaceCardList();
    // "Auto report" cannot read a card's absence as no access until every card has arrived.
    const {areCardsLoaded: isSearchCardListComplete} = useLoadSearchCardData();

    const selectedTransactionsKeys = Object.keys(selectedTransactions);

    // The bulk actions render outside SearchScopeProvider, so live Onyx can miss name-value pairs only the snapshot has,
    // like the card statement ID that blocks the move. Live values still win where both have a field.
    const snapshotReportNameValuePairs: Record<string, ReportNameValuePairs> = {};
    for (const id of selectedTransactionsKeys) {
        const key = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${selectedTransactions[id]?.transaction?.reportID}` as const;
        const snapshotEntry = currentSearchResults?.data?.[key];
        if (snapshotEntry) {
            snapshotReportNameValuePairs[key] = {...snapshotEntry, ...reportNameValuePairs?.[key]};
        }
    }
    const moveReportNameValuePairs = isEmptyObject(snapshotReportNameValuePairs) ? reportNameValuePairs : {...reportNameValuePairs, ...snapshotReportNameValuePairs};

    // `every` returns true for an empty selection, so check the length too. The destination page has nothing to move.
    const canAllTransactionsBeMoved =
        selectedTransactionsKeys.length > 0 &&
        selectedTransactionsKeys.every((id) => {
            const entry = selectedTransactions[id];
            // A group selected under its own key has no transaction to move
            if (!entry?.transaction) {
                return false;
            }
            // The bulk actions render outside SearchScopeProvider, so live Onyx can miss an archive flag only the snapshot has
            if (isArchivedReport(currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${entry.transaction.reportID}`])) {
                return false;
            }
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${entry.policyID}` as const;
            return canEditFieldOfMoneyRequest({
                reportAction: entry.reportAction,
                fieldToEdit: CONST.EDIT_REQUEST_FIELD.REPORT,
                outstandingReportsByPolicyID,
                transaction: entry.transaction,
                report: entry.report,
                policy: currentSearchResults?.data?.[policyKey] ?? policies?.[policyKey],
                reportNameValuePairs: moveReportNameValuePairs,
                reportActions: allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${entry.transaction.reportID}`],
                rules,
            });
        });
    if (!canAllTransactionsBeMoved) {
        return false;
    }

    // These checks only see the loaded page. The backend enforces the same rules on the full set.
    const moveOwnerAccountIDs = new Set<number>();
    let moveHasUnknownOwner = false;
    for (const id of selectedTransactionsKeys) {
        const transactionEntry = selectedTransactions[id];
        if (!transactionEntry) {
            continue;
        }
        const ownerAccountID = getSelectedTransactionOwnerAccountID(id, transactionEntry, {cardList, nonPersonalAndWorkspaceCards, allReports, allTransactions});
        if (typeof ownerAccountID === 'number') {
            moveOwnerAccountIDs.add(ownerAccountID);
        } else {
            moveHasUnknownOwner = true;
        }
    }
    const moveHasMultipleOwners = moveOwnerAccountIDs.size > 1 || (moveHasUnknownOwner && (moveOwnerAccountIDs.size > 0 || selectedTransactionsKeys.length > 1));
    if (!moveHasMultipleOwners) {
        return true;
    }

    // For selections across submitters, offer only Auto report when every expense has a resolved owner, is on a
    // card the mover can resolve, and does not depend on the destination workspace. Otherwise hide the flow.
    // The backend resolves each destination through the card. No card, or a feed they do not administer, fails
    // the whole request.
    return (
        moveOwnerAccountIDs.size > 1 &&
        !moveHasUnknownOwner &&
        selectedTransactionsKeys.every((id) => {
            const transaction = selectedTransactions[id]?.transaction ?? allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`];
            if (!canResolveTransactionCard(transaction, nonPersonalAndWorkspaceCards, isSearchCardListComplete)) {
                return false;
            }
            return !(isPerDiemRequest(transaction) || isManualDistanceRequest(transaction) || isOdometerDistanceRequest(transaction));
        })
    );
}

export default useCanMoveSelectedTransactions;
