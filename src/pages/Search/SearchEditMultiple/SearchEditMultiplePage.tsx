import {ModalActions} from '@components/Modal/Global/ModalContext';
import {useSearchQueryContext, useSearchResultsContext, useSearchSelectionActions, useSearchSelectionContext} from '@components/Search/SearchContext';

import useConfirmModal from '@hooks/useConfirmModal';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import usePersonalPolicy from '@hooks/usePersonalPolicy';
import type {StartWithLoading} from '@hooks/usePressLoading';

import {canQueueBulkAction} from '@libs/actions/BulkAction';
import {updateMultipleMoneyRequests} from '@libs/actions/IOU/BulkEdit';
import {queueBulkEditExpenses, queueBulkEditSelectedExpenses} from '@libs/actions/Search';
import Navigation from '@libs/Navigation/Navigation';
import {isReportApproved, isSettled} from '@libs/ReportUtils';
import {getAllMatchingExpenseActionQuery, getSearchBulkEditExpenseOwnerAccountID, getSearchBulkEditPolicyID} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {TransactionChanges} from '@src/types/onyx/Transaction';

import {isActingAsDelegateSelector} from '@selectors/Account';
import React, {useState} from 'react';
import Onyx from 'react-native-onyx';

import type {EditMultiplePickerRoutes} from './EditMultipleExpensesForm';

import EditMultipleExpensesForm from './EditMultipleExpensesForm';
import {getTransactionEditContext, withSnapshotReportActions, withSnapshotReports, withSnapshotTransactions} from './SearchEditMultipleUtils';

const PICKER_ROUTES: EditMultiplePickerRoutes = {
    getCategoryRoute: () => ROUTES.SEARCH_EDIT_MULTIPLE_CATEGORY_RHP,
    getTagRoute: (tagListIndex) => ROUTES.SEARCH_EDIT_MULTIPLE_TAG_RHP.getRoute(tagListIndex),
    getTaxRoute: () => ROUTES.SEARCH_EDIT_MULTIPLE_TAX_RHP,
    getAttendeesRoute: () => ROUTES.SEARCH_EDIT_MULTIPLE_ATTENDEES_RHP,
};

// The fields the backend sets on every expense matching a Select all search
const SELECT_ALL_FIELDS = [
    CONST.EDIT_REQUEST_FIELD.MERCHANT,
    CONST.EDIT_REQUEST_FIELD.DESCRIPTION,
    CONST.EDIT_REQUEST_FIELD.CATEGORY,
    CONST.EDIT_REQUEST_FIELD.REIMBURSABLE,
    CONST.EDIT_REQUEST_FIELD.BILLABLE,
];

const BULK_EDIT_FIELDS = new Set<string>(CONST.BULK_ACTION.EDIT_EXPENSES_FIELDS);

