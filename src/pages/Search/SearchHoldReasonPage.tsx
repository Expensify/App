import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import {useSearchQueryContext, useSearchResultsContext, useSearchSelectionActions, useSearchSelectionContext} from '@components/Search/SearchContext';
import {getRowsCheckedInExcludedGroups} from '@components/Search/selectionBuilders';

import useAncestors from '@hooks/useAncestors';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useTransactionsByID from '@hooks/useTransactionsByID';

import {clearErrorFields, clearErrors} from '@libs/actions/FormActions';
import {putOnHold, putTransactionsOnHold} from '@libs/actions/IOU/Hold';
import {queueBulkExpenseAction} from '@libs/actions/Search';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {createIOUActionForReportIDLookup, getIOUActionsByTransactionID} from '@libs/ReportActionsUtils';
import {getAllMatchingExpenseActionQuery} from '@libs/SearchUIUtils';
import {getFieldRequiredErrors} from '@libs/ValidationUtils';

import type {SearchReportActionsParamList} from '@navigation/types';

import HoldReasonFormView from '@pages/iou/HoldReasonFormView';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/MoneyRequestHoldReasonForm';
import type {Report} from '@src/types/onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {reportsByIDsSelector} from '@selectors/Report';
import {transactionViolationsByIDsSelector} from '@selectors/TransactionViolations';
import React, {useEffect} from 'react';
import Onyx from 'react-native-onyx';

type SearchHoldReasonPageProps =
    | PlatformStackScreenProps<SearchReportActionsParamList, typeof SCREENS.SEARCH.DYNAMIC_MONEY_REQUEST_REPORT_HOLD_TRANSACTIONS>
    | PlatformStackScreenProps<SearchReportActionsParamList, typeof SCREENS.SEARCH.TRANSACTION_HOLD_REASON_RHP>;

