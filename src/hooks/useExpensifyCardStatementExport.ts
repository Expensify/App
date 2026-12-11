import {useAllReportsTransactionsAndViolations} from '@components/OnyxListItemProvider';
import {useSearchQueryContext, useSearchSelectionActions, useSearchSelectionContext} from '@components/Search/SearchContext';
import type {SearchQueryJSON} from '@components/Search/types';

import {getExpensifyCardStatementPDF} from '@libs/actions/CompanyCards';
import {exportSearchItemsToCSV} from '@libs/actions/Search';
import {getExpensifyCardSettlementsCSVParams, getExpensifyCardStatementParamsFromFeed} from '@libs/ExpensifyCardStatementUtils';
import type {ExpensifyCardStatementSelection} from '@libs/ExpensifyCardStatementUtils';
import {serializeQueryJSONForBackend} from '@libs/SearchQueryUtils';

import {useEffect, useRef} from 'react';

import useDecisionModal from './useDecisionModal';
import useExpensifyCardStatementPDFDownloadModal from './useExpensifyCardStatementPDFDownloadModal';
import useLocalize from './useLocalize';
import useNetwork from './useNetwork';

type UseExpensifyCardStatementExportParams = {
    queryJSON: SearchQueryJSON | undefined;
    expensifyCardStatementSelection: ExpensifyCardStatementSelection | undefined;
};

/**
 * Bundles the Expensify Card statement exports (the PDF statement download and the settlement CSV export) so the
 * bulk-actions hook stays within the file line limit. Both flows share the same multi-feed guard, modal helpers and
 * latest-selection ref, so they live together here.
 */
function useExpensifyCardStatementExport({queryJSON, expensifyCardStatementSelection}: UseExpensifyCardStatementExportParams) {
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {currentSearchKey} = useSearchQueryContext();
    const {areAllMatchingItemsSelected} = useSearchSelectionContext();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const allReportsTransactionsAndViolations = useAllReportsTransactionsAndViolations();
    const {showDecisionModal} = useDecisionModal();
    const {showExpensifyCardStatementPDFDownloadModal, closeExpensifyCardStatementPDFDownloadModal} = useExpensifyCardStatementPDFDownloadModal();

    // The menu snapshots its items, so the handlers re-read the latest selection through this ref.
    const expensifyCardStatementSelectionRef = useRef(expensifyCardStatementSelection);
    useEffect(() => {
        expensifyCardStatementSelectionRef.current = expensifyCardStatementSelection;
    }, [expensifyCardStatementSelection]);

    // Identifies the most recent statement export. A request's failure handler only acts while it is still
    // the latest, so an older export that the user has since replaced cannot close the newer one's modal.
    const expensifyCardStatementRequestIDRef = useRef(0);

    const showOfflineModal = () => {
        showDecisionModal({
            title: translate('common.youAppearToBeOffline'),
            prompt: translate('common.offlinePrompt'),
            secondOptionText: translate('common.buttonConfirm'),
        });
    };

    const showDownloadErrorModal = () => {
        showDecisionModal({
            title: translate('common.downloadFailedTitle'),
            prompt: translate('common.downloadFailedDescription'),
            secondOptionText: translate('common.buttonConfirm'),
        });
    };

    const showExpensifyCardStatementMultiFeedAlert = () => {
        showDecisionModal({
            title: translate('search.expensifyCardStatementPDF.title'),
            prompt: translate('search.expensifyCardStatementPDF.oneFeedAtATime'),
            secondOptionText: translate('common.buttonConfirm'),
        });
    };

    const exportExpensifyCardStatementPDF = () => {
        if (isOffline) {
            showOfflineModal();
            return;
        }

        const selection = expensifyCardStatementSelectionRef.current;
        if (!selection) {
            return;
        }

        if (selection.hasMultipleFeeds) {
            showExpensifyCardStatementMultiFeedAlert();
            return;
        }

        const feed = selection.feeds.at(0);
        if (!feed) {
            return;
        }

        const statementParams = getExpensifyCardStatementParamsFromFeed(feed);
        const {entryIDs} = statementParams;
        const requestID = ++expensifyCardStatementRequestIDRef.current;

        // Only surface the failure while this is still the latest export, so a superseded request can't close a newer modal.
        const showStatementError = () => {
            if (requestID !== expensifyCardStatementRequestIDRef.current) {
                return;
            }
            closeExpensifyCardStatementPDFDownloadModal();
            showDownloadErrorModal();
        };

        showExpensifyCardStatementPDFDownloadModal({statementParams}).then(() => {
            // The modal is gone, so retire this request: a response that lands later must not reopen it, since a
            // show call with the same id after close pushes a new modal instead of updating the old one.
            if (requestID === expensifyCardStatementRequestIDRef.current) {
                expensifyCardStatementRequestIDRef.current++;
            }

            // The promise resolves once the modal has finished hiding, so the selection clears after the flow is
            // done, like the other bulk actions.
            clearSelectedTransactions();
        });
        getExpensifyCardStatementPDF(statementParams.policyID, statementParams.feedCountry, entryIDs)
            ?.then((response) => {
                const statementKey = response?.statementKey;
                if (typeof statementKey !== 'string' || statementKey.length === 0) {
                    // Without a statementKey the modal can never resolve to a downloadable file, so surface the error
                    // instead of leaving it stuck on the loading state.
                    showStatementError();
                    return;
                }

                // Sync the modal to the server's cache key, but only while this is still the latest export. The
                // entryIDs alone are not enough: a cancel + re-scope + re-export of the same settlement can produce
                // a stale earlier response with matching entryIDs but a different scope, so gate on the request id.
                if (requestID !== expensifyCardStatementRequestIDRef.current) {
                    return;
                }
                showExpensifyCardStatementPDFDownloadModal({statementParams: {...statementParams, statementKey}});
            })
            .catch(showStatementError);
    };

    const exportExpensifyCardSettlementsCSV = async () => {
        if (isOffline) {
            showOfflineModal();
            return;
        }
        const selection = expensifyCardStatementSelectionRef.current;
        if (selection?.hasMultipleFeeds) {
            showExpensifyCardStatementMultiFeedAlert();
            return;
        }
        const jsonQuery = queryJSON ? serializeQueryJSONForBackend({...queryJSON, searchKey: currentSearchKey}) : (JSON.stringify(queryJSON) ?? '');
        const parameters = getExpensifyCardSettlementsCSVParams(selection, areAllMatchingItemsSelected, jsonQuery, translate('export.expensifyCardSettlements'));
        if (!parameters) {
            return;
        }
        let didFail = false;
        await exportSearchItemsToCSV(
            parameters,
            () => {
                didFail = true;
                showDownloadErrorModal();
            },
            translate,
            allReportsTransactionsAndViolations,
        );
        if (!didFail) {
            clearSelectedTransactions(undefined, true);
        }
    };

    return {exportExpensifyCardStatementPDF, exportExpensifyCardSettlementsCSV};
}

export default useExpensifyCardStatementExport;
