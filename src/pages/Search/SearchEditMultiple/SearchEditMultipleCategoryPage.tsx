import CategoryPicker from '@components/CategoryPicker';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import type {ListItem} from '@components/SelectionList/types';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {useSearchBulkEditSelection} from '@hooks/useSearchBulkEditPolicyID';

import {updateBulkEditDraftTransaction} from '@libs/actions/IOU/BulkEdit';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';

import React from 'react';

import {getBulkEditCategoryChange} from './SearchEditMultipleUtils';

type SearchEditMultipleCategoryPageProps = {
    /** Where to return when the page opens from a flow other than Search, whose screen underneath isn't on the stack after a refresh */
    backPath?: Route;
};

function SearchEditMultipleCategoryPage({backPath}: SearchEditMultipleCategoryPageProps) {
    const {translate} = useLocalize();
    const [draftTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID}`);

    const {policyID, ownerAccountID, isEverySelectedExpenseOwn} = useSearchBulkEditSelection();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();

    const currentCategory = draftTransaction?.category ?? '';

    const saveCategory = (item: ListItem) => {
        updateBulkEditDraftTransaction(getBulkEditCategoryChange(item.searchText ?? '', currentCategory));
        Navigation.goBack(backPath);
    };

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
            shouldEnableMaxHeight
            testID="SearchEditMultipleCategoryPage"
        >
            <HeaderWithBackButtonAndTitle
                title={translate('common.category')}
                onBackButtonPress={() => Navigation.goBack(backPath)}
            />
            <CategoryPicker
                policyID={policyID}
                selectedCategory={currentCategory}
                onSubmit={saveCategory}
                ownerAccountID={isEverySelectedExpenseOwn ? currentUserAccountID : undefined}
                // When every selected expense belongs to one other member, the list is split by what that member can use
                submitterAccountID={isEverySelectedExpenseOwn ? undefined : ownerAccountID}
            />
        </ScreenWrapper>
    );
}

export default SearchEditMultipleCategoryPage;