function SearchHoldReasonPage({route}: SearchHoldReasonPageProps) {
    const {translate} = useLocalize();
    const isBulkHold = route.name === SCREENS.SEARCH.DYNAMIC_MONEY_REQUEST_REPORT_HOLD_TRANSACTIONS;
    const {reportID} = route.params ?? {};
    const dynamicBackPath = useDynamicBackPath(DYNAMIC_ROUTES.HOLD_TRANSACTIONS.path);
    const backTo = isBulkHold ? dynamicBackPath : route.params.backTo;
    const {selectedTransactionIDs, selectedTransactions, excludedTransactions, areAllMatchingItemsSelected} = useSearchSelectionContext();
    const {currentSearchKey, currentSearchQueryJSON} = useSearchQueryContext();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const {currentSearchResults} = useSearchResultsContext();
    const {accountID: currentUserAccountID, login: currentUserLogin} = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);

    const relevantTransactionIDs = isBulkHold ? selectedTransactionIDs : Object.keys(selectedTransactions);
    const [selectedTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, {selector: transactionViolationsByIDsSelector(relevantTransactionIDs)});
    const [relevantTransactions] = useTransactionsByID(relevantTransactionIDs);

    // Subscribe only to the reports the hold flow reads: every transaction's expense report and its thread report
    // (taken from the selection on the single-hold path, or from the report's IOU actions on the bulk path).
    // The report actions are subscribed to so the thread report ID is reactive when the IOU actions load after mount.
    const [reportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
    const transactionsByID = new Map(relevantTransactions.map((transaction) => [transaction.transactionID, transaction]));
    const iouActionsByTransactionID = isBulkHold ? getIOUActionsByTransactionID(reportActions) : undefined;
    const relevantReportIDs = new Set<string>();
    for (const transactionID of relevantTransactionIDs) {
        const selection = selectedTransactions[transactionID];
        const transactionReportID = (transactionsByID.get(transactionID) ?? selection?.transaction)?.reportID;
        if (transactionReportID) {
            relevantReportIDs.add(transactionReportID);
        }
        const childReportID = isBulkHold ? iouActionsByTransactionID?.get(transactionID)?.childReportID : selection?.reportAction?.childReportID;
        if (childReportID) {
            relevantReportIDs.add(childReportID);
        }
    }
    const [relevantReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: reportsByIDsSelector([...relevantReportIDs])});
    const {isOffline} = useNetwork();

    const selectedTransactionsList = Object.values(selectedTransactions);
    const isSubmitter = report ? report.ownerAccountID === currentUserAccountID : selectedTransactionsList.some((t) => t.ownerAccountID === currentUserAccountID);

    const ancestors = useAncestors(report);
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    // "Select all" can cover more expenses than are loaded, so the backend holds every match.
    const shouldQueueOnServer = !isBulkHold && areAllMatchingItemsSelected;
    const holdSelectedExpenses = async ({comment}: FormOnyxValues<typeof ONYXKEYS.FORMS.MONEY_REQUEST_HOLD_FORM>) => {
        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
            return;
        }
        if (shouldQueueOnServer) {
            queueBulkExpenseAction(
                CONST.SEARCH.BULK_ACTION_TYPES.HOLD,
                getAllMatchingExpenseActionQuery(currentSearchQueryJSON, excludedTransactions, currentSearchResults?.data, currentSearchKey),
                getRowsCheckedInExcludedGroups(selectedTransactions, excludedTransactions),
                comment,
            );
            clearSelectedTransactions();
            Navigation.goBack();
            return;
        }

        const [rules, introSelected] = await Onyx.multiGet([ONYXKEYS.COLLECTION.RULE, ONYXKEYS.NVP_INTRO_SELECTED]);
        const isTrackIntentUser = isTrackIntentUserSelector(introSelected);
        if (isBulkHold) {
            putTransactionsOnHold({
                transactionsID: selectedTransactionIDs,
                allReports: relevantReports,
                comment,
                reportID,
                reportActions,
                isOffline,
                currentUserLogin: currentUserLogin ?? '',
                currentUserAccountID,
                allTransactionViolations: selectedTransactionViolations,
                transactions: relevantTransactions,
                isTrackIntentUser,
                delegateAccountID,
                rules,
                ancestors,
            });
            clearSelectedTransactions(true);
        } else {
            const transactionIDs = Object.keys(selectedTransactions);
            const getIOUAction = createIOUActionForReportIDLookup();
            // relevantReports is a render snapshot, so each hold starts from the totals the previous hold on the same
            // report returned. Otherwise every hold subtracts from the original totals and the last one overwrites the others.
            const updatedReports = new Map<string, Report>();
            for (const transactionID of transactionIDs) {
                const transactionThreadReportID = selectedTransactions[transactionID].reportAction?.childReportID;
                const transactionViolations = selectedTransactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`];
                const transaction = transactionsByID.get(transactionID) ?? selectedTransactions[transactionID].transaction;
                const transactionReportActions = currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transaction?.reportID}`];
                const transactionReportKey = `${ONYXKEYS.COLLECTION.REPORT}${transaction?.reportID}`;

                const updatedReport = putOnHold({
                    transactionID,
                    transaction,
                    comment,
                    initialReportID: transactionThreadReportID,
                    initialReport: relevantReports?.[`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`],
                    transactionReport: updatedReports.get(transactionReportKey) ?? relevantReports?.[transactionReportKey],
                    transactionReportActions,
                    isOffline,
                    currentUserLogin: currentUserLogin ?? '',
                    currentUserAccountID,
                    transactionViolations,
                    isTrackIntentUser,
                    delegateAccountID,
                    rules,
                    ancestors,
                    getIOUAction,
                });
                if (updatedReport) {
                    updatedReports.set(transactionReportKey, updatedReport);
                }
            }
            clearSelectedTransactions();
        }

        Navigation.goBack();
    };

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.MONEY_REQUEST_HOLD_FORM>) => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.MONEY_REQUEST_HOLD_FORM> = getFieldRequiredErrors(values, [INPUT_IDS.COMMENT], translate);

        if (!values.comment) {
            errors.comment = translate('common.error.fieldRequired');
        }

        return errors;
    };

    useEffect(() => {
        clearErrors(ONYXKEYS.FORMS.MONEY_REQUEST_HOLD_FORM);
        clearErrorFields(ONYXKEYS.FORMS.MONEY_REQUEST_HOLD_FORM);
    }, []);

    const expenseCount = isBulkHold ? selectedTransactionIDs.length : Object.keys(selectedTransactions).length;

    return (
        <HoldReasonFormView
            onSubmit={holdSelectedExpenses}
            validate={validate}
            expenseCount={expenseCount}
            backTo={backTo}
            isSubmitter={isSubmitter}
            enabledWhenOffline={!shouldQueueOnServer}
        />
    );
}

export default SearchHoldReasonPage;