function SearchEditMultiplePage() {
    const {translate} = useLocalize();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const {currentSearchHash, currentSearchKey, currentSearchQueryJSON} = useSearchQueryContext();
    const {currentSearchResults} = useSearchResultsContext();
    const {excludedTransactions} = useSearchSelectionContext();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const {showConfirmModal} = useConfirmModal();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const personalPolicy = usePersonalPolicy();
    const delegateAccountID = useDelegateAccountID();
    const [isActingAsDelegate = false] = useOnyx(ONYXKEYS.ACCOUNT, {selector: isActingAsDelegateSelector});
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const [draftTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID}`);
    const selectedTransactionIDs = draftTransaction?.selectedTransactionIDs ?? [];
    const areAllMatchingItemsSelected = !!draftTransaction?.areAllMatchingItemsSelected;
    const [allTransactions] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION);
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [allReportActions] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS);
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [personalDetailsList] = usePersonalDetailsByIDs(
        selectedTransactionIDs.map((transactionID) => {
            const iouReportID = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]?.reportID;
            return allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]?.ownerAccountID;
        }),
    );

    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);

    const snapshotData = currentSearchResults?.data;
    const mergedTransactions = withSnapshotTransactions(allTransactions, snapshotData);
    const mergedReportActions = withSnapshotReportActions(allReportActions, snapshotData);
    const mergedReports = withSnapshotReports(allReports, snapshotData);

    const selectedTransactionContexts = selectedTransactionIDs.flatMap((transactionID) => {
        const context = getTransactionEditContext(transactionID, mergedTransactions, mergedReports, mergedReportActions, policies);
        return context ? [context] : [];
    });

    // Expenses on approved or paid reports are finalized records. Editing them in bulk is allowed for admins, but it
    // needs an explicit confirmation first so a large selection can't quietly rewrite them.
    const finalizedTransactionCount = selectedTransactionContexts.filter(({report}) => isReportApproved({report}) || isSettled(report)).length;

    const policyID = getSearchBulkEditPolicyID(selectedTransactionIDs, activePolicyID, mergedTransactions, mergedReports);
    const selectedExpensesOwnerAccountID = getSearchBulkEditExpenseOwnerAccountID(selectedTransactionIDs, currentUserAccountID, mergedTransactions, mergedReports);
    const policy = policyID ? policies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`] : undefined;

    const [isSaving, setIsSaving] = useState(false);

    const clearSelectionAndDismiss = () => {
        // Bulk edit can start from report (ID-based selection) or search (map-based selection),
        // so clear both stores to keep deselection behavior consistent.
        clearSelectedTransactions(true);
        clearSelectedTransactions();

        Navigation.dismissToPreviousRHP();
    };

    const commit = (changes: TransactionChanges, startWithLoading?: StartWithLoading) => {
        setIsSaving(true);

        const applyChanges = async () => {
            const [allPolicyCategories, allPolicyTags, allPolicyTagsLoadingStates, rules] = await Onyx.multiGet([
                ONYXKEYS.COLLECTION.POLICY_CATEGORIES,
                ONYXKEYS.COLLECTION.POLICY_TAGS,
                ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE,
                ONYXKEYS.COLLECTION.RULE,
            ]);
            updateMultipleMoneyRequests({
                translate,
                isVendorMatchingBetaEnabled,
                transactionIDs: selectedTransactionIDs,
                changes,
                bulkEditTagChanges: draftTransaction?.bulkEditTagChanges,
                policy,
                reports: mergedReports,
                transactions: mergedTransactions,
                reportActions: mergedReportActions,
                policyCategories: allPolicyCategories,
                policyTags: allPolicyTags,
                policyTagsLoadingStates: allPolicyTagsLoadingStates,
                violations: allTransactionViolations,
                reportNameValuePairs,
                hash: currentSearchHash,
                allPolicies: policies,
                currentUserAccountID,
                delegateAccountID,
                personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
                personalDetailsList,
                getCurrencyDecimals,
                getCurrencySymbol,
                rules,
            });
            clearSelectionAndDismiss();
        };

        if (!startWithLoading) {
            applyChanges();
            return;
        }
        return startWithLoading(applyChanges);
    };

    const queueEditOfAllMatchingExpenses = async (changes: TransactionChanges) => {
        const {action} = await showConfirmModal({
            title: translate('search.bulkActions.editAllSelectedExpensesTitle'),
            prompt: translate('search.bulkActions.editAllSelectedExpensesConfirmation'),
            confirmText: translate('common.yesContinue'),
            cancelText: translate('common.cancel'),
        });
        if (action !== ModalActions.CONFIRM) {
            return;
        }
        queueBulkEditExpenses(getAllMatchingExpenseActionQuery(currentSearchQueryJSON, excludedTransactions, snapshotData, currentSearchKey), changes);
        clearSelectedTransactions();
        Navigation.dismissToPreviousRHP();
    };

    const save = async (changes: TransactionChanges, startWithLoading?: StartWithLoading) => {
        if (Object.keys(changes).length === 0) {
            Navigation.dismissToPreviousRHP();
            return;
        }

        if (areAllMatchingItemsSelected) {
            await queueEditOfAllMatchingExpenses(changes);
            return;
        }

        if (finalizedTransactionCount > 0) {
            const {action} = await showConfirmModal({
                title: translate('search.bulkActions.editFinalizedExpensesTitle'),
                prompt: translate('search.bulkActions.editFinalizedExpensesConfirmation', {count: finalizedTransactionCount, total: selectedTransactionContexts.length}),
                confirmText: translate('common.yesContinue'),
                cancelText: translate('common.cancel'),
            });
            if (action !== ModalActions.CONFIRM) {
                return;
            }
        }

        // The job can't set the other fields, so those edits go one by one.
        const canQueueBulkEdit = canQueueBulkAction(selectedTransactionIDs.length, isActingAsDelegate) && Object.keys(changes).every((field) => BULK_EDIT_FIELDS.has(field));
        if (canQueueBulkEdit) {
            const reportIDs = selectedTransactionContexts
                .map(({report}) => report?.reportID)
                .filter((reportID): reportID is string => !!reportID && reportID !== CONST.REPORT.UNREPORTED_REPORT_ID);
            queueBulkEditSelectedExpenses(selectedTransactionIDs, changes, [...new Set(reportIDs)]);
            clearSelectionAndDismiss();
            return;
        }

        commit(changes, startWithLoading);
    };

    return (
        <EditMultipleExpensesForm
            // Select all edits expenses that aren't loaded, and the backend skips the ones the user can't edit, so the loaded ones don't lock any field.
            transactionContexts={areAllMatchingItemsSelected ? [] : selectedTransactionContexts}
            reports={mergedReports}
            policyID={policyID}
            ownerAccountID={selectedExpensesOwnerAccountID}
            description={translate('search.bulkActions.editMultipleDescription')}
            isSaving={isSaving}
            pickerRoutes={PICKER_ROUTES}
            fields={areAllMatchingItemsSelected ? SELECT_ALL_FIELDS : undefined}
            onBackButtonPress={Navigation.goBack}
            onSave={save}
        />
    );
}

export default SearchEditMultiplePage;
