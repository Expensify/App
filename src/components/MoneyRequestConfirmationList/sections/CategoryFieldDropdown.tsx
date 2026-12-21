import CategoryPickerModal from '@components/CategoryPicker/CategoryPickerModal';
import type {DropdownFieldRenderProps} from '@components/DropdownField';
import {useConfirmationFields} from '@components/MoneyRequestConfirmationFields/context';
import usePolicyCategoriesForConfirmation from '@components/MoneyRequestConfirmationList/hooks/usePolicyCategoriesForConfirmation';
import type {ListItem} from '@components/SelectionList/types';

import useCreateAndApplyCategory from '@hooks/useCreateAndApplyCategory';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';
import usePolicyData from '@hooks/usePolicyData';
import useReportOrReportDraft from '@hooks/useReportOrReportDraft';
import useUpdateTransactionCategory from '@hooks/useUpdateTransactionCategory';

import {shouldUseTransactionDraft} from '@libs/IOUUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {isCurrentUserSubmitter} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';

type CategoryFieldDropdownProps = DropdownFieldRenderProps & {
    /** ID of the expense the picked category is written to */
    transactionID: string;

    /** Policy the categories belong to */
    policy: OnyxEntry<OnyxTypes.Policy>;

    /** Category the expense already holds, so the list can mark it */
    selectedCategory: string;

    /** Whether the user can add a category to the workspace from the list */
    canAddCategory: boolean;
};

/**
 * The category list, in the container anchored to the expense form's category row. Mounted only once the row is
 * opened, keeping its Onyx subscriptions off the form's first render, and saves through the same hook the
 * full-page selector uses so both leave the expense in the same state.
 */
function CategoryFieldDropdown({transactionID, policy, selectedCategory, canAddCategory, onClose, ...popoverProps}: CategoryFieldDropdownProps) {
    const {reportID, isEditingSplitBill, action, iouType} = useConfirmationFields();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
    const [draftTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`);
    const transactionReport = useReportOrReportDraft(transaction?.reportID);
    const policyCategories = usePolicyCategoriesForConfirmation(policy?.id);
    const isEditing = action === CONST.IOU.ACTION.EDIT;
    // Like the full-page picker: an admin editing someone else's expense sees the submitter's categories, not their own.
    const isOwnExpense = !isEditing || !transactionReport || isCurrentUserSubmitter(transactionReport, currentUserAccountID);

    const {updateCategory} = useUpdateTransactionCategory({
        transactionID,
        transaction: shouldUseTransactionDraft(action, iouType) ? (draftTransaction ?? transaction) : transaction,
        report,
        policy,
        policyCategories,
        isEditing,
        isEditingSplit: isEditingSplitBill,
    });
    // Only the create row's re-enable path reads this, so skip the report scan when the row can't show.
    const policyData = usePolicyData(canAddCategory ? policy?.id : undefined);
    // Creating a category requires a real workspace. Writing to a draft would clear its default categories.
    const isDraftOnlyPolicy = !policyData.policy?.id || policyData.policy.id !== policy?.id;
    const canCreateSearchedCategory = canAddCategory && !isDraftOnlyPolicy;
    const createAndApplyCategory = useCreateAndApplyCategory({policyID: policy?.id, policyData, updateCategory});

    const openAddCategory = () => {
        onClose();
        TransitionTracker.runAfterTransitions({
            callback: () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_CATEGORY_CREATE.getRoute({action, iouType, transactionID, reportID}))),
            waitForUpcomingTransition: true,
        });
    };

    const handleSelected = (item: ListItem) => {
        // `CategoryPickerModal` hands back an empty item when the selected category is tapped again, clearing it.
        updateCategory(item.searchText ?? '');
    };

    return (
        <CategoryPickerModal
            {...popoverProps}
            onClose={onClose}
            shouldFitContentHeight
            shouldAutoFocusSearchInputOnNative={action === CONST.IOU.ACTION.CREATE}
            policyID={policy?.id}
            selectedCategory={selectedCategory}
            onSelected={handleSelected}
            onAddCategory={canAddCategory ? openAddCategory : undefined}
            addCategorySentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.ADD_CATEGORY_BUTTON}
            onCreateCategory={canCreateSearchedCategory ? createAndApplyCategory : undefined}
            ownerAccountID={isOwnExpense ? currentUserAccountID : undefined}
            submitterAccountID={isOwnExpense ? undefined : transactionReport?.ownerAccountID}
        />
    );
}

export default CategoryFieldDropdown;
