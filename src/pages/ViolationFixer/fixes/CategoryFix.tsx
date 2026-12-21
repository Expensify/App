import CategoryPickerModal from '@components/CategoryPicker/CategoryPickerModal';
import DropdownField from '@components/DropdownField';
import DropdownFieldRow from '@components/DropdownFieldRow';
import ExpenseFieldContainer from '@components/MoneyRequestConfirmationList/sections/ExpenseFieldContainer';
import type {ListItem} from '@components/SelectionList/types';
import {SELECTION_LIST_POPOVER_HEADER_HEIGHT} from '@components/SelectionListPopoverHeader';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getCategory} from '@libs/TransactionUtils';

import {isFixResolvedByValue} from '@pages/ViolationFixer/getViolationFixes';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';

import type ViolationFixProps from './types';

import useConfirmFieldDelete from './useConfirmFieldDelete';
import useViolationMessages from './useViolationMessages';

/** The category row on a violation fixer card. The picked category waits in the draft until Next. */
function CategoryFix({fix, data, draft, onDraftChange}: ViolationFixProps) {
    const {translate} = useLocalize();
    const {accountID} = useCurrentUserPersonalDetails();
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${getNonEmptyStringOnyxID(data.policy?.id)}`);
    const messages = useViolationMessages(fix.violations, data);
    const confirmFieldDelete = useConfirmFieldDelete();
    const transactionCategory = getCategory(data.transaction);
    const category = draft.category ?? transactionCategory;
    // As on the full expense: with categories off there is nothing to pick, so the row only offers to delete the category.
    const canOnlyDeleteCategory = !data.policy?.areCategoriesEnabled && !!transactionCategory;
    const isFixed = isFixResolvedByValue(fix, draft.category, {policyCategories});
    const errorText = isFixed ? undefined : messages.join('\n');

    const confirmCategoryDelete = () => {
        confirmFieldDelete(
            {
                title: translate('iou.categoryDisabledAlert.title'),
                prompt: translate('iou.categoryDisabledAlert.prompt'),
                confirmText: translate('iou.categoryDisabledAlert.confirmText'),
            },
            () => onDraftChange({category: ''}),
        );
    };

    if (canOnlyDeleteCategory) {
        // Once the category is deleted there is nothing left to fix here.
        if (draft.category === '') {
            return null;
        }
        return (
            <ExpenseFieldContainer>
                <DropdownFieldRow
                    name={translate('common.category')}
                    value={category}
                    numberOfLinesValue={2}
                    errorText={errorText}
                    errorSize={CONST.FORM_HELP_MESSAGE_SIZE.COMPACT}
                    onPress={confirmCategoryDelete}
                    sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.CATEGORY_FIELD}
                />
            </ExpenseFieldContainer>
        );
    }

    return (
        <ExpenseFieldContainer>
            <DropdownField
                name={translate('common.category')}
                value={category}
                numberOfLinesValue={2}
                errorText={errorText}
                errorSize={CONST.FORM_HELP_MESSAGE_SIZE.COMPACT}
                shouldOpenInDropdown
                listHeaderHeight={SELECTION_LIST_POPOVER_HEADER_HEIGHT}
                renderDropdown={({onClose, ...popoverProps}) => (
                    <CategoryPickerModal
                        {...popoverProps}
                        onClose={onClose}
                        shouldFitContentHeight
                        shouldShowHeader
                        policyID={data.policy?.id}
                        selectedCategory={category}
                        ownerAccountID={accountID}
                        onSelected={(item: ListItem) => {
                            // The list hands back an empty item when the picked category is tapped again, which keeps it picked.
                            if (item.searchText) {
                                onDraftChange({category: item.searchText});
                            }
                            onClose();
                        }}
                    />
                )}
                sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.CATEGORY_FIELD}
            />
        </ExpenseFieldContainer>
    );
}

export default CategoryFix;
