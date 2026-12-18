/**
 * Edits every expense of a multi-receipt confirmation at once. The expenses are still drafts here, so saving writes
 * the values onto each draft instead of sending them to the server, and the user lands back on the confirmation.
 */
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useTransactionDraftValues from '@hooks/useTransactionDraftValues';

import {updateMultipleDraftMoneyRequests} from '@libs/actions/IOU/BulkEdit';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Growl from '@libs/Growl';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getCurrency} from '@libs/TransactionUtils';

import EditMultipleExpensesForm from '@pages/Search/SearchEditMultiple/EditMultipleExpensesForm';
import type {EditMultiplePickerRoutes} from '@pages/Search/SearchEditMultiple/EditMultipleExpensesForm';
import {getDraftTransactionEditContext} from '@pages/Search/SearchEditMultiple/SearchEditMultipleUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Transaction} from '@src/types/onyx';
import type {TransactionChanges} from '@src/types/onyx/Transaction';

import React, {useState} from 'react';

const PICKER_ROUTES: EditMultiplePickerRoutes = {
    getCategoryRoute: () => createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_EDIT_MULTIPLE_CATEGORY.path),
    getTagRoute: (tagListIndex) => createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_EDIT_MULTIPLE_TAG.getRoute(tagListIndex)),
    getTaxRoute: () => createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_EDIT_MULTIPLE_TAX.path),
    getAttendeesRoute: () => createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_EDIT_MULTIPLE_ATTENDEES.path),
};

function DynamicIOURequestStepEditMultiplePage() {
    const {translate} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_EDIT_MULTIPLE.path);
    const [bulkEditDraft] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID}`);
    const policyID = bulkEditDraft?.bulkEditPolicyID;
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(policyID)}`);
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(policyID)}`);
    const draftTransactions = useTransactionDraftValues();

    const selectedTransactionIDs = new Set(bulkEditDraft?.selectedTransactionIDs ?? []);
    const transactions = draftTransactions.filter((transaction): transaction is Transaction => !!transaction && selectedTransactionIDs.has(transaction.transactionID));
    const transactionCurrencies = new Set(transactions.map((transaction) => getCurrency(transaction)));
    const sharedCurrency = transactionCurrencies.size === 1 ? [...transactionCurrencies].at(0) : undefined;

    const [isSaving, setIsSaving] = useState(false);

    const goBack = () => {
        Navigation.goBack(backPath);
    };

    const save = (changes: TransactionChanges) => {
        setIsSaving(true);
        if (Object.keys(changes).length > 0) {
            updateMultipleDraftMoneyRequests({
                transactions,
                changes,
                bulkEditTagChanges: bulkEditDraft?.bulkEditTagChanges,
                policy,
                policyTags,
                iouType: bulkEditDraft?.bulkEditIOUType,
                currentUserAccountID,
                getCurrencyDecimals,
            });
            Growl.success({bodyText: translate('iou.updatedExpenses', {count: transactions.length})});
        }
        goBack();
    };

    return (
        <EditMultipleExpensesForm
            transactionContexts={transactions.map((transaction) =>
                getDraftTransactionEditContext(transaction, policy, bulkEditDraft?.bulkEditReportType, bulkEditDraft?.bulkEditIsNegativeAmountAllowed),
            )}
            policyID={policyID}
            defaultCurrency={sharedCurrency}
            ownerAccountID={currentUserAccountID}
            description={translate('iou.editMultipleDescription')}
            isSaving={isSaving}
            pickerRoutes={PICKER_ROUTES}
            onBackButtonPress={goBack}
            onSave={save}
        />
    );
}

export default DynamicIOURequestStepEditMultiplePage;
