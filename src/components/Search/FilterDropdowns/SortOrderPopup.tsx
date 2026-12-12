import {useSearchQueryContext, useSearchSelectionActions} from '@components/Search/SearchContext';
import type {SearchQueryJSON, SearchSortBy, SortOrder} from '@components/Search/types';

import useLocalize from '@hooks/useLocalize';

import {close} from '@libs/actions/Modal';
import Navigation from '@libs/Navigation/Navigation';
import {getDisplayDefaultSort} from '@libs/SearchDisplayUtils';
import {buildSearchQueryString, getDisplayDefaultQueryJSON} from '@libs/SearchQueryUtils';
import {getSortOrderOptions} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';

import React from 'react';

import SingleSelectPopup from './SingleSelectPopup';

type SortOrderPopupProps = {
    queryJSON: SearchQueryJSON;
    selectedSortBy: SearchSortBy;
    onSort: () => void;
    onBackButtonPress: () => void;
    closeOverlay: () => void;
    shouldShowResetButton: boolean;
};

function SortOrderPopup({queryJSON, selectedSortBy, shouldShowResetButton, onSort, onBackButtonPress, closeOverlay}: SortOrderPopupProps) {
    const {translate} = useLocalize();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const {currentDefaultSearchQueryJSON} = useSearchQueryContext();

    const onSortChange = (sortOrder: SortOrder) => {
        clearSelectedTransactions();
        const newQuery = buildSearchQueryString({...queryJSON, sortBy: selectedSortBy, sortOrder});
        onSort();
        // We want to explicitly clear stale rawQuery since it's only used for manually typed-in queries.
        close(() => {
            Navigation.setParams({q: newQuery, rawQuery: undefined});
        });
    };

    const sortOrderOptions = getSortOrderOptions(translate);
    const defaultQueryJSON = getDisplayDefaultQueryJSON(queryJSON, currentDefaultSearchQueryJSON);
    const defaultSortOrder = defaultQueryJSON ? getDisplayDefaultSort(queryJSON, defaultQueryJSON).sortOrder : undefined;
    const sortOrder = {text: translate(`search.filters.sortOrder.${queryJSON.sortOrder}`), value: queryJSON.sortOrder};

    return (
        <SingleSelectPopup
            items={sortOrderOptions}
            value={sortOrder}
            label={translate('search.display.sortOrder')}
            onBackButtonPress={onBackButtonPress}
            closeOverlay={closeOverlay}
            defaultValue={defaultSortOrder}
            shouldShowResetButton={shouldShowResetButton}
            onChange={(item) => {
                if (!item) {
                    return;
                }
                onSortChange(item.value);
            }}
            applySentryLabel={CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_APPLY.SORT_ORDER}
            resetSentryLabel={CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_RESET.SORT_ORDER}
        />
    );
}

export default SortOrderPopup;
